import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { createApplication } from '../src/application.mjs';
import { createAuthManager, makePasswordHash, totpCode } from '../src/auth.mjs';
import { openDatabase } from '../src/database.mjs';

const totpSecret = 'JBSWY3DPEHPK3PXP';

test('requires password plus TOTP and emits a protected server-side session cookie', async () => {
  const config = {
    adminUsername: 'developer',
    adminPasswordHash: await makePasswordHash('correct horse battery staple'),
    adminTotpSecret: totpSecret,
    secureCookie: true,
    sessionTtlSeconds: 3600,
  };
  const auth = createAuthManager(config);
  try {
    await assert.rejects(auth.login({
      username: 'developer',
      password: 'correct horse battery staple',
      totp: '000000',
    }, 'test-ip'), /Sign-in failed/);
    const result = await auth.login({
      username: 'developer',
      password: 'correct horse battery staple',
      totp: totpCode(totpSecret),
    }, 'test-ip');
    assert.match(result.setCookie, /HttpOnly/);
    assert.match(result.setCookie, /SameSite=Strict/);
    assert.match(result.setCookie, /Secure/);
    assert.equal(auth.getSession(result.setCookie.split(';')[0])?.username, 'developer');
    await assert.rejects(auth.login({
      username: 'developer',
      password: 'correct horse battery staple',
      totp: totpCode(totpSecret),
    }, 'test-ip'), /Sign-in failed/);
  } finally {
    auth.close();
  }
});

test('reserves failed login attempts before password verification', async () => {
  const config = {
    adminUsername: 'developer',
    adminPasswordHash: await makePasswordHash('correct horse battery staple'),
    adminTotpSecret: totpSecret,
    secureCookie: false,
    sessionTtlSeconds: 3600,
  };
  const auth = createAuthManager(config);
  try {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await assert.rejects(auth.login({
        username: 'developer',
        password: 'incorrect password',
        totp: '000000',
      }, 'rate-limit-ip'), /Sign-in failed/);
    }
    await assert.rejects(auth.login({
      username: 'developer',
      password: 'correct horse battery staple',
      totp: totpCode(totpSecret),
    }, 'rate-limit-ip'), (error) => error.status === 429);
  } finally {
    auth.close();
  }
});

test('protects management routes and refuses cross-origin mutations', async (context) => {
  const keyPair = generateKeyPairSync('ed25519');
  const db = openDatabase(':memory:');
  const config = {
    nodeEnv: 'test',
    host: '127.0.0.1',
    port: 0,
    publicOrigin: 'http://127.0.0.1',
    secureCookie: false,
    sessionTtlSeconds: 3600,
    adminUsername: 'developer',
    adminPasswordHash: await makePasswordHash('correct horse battery staple'),
    adminTotpSecret: totpSecret,
    signingKid: 'test-key',
  };
  const app = createApplication({ config, db, privateKey: keyPair.privateKey });
  const server = http.createServer(app.handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(async () => {
    app.auth.close();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    db.close();
  });
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;
  config.publicOrigin = base;

  const panel = await fetch(`${base}/`);
  assert.equal(panel.status, 200);
  assert.match(await panel.text(), /Acceso del desarrollador/);

  const unauthorized = await fetch(`${base}/api/licenses`);
  assert.equal(unauthorized.status, 401);

  const rejectedOrigin = await fetch(`${base}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://attacker.invalid' },
    body: JSON.stringify({ username: 'developer', password: 'x', totp: '000000' }),
  });
  assert.equal(rejectedOrigin.status, 403);

  const login = await fetch(`${base}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({
      username: 'developer',
      password: 'correct horse battery staple',
      totp: totpCode(totpSecret),
    }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';', 1)[0];

  const publicKeyResponse = await fetch(`${base}/api/signing-public-key`, {
    headers: { Cookie: cookie },
  });
  assert.equal(publicKeyResponse.status, 200);
  const publicKeyData = await publicKeyResponse.json();
  assert.equal(publicKeyData.kid, 'test-key');
  assert.match(publicKeyData.publicKey, /^[A-Za-z0-9_-]{43}$/);
  assert.match(publicKeyData.publicKeyPem, /BEGIN PUBLIC KEY/);

  const crossOriginWrite = await fetch(`${base}/api/licenses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://attacker.invalid',
      Cookie: cookie,
    },
    body: JSON.stringify({}),
  });
  assert.equal(crossOriginWrite.status, 403);

  const thumbprint = Buffer.alloc(32, 5).toString('base64url');
  const issue = await fetch(`${base}/api/licenses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: base,
      Cookie: cookie,
    },
    body: JSON.stringify({
      plan: 'P30D',
      deviceThumbprint: thumbprint,
      purchaseMode: 'hotmart',
      purchaseReference: 'hotmart-manual-order-1',
      purchaseVerified: true,
    }),
  });
  assert.equal(issue.status, 201);
  const issued = await issue.json();
  assert.match(issued.license.token, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.equal(issued.license.deviceThumbprint, thumbprint);
});
