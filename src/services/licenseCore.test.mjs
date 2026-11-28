import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { createApplication } from '../../developer-private/license-admin/src/application.mjs';
import { openDatabase } from '../../developer-private/license-admin/src/database.mjs';
import { createLicenseToken, PLAN_DURATIONS_DAYS } from '../../developer-private/license-admin/src/license-crypto.mjs';
import { createLicenseClient, LicenseValidationError, verifyLicenseToken } from './licenseCore.ts';

const signingKid = 'phase-c-test-key';

function createSigningFixture() {
  const pair = generateKeyPairSync('ed25519');
  const der = pair.publicKey.export({ format: 'der', type: 'spki' });
  return {
    pair,
    publicKey: new Uint8Array(der.subarray(-32)),
  };
}

function createDeviceFixture() {
  const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const der = pair.publicKey.export({ format: 'der', type: 'spki' });
  return {
    pair,
    publicKey: der.toString('base64url'),
    thumbprint: createHash('sha256').update(der).digest('base64url'),
    async getDeviceIdentity() {
      return { publicKey: this.publicKey, thumbprint: this.thumbprint };
    },
    async signActivationProof(message) {
      return sign('sha256', Buffer.from(message, 'utf8'), pair.privateKey).toString('base64url');
    },
  };
}

function makeToken(privateKey, plan, deviceThumbprint, issuedAtSeconds) {
  const duration = PLAN_DURATIONS_DAYS[plan];
  return createLicenseToken({
    privateKey,
    kid: signingKid,
    licenseId: `license-${String(plan)}`,
    plan,
    deviceThumbprint,
    issuedAtSeconds,
    expiresAtSeconds: duration === null ? null : issuedAtSeconds + duration * 86400,
  });
}

function createStore(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    store: {
      async get(key) {
        return values.get(key) ?? null;
      },
      async set(key, value) {
        values.set(key, value);
      },
    },
  };
}

