import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { createApplication } from '../src/application.mjs';
import { openDatabase } from '../src/database.mjs';

const clientOrigin = 'https://localhost';

function makeDevice() {
  const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const der = pair.publicKey.export({ format: 'der', type: 'spki' });
  return {
    pair,
    publicKey: der.toString('base64url'),
    thumbprint: createHash('sha256').update(der).digest('base64url'),
  };
}

function makeConfig(port = 0) {
  return {
    nodeEnv: 'test',
    host: '127.0.0.1',
    port,
    publicOrigin: 'http://127.0.0.1',
    clientOrigins: [clientOrigin],
    secureCookie: false,
    sessionTtlSeconds: 3600,
    adminUsername: 'developer',
    adminPasswordHash: 'unused-in-this-test',
    adminTotpSecret: 'JBSWY3DPEHPK3PXP',
    signingKid: 'test-key',
  };
}

async function postJson(base, pathname, body, origin = clientOrigin) {
  return fetch(`${base}${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
}

async function createChallenge(base, device) {
  const response = await postJson(base, '/api/activation/challenge', {
    publicKey: device.publicKey,
  });
  assert.equal(response.status, 200);
  return response.json();
}

async function activate(base, device, challenge, token) {
  const digest = createHash('sha256').update(token, 'utf8').digest('base64url');
  const message = [
    'BillarControl-LicenseActivation-v1',
    challenge.challengeId,
    challenge.nonce,
    digest,
  ].join('\n');
  const signature = sign('sha256', Buffer.from(message, 'utf8'), device.pair.privateKey)
    .toString('base64url');
  return postJson(base, '/api/activation/activate', {
    challengeId: challenge.challengeId,
    token,
    signature,
  });
}

async function withServer(context, work) {
  const db = openDatabase(':memory:');
  const signingPair = generateKeyPairSync('ed25519');
  const config = makeConfig();
  const app = createApplication({
    config,
    db,
    privateKey: signingPair.privateKey,
    clock: () => Date.now(),
  });
  const server = http.createServer(app.handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  config.publicOrigin = base;
  context.after(async () => {
    app.auth.close();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    db.close();
  });
  await work({ app, base });
}

test('activates a device-bound license through a one-time proof challenge', async (context) => {
  await withServer(context, async ({ app, base }) => {
    const device = makeDevice();
    const issued = app.licensing.issue({
      plan: 'P30D',
      deviceThumbprint: device.thumbprint,
      purchaseMode: 'exception',
      exceptionReason: 'Automated activation test',
    }, 'developer');

    const preflight = await fetch(`${base}/api/activation/challenge`, {
      method: 'OPTIONS',
      headers: {
        Origin: clientOrigin,
        'Access-Control-Request-Method': 'POST',
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), clientOrigin);

    const challenge = await createChallenge(base, device);
    const response = await activate(base, device, challenge, issued.token);
    assert.equal(response.status, 200);
    const activation = await response.json();
    assert.equal(activation.licenseId, issued.id);
    assert.equal(activation.plan, 'P30D');
    assert.equal(app.licensing.list()[0].status, 'activated');
    assert.ok(app.licensing.events(issued.id).some((event) => event.type === 'license_activated_by_client'));

    const replay = await activate(base, device, challenge, issued.token);
    assert.equal(replay.status, 400);
  });
});

test('rejects another phone, invalid proofs, and transferred license tokens', async (context) => {
  await withServer(context, async ({ app, base }) => {
    const device = makeDevice();
    const otherDevice = makeDevice();
    const replacementDevice = makeDevice();
    const issued = app.licensing.issue({
      plan: 'P90D',
      deviceThumbprint: device.thumbprint,
      purchaseMode: 'exception',
      exceptionReason: 'Device-binding test',
    }, 'developer');

    const wrongDeviceToken = app.licensing.issue({
      plan: 'P30D',
      deviceThumbprint: otherDevice.thumbprint,
      purchaseMode: 'exception',
      exceptionReason: 'Wrong-device test',
    }, 'developer');
    const wrongDeviceChallenge = await createChallenge(base, device);
    const wrongDeviceResponse = await activate(base, device, wrongDeviceChallenge, wrongDeviceToken.token);
    assert.equal(wrongDeviceResponse.status, 403);
    assert.equal((await wrongDeviceResponse.json()).error, 'license_device_mismatch');

    const invalidProofChallenge = await createChallenge(base, device);
    const invalidProof = await postJson(base, '/api/activation/activate', {
      challengeId: invalidProofChallenge.challengeId,
      token: issued.token,
      signature: Buffer.alloc(70, 0).toString('base64url'),
    });
    assert.equal(invalidProof.status, 403);
    assert.equal((await invalidProof.json()).error, 'activation_proof_invalid');

    app.licensing.transfer(issued.id, {
      newDeviceThumbprint: replacementDevice.thumbprint,
      note: 'Phone replacement test',
    }, 'developer');
    const transferredChallenge = await createChallenge(base, device);
    const transferredResponse = await activate(base, device, transferredChallenge, issued.token);
    assert.equal(transferredResponse.status, 409);

    const replacement = app.licensing.list().find((license) => license.deviceThumbprint === replacementDevice.thumbprint);
    const replacementChallenge = await createChallenge(base, replacementDevice);
    const replacementResponse = await activate(base, replacementDevice, replacementChallenge, replacement.token);
    assert.equal(replacementResponse.status, 200);
  });
});

test('rejects activation requests from unconfigured web origins', async (context) => {
  await withServer(context, async ({ base }) => {
    const response = await postJson(base, '/api/activation/challenge', { publicKey: 'invalid' }, 'https://attacker.invalid');
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error, 'origin_rejected');
  });
});
