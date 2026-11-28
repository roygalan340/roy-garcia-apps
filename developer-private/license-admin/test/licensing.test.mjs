import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import test from 'node:test';
import { openDatabase } from '../src/database.mjs';
import { createLicensingService } from '../src/licensing.mjs';
import { verifyLicenseToken } from '../src/license-crypto.mjs';

const makeThumbprint = () => randomBytes(32).toString('base64url');
const day = 86400;

function createFixture() {
  const db = openDatabase(':memory:');
  const pair = generateKeyPairSync('ed25519');
  let now = 1_800_000_000_000;
  const service = createLicensingService(db, {
    privateKey: pair.privateKey,
    signingKid: 'test-key',
    clock: () => now,
  });
  return {
    db,
    service,
    pair,
    get now() { return now; },
    advance(seconds) { now += seconds * 1000; },
  };
}

test('issues all supported plans and records manual Hotmart verification', () => {
  const fixture = createFixture();
  try {
    for (const plan of ['P30D', 'P90D', 'P180D', 'P365D', 'LIFETIME']) {
      const license = fixture.service.issue({
        plan,
        deviceThumbprint: makeThumbprint(),
        purchaseMode: 'hotmart',
        purchaseReference: `order-${plan}`,
        purchaseVerified: true,
        purchaseNote: 'Revisión realizada manualmente',
      }, 'developer');
      assert.equal(license.plan, plan);
      assert.equal(license.status, 'issued');
      assert.equal(license.purchaseProvider, 'hotmart');
      assert.equal(license.purchaseReference, `order-${plan}`);
      const payload = verifyLicenseToken(license.token, new Map([['test-key', fixture.pair.publicKey]]), {
        nowSeconds: Math.floor(fixture.now / 1000),
      });
      assert.equal(payload.device.jkt, license.deviceThumbprint);
      assert.equal(payload.plan, plan);
      const eventTypes = fixture.service.events(license.id).map((event) => event.type);
      assert.ok(eventTypes.includes('hotmart_purchase_verified'));
      assert.ok(eventTypes.includes('license_issued'));
    }
  } finally {
    fixture.db.close();
  }
});

test('refuses unverified Hotmart purchases and duplicate active device bindings', () => {
  const fixture = createFixture();
  const deviceThumbprint = makeThumbprint();
  try {
    assert.throws(() => fixture.service.issue({
      plan: 'P30D',
      deviceThumbprint,
      purchaseMode: 'hotmart',
      purchaseReference: 'order-pending',
      purchaseVerified: false,
    }, 'developer'), /manual verification/);

    fixture.service.issue({
      plan: 'P30D',
      deviceThumbprint,
      purchaseMode: 'exception',
      exceptionReason: 'Test purchase exception approved',
    }, 'developer');
    assert.throws(() => fixture.service.issue({
      plan: 'P90D',
      deviceThumbprint,
      purchaseMode: 'exception',
      exceptionReason: 'Second license attempt',
    }, 'developer'), /already has a current license/);
  } finally {
    fixture.db.close();
  }
});

test('records a manual activation report without claiming client telemetry', () => {
  const fixture = createFixture();
  try {
    const license = fixture.service.issue({
      plan: 'P90D',
      deviceThumbprint: makeThumbprint(),
      purchaseMode: 'exception',
      exceptionReason: 'Approved test issue',
    }, 'developer');
    const activated = fixture.service.reportActivation(license.id, 'Customer confirmed activation', 'developer');
    assert.equal(activated.status, 'activated');
    assert.ok(activated.activationReportedAt);
    assert.ok(fixture.service.events(license.id).some((event) => event.type === 'activation_reported_manually'));
  } finally {
    fixture.db.close();
  }
});

test('transfers to a new device without resetting the original expiration', () => {
  const fixture = createFixture();
  try {
    const oldThumbprint = makeThumbprint();
    const oldLicense = fixture.service.issue({
      plan: 'P90D',
      deviceThumbprint: oldThumbprint,
      purchaseMode: 'exception',
      exceptionReason: 'Approved test issue',
    }, 'developer');
    const newThumbprint = makeThumbprint();
    const result = fixture.service.transfer(oldLicense.id, {
      newDeviceThumbprint: newThumbprint,
      newDeviceLabel: 'Replacement phone',
      note: 'Customer changed phone',
    }, 'developer');

    assert.equal(result.previous.status, 'transferred');
    assert.equal(result.replacement.status, 'issued');
    assert.equal(result.replacement.deviceThumbprint, newThumbprint);
    assert.equal(result.replacement.expiresAt, oldLicense.expiresAt);
    const payload = verifyLicenseToken(result.replacement.token, new Map([['test-key', fixture.pair.publicKey]]), {
      nowSeconds: Math.floor(fixture.now / 1000),
    });
    assert.equal(payload.device.jkt, newThumbprint);
    assert.equal(payload.exp, oldLicense.expiresAt);
    assert.ok(fixture.service.events(oldLicense.id).some((event) => event.type === 'license_transferred_out'));
    assert.ok(fixture.service.events(result.replacement.id).some((event) => event.type === 'license_transferred_in'));
  } finally {
    fixture.db.close();
  }
});

test('logs timed expiration once while keeping lifetime licenses active', () => {
  const fixture = createFixture();
  try {
    const timed = fixture.service.issue({
      plan: 'P30D',
      deviceThumbprint: makeThumbprint(),
      purchaseMode: 'exception',
      exceptionReason: 'Approved timed test issue',
    }, 'developer');
    const lifetime = fixture.service.issue({
      plan: 'LIFETIME',
      deviceThumbprint: makeThumbprint(),
      purchaseMode: 'exception',
      exceptionReason: 'Approved lifetime test issue',
    }, 'developer');
    fixture.advance(30 * day);
    const licenses = fixture.service.list();
    assert.equal(licenses.find((license) => license.id === timed.id).status, 'expired');
    assert.equal(licenses.find((license) => license.id === lifetime.id).status, 'issued');
    fixture.service.list();
    assert.equal(
      fixture.service.events(timed.id).filter((event) => event.type === 'license_expired').length,
      1,
    );
  } finally {
    fixture.db.close();
  }
});