test('verifies Ed25519 JWS plans and rejects altered or device-mismatched tokens', async () => {
  const signing = createSigningFixture();
  const device = createDeviceFixture();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const keys = new Map([[signingKid, signing.publicKey]]);

  for (const plan of Object.keys(PLAN_DURATIONS_DAYS)) {
    const token = makeToken(signing.pair.privateKey, plan, device.thumbprint, nowSeconds);
    const claims = await verifyLicenseToken(token, keys, nowSeconds);
    assert.equal(claims.plan, plan);
    assert.equal(claims.device.jkt, device.thumbprint);
  }

  const valid = makeToken(signing.pair.privateKey, 'P30D', device.thumbprint, nowSeconds);
  const [header, payload, signature] = valid.split('.');
  const altered = `${header}.${payload}.${`${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`}`;
  await assert.rejects(verifyLicenseToken(altered, keys, nowSeconds), LicenseValidationError);
  await assert.rejects(
    verifyLicenseToken(valid, keys, nowSeconds + 31 * 86400),
    /ha vencido/,
  );
});

test('starts a full 15-day DEMO on first use', async () => {
  const device = createDeviceFixture();
  const nowMs = Date.now();
  const { store } = createStore();
  const client = createLicenseClient({
    device,
    store,
    legacyStorage: { getItem: () => null },
    publicKeys: new Map(),
    apiBaseUrl: '',
    isNative: true,
    now: () => nowMs,
  });

  const firstUse = await client.initialize();
  assert.equal(firstUse.isTrialActive, true);
  assert.equal(firstUse.trialStartedAt, nowMs);
  assert.equal(firstUse.trialExpiresAt, nowMs + 15 * 86400_000);
  assert.equal(firstUse.trialDaysRemaining, 15);
});

test('treats omitted secure-store values as missing on a fresh Android install', async () => {
  const device = createDeviceFixture();
  const nowMs = Date.now();
  const values = new Map();
  const store = {
    async get(key) {
      return values.get(key);
    },
    async set(key, value) {
      values.set(key, value);
    },
  };
  const client = createLicenseClient({
    device,
    store,
    legacyStorage: { getItem: () => null },
    publicKeys: new Map(),
    apiBaseUrl: '',
    isNative: true,
    now: () => nowMs,
  });

  const firstUse = await client.initialize();
  assert.equal(firstUse.isTrialActive, true);
  assert.equal(firstUse.trialStartedAt, nowMs);
  assert.equal(firstUse.trialDaysRemaining, 15);
  assert.equal(values.get('last-seen-ms'), String(nowMs));
  assert.equal(values.get('trial-start-ms'), String(nowMs));
});

test('migrates the existing 15-day DEMO start and activates without resetting it', async (context) => {
  const signing = createSigningFixture();
  const device = createDeviceFixture();
  const nowMs = Date.now();
  const legacyStart = nowMs - 5 * 86400_000;
  const db = openDatabase(':memory:');
  const config = {
    nodeEnv: 'test',
    host: '127.0.0.1',
    port: 0,
    publicOrigin: 'http://127.0.0.1',
    clientOrigins: ['https://localhost'],
    secureCookie: false,
    sessionTtlSeconds: 3600,
    adminUsername: 'developer',
    adminPasswordHash: 'unused-in-this-test',
    adminTotpSecret: 'JBSWY3DPEHPK3PXP',
    signingKid,
  };
  const app = createApplication({ config, db, privateKey: signing.pair.privateKey });
  const server = http.createServer(app.handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port');
  const apiBaseUrl = `http://127.0.0.1:${address.port}`;
  config.publicOrigin = apiBaseUrl;
  context.after(async () => {
    app.auth.close();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    db.close();
  });

  const issued = app.licensing.issue({
    plan: 'P90D',
    deviceThumbprint: device.thumbprint,
    purchaseMode: 'exception',
    exceptionReason: 'Client integration test',
  }, 'developer');
  const { values, store } = createStore();
  let fetchCount = 0;
  const client = createLicenseClient({
    device,
    store,
    legacyStorage: { getItem: (key) => key === 'billar_control_trial_started_at_v1' ? String(legacyStart) : null },
    publicKeys: new Map([[signingKid, signing.publicKey]]),
    apiBaseUrl,
    isNative: true,
    now: () => nowMs,
    fetcher: (input, init) => {
      fetchCount += 1;
      const headers = new Headers(init?.headers);
      headers.set('Origin', 'https://localhost');
      return fetch(input, { ...init, headers });
    },
  });

  const demo = await client.initialize();
  assert.equal(demo.isTrialActive, true);
  assert.equal(demo.trialDaysRemaining, 10);
  assert.equal(await store.get('trial-start-ms'), String(legacyStart));

  const activated = await client.activate(issued.token);
  assert.equal(activated.isActivated, true);
  assert.equal(activated.licenseType, 'P90D');
  assert.equal(activated.deviceId, device.thumbprint);
  assert.equal(await store.get('license-token'), issued.token);
  assert.equal(await store.get('trial-start-ms'), String(legacyStart));
  assert.equal(app.licensing.list()[0].status, 'activated');

  const countAfterActivation = fetchCount;
  const offline = await client.initialize();
  assert.equal(offline.isActivated, true);
  assert.equal(fetchCount, countAfterActivation);
});

test('rejects a signature or phone mismatch before contacting the backend', async () => {
  const signing = createSigningFixture();
  const device = createDeviceFixture();
  const otherDevice = createDeviceFixture();
  const nowMs = Date.now();
  const token = makeToken(signing.pair.privateKey, 'LIFETIME', otherDevice.thumbprint, Math.floor(nowMs / 1000));
  const { store } = createStore();
  let fetchCount = 0;
  const client = createLicenseClient({
    device,
    store,
    legacyStorage: { getItem: () => null },
    publicKeys: new Map([[signingKid, signing.publicKey]]),
    apiBaseUrl: 'https://licenses.example.com',
    isNative: true,
    now: () => nowMs,
    fetcher: async () => {
      fetchCount += 1;
      throw new Error('Unexpected request');
    },
  });

  await assert.rejects(client.activate(token), /pertenece a otro teléfono/);
  const changedSignature = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;
  await assert.rejects(client.activate(changedSignature), LicenseValidationError);
  assert.equal(fetchCount, 0);
});

test('activates after DEMO expiry and leaves salon records untouched', async () => {
  const signing = createSigningFixture();
  const device = createDeviceFixture();
  const nowMs = Date.now();
  const token = makeToken(
    signing.pair.privateKey,
    'LIFETIME',
    device.thumbprint,
    Math.floor(nowMs / 1000),
  );
  const expiredTrialStart = nowMs - 16 * 86400_000;
  const { values, store } = createStore({
    'trial-start-ms': String(expiredTrialStart),
    'last-seen-ms': String(nowMs),
  });
  const salonData = new Map([
    ['billar_control_sales_v1', '[{"id":"sale-1"}]'],
    ['billar_control_products_v1', '[{"id":"product-1"}]'],
    ['billar_control_tables_v1', '[{"id":"table-1"}]'],
    ['billar_control_cash_v1', '{"open":true}'],
    ['billar_control_settings_v1', '{"adminPin":"4321"}'],
  ]);
  const salonSnapshot = JSON.stringify([...salonData.entries()]);
  let requestNumber = 0;
  const client = createLicenseClient({
    device,
    store,
    legacyStorage: { getItem: (key) => salonData.get(key) ?? null },
    publicKeys: new Map([[signingKid, signing.publicKey]]),
    apiBaseUrl: 'https://licenses.example.com',
    isNative: true,
    now: () => nowMs,
    fetcher: async () => {
      requestNumber += 1;
      const body = requestNumber === 1
        ? { challengeId: 'challenge-1', nonce: 'random-one-time-nonce' }
        : { serverTime: nowMs };
      return new Response(JSON.stringify(body), { status: 200 });
    },
  });

  const expiredDemo = await client.initialize();
  assert.equal(expiredDemo.isTrialActive, false);
  assert.equal(expiredDemo.trialDaysRemaining, 0);
  const activated = await client.activate(token);
  assert.equal(activated.isActivated, true);
  assert.equal(activated.licenseType, 'LIFETIME');
  assert.equal(await store.get('trial-start-ms'), String(expiredTrialStart));
  assert.equal(JSON.stringify([...salonData.entries()]), salonSnapshot);
  assert.ok(values.has('license-token'));
});

test('syncRemoteStatus keeps an active license and deactivates it after revocation', async (context) => {
  const signing = createSigningFixture();
  const device = createDeviceFixture();
  let nowMs = Date.now();
  const db = openDatabase(':memory:');
  const config = {
    nodeEnv: 'test',
    host: '127.0.0.1',
    port: 0,
    publicOrigin: 'http://127.0.0.1',
    clientOrigins: ['https://localhost'],
    secureCookie: false,
    sessionTtlSeconds: 3600,
    adminUsername: 'developer',
    adminPasswordHash: 'unused-in-this-test',
    adminTotpSecret: 'JBSWY3DPEHPK3PXP',
    signingKid,
  };
  const app = createApplication({ config, db, privateKey: signing.pair.privateKey });
  const server = http.createServer(app.handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port');
  const apiBaseUrl = `http://127.0.0.1:${address.port}`;
  config.publicOrigin = apiBaseUrl;
  context.after(async () => {
    app.auth.close();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    db.close();
  });

  const issued = app.licensing.issue({
    plan: 'P30D',
    deviceThumbprint: device.thumbprint,
    purchaseMode: 'exception',
    exceptionReason: 'Remote status test',
  }, 'developer');
  const { store } = createStore();
  const client = createLicenseClient({
    device,
    store,
    legacyStorage: { getItem: () => null },
    publicKeys: new Map([[signingKid, signing.publicKey]]),
    apiBaseUrl,
    isNative: true,
    now: () => nowMs,
    fetcher: (input, init) => {
      const headers = new Headers(init?.headers);
      headers.set('Origin', 'https://localhost');
      return fetch(input, { ...init, headers });
    },
  });

  await client.activate(issued.token);
  const synced = await client.syncRemoteStatus();
  assert.equal(synced.isActivated, true);
  assert.equal(synced.licenseType, 'P30D');

  app.licensing.revoke(issued.id, 'Suspected license sharing', 'developer');
  nowMs += 11 * 60 * 1000;
  const afterRevoke = await client.syncRemoteStatus();
  assert.equal(afterRevoke.isActivated, false);
  assert.equal(await store.get('license-token'), '');
});

test('syncRemoteStatus keeps the license when the server is unreachable', async () => {
  const signing = createSigningFixture();
  const device = createDeviceFixture();
  const nowMs = Date.now();
  const token = makeToken(signing.pair.privateKey, 'LIFETIME', device.thumbprint, Math.floor(nowMs / 1000));
  const { store } = createStore({ 'license-token': token });
  const client = createLicenseClient({
    device,
    store,
    legacyStorage: { getItem: () => null },
    publicKeys: new Map([[signingKid, signing.publicKey]]),
    apiBaseUrl: 'https://licenses.example.com',
    isNative: true,
    now: () => nowMs,
    fetcher: async (input) => {
      if (String(input).includes('/api/license/status')) {
        throw new Error('Network unreachable');
      }
      throw new Error('Unexpected request');
    },
  });

  const info = await client.syncRemoteStatus();
  assert.equal(info.isActivated, true);
  assert.equal(info.licenseType, 'LIFETIME');
  assert.equal(await store.get('license-token'), token);
});

test('expires temporary licenses using a stored high-water clock after a rollback', async () => {
  const signing = createSigningFixture();
  const device = createDeviceFixture();
  const issuedAt = Math.floor(Date.now() / 1000);
  const token = makeToken(signing.pair.privateKey, 'P30D', device.thumbprint, issuedAt);
  const { store } = createStore({
    'license-token': token,
    'trial-start-ms': String((issuedAt - 16 * 86400) * 1000),
    'last-seen-ms': String((issuedAt + 31 * 86400) * 1000),
  });
  const client = createLicenseClient({
    device,
    store,
    legacyStorage: { getItem: () => null },
    publicKeys: new Map([[signingKid, signing.publicKey]]),
    apiBaseUrl: '',
    isNative: true,
    now: () => (issuedAt + 2 * 86400) * 1000,
  });

  const expired = await client.initialize();
  assert.equal(expired.isActivated, false);
  assert.equal(expired.isTrialActive, false);
  assert.equal(expired.clockRollbackDetected, true);
  assert.match(expired.validationError || '', /ha vencido/);
});
