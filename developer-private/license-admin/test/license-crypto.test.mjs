import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import test from 'node:test';
import {
  createLicenseToken,
  PLAN_DURATIONS_DAYS,
  verifyLicenseToken,
} from '../src/license-crypto.mjs';

const keyPair = generateKeyPairSync('ed25519');
const publicKeys = new Map([['test-key', keyPair.publicKey]]);
const thumbprint = () => randomBytes(32).toString('base64url');

test('signs and verifies all supported plans with Ed25519', () => {
  const issuedAt = 1_800_000_000;
  for (const [plan, duration] of Object.entries(PLAN_DURATIONS_DAYS)) {
    const token = createLicenseToken({
      privateKey: keyPair.privateKey,
      kid: 'test-key',
      licenseId: `license-${plan}`,
      plan,
      deviceThumbprint: thumbprint(),
      issuedAtSeconds: issuedAt,
      expiresAtSeconds: duration === null ? null : issuedAt + duration * 86400,
    });
    const payload = verifyLicenseToken(token, publicKeys, { nowSeconds: issuedAt + 1 });
    assert.equal(payload.plan, plan);
    if (duration === null) assert.equal(Object.hasOwn(payload, 'exp'), false);
    else assert.equal(payload.exp, issuedAt + duration * 86400);
  }
});

test('rejects altered signatures and unknown signing key ids', () => {
  const issuedAt = 1_800_000_000;
  const token = createLicenseToken({
    privateKey: keyPair.privateKey,
    kid: 'test-key',
    licenseId: 'license-test',
    plan: 'P30D',
    deviceThumbprint: thumbprint(),
    issuedAtSeconds: issuedAt,
    expiresAtSeconds: issuedAt + 30 * 86400,
  });
  const parts = token.split('.');
  parts[1] = `${parts[1].slice(0, -1)}A`;
  assert.throws(() => verifyLicenseToken(parts.join('.'), publicKeys, { nowSeconds: issuedAt }));

  const otherKey = generateKeyPairSync('ed25519');
  assert.throws(() => verifyLicenseToken(token, new Map([['other-key', otherKey.publicKey]]), {
    nowSeconds: issuedAt,
  }), /trusted/);
});

test('rejects malformed device thumbprints and expired tokens', () => {
  const issuedAt = 1_800_000_000;
  assert.throws(() => createLicenseToken({
    privateKey: keyPair.privateKey,
    kid: 'test-key',
    licenseId: 'bad-device',
    plan: 'P30D',
    deviceThumbprint: 'not-a-thumbprint',
    issuedAtSeconds: issuedAt,
    expiresAtSeconds: issuedAt + 30 * 86400,
  }), /thumbprint/);

  const token = createLicenseToken({
    privateKey: keyPair.privateKey,
    kid: 'test-key',
    licenseId: 'expired-license',
    plan: 'P30D',
    deviceThumbprint: thumbprint(),
    issuedAtSeconds: issuedAt,
    expiresAtSeconds: issuedAt + 30 * 86400,
  });
  assert.throws(() => verifyLicenseToken(token, publicKeys, {
    nowSeconds: issuedAt + 30 * 86400,
  }), /expired/);
});
