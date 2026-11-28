import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config.mjs';

function makeEnvironment(overrides = {}) {
  const salt = Buffer.alloc(16, 1).toString('base64url');
  const hash = Buffer.alloc(64, 2).toString('base64url');
  return {
    NODE_ENV: 'development',
    ADMIN_USERNAME: 'developer',
    ADMIN_PASSWORD_HASH: `scrypt$32768$8$1$${salt}$${hash}`,
    ADMIN_TOTP_SECRET: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
    LICENSE_SIGNING_KID: 'test-key',
    LICENSE_SIGNING_PRIVATE_KEY_PATH: 'D:\\private\\signing-key.pem',
    ...overrides,
  };
}

test('allows secure Android WebView origins, including the Capacitor scheme', () => {
  const config = loadConfig(makeEnvironment({
    CLIENT_ORIGINS: 'https://localhost,capacitor://localhost',
  }));
  assert.deepEqual(config.clientOrigins, ['https://localhost', 'capacitor://localhost']);
});

test('rejects insecure non-local app origins in production', () => {
  assert.throws(() => loadConfig(makeEnvironment({
    NODE_ENV: 'production',
    PUBLIC_ORIGIN: 'https://licenses.example.com',
    CLIENT_ORIGINS: 'http://client.example.com',
  })), /CLIENT_ORIGINS must contain exact secure app origins/);
});
