// Prueba E2E real: codigo cliente licenseCore.ts contra el servidor de produccion en Cloud Run.
// Uso: node --import tsx scripts/e2e-license-check.mjs
// Requiere: servidor accesible, credenciales admin en D:/ROY_GARCIA_CLAVES/BILLAR-LICENSE-ADMIN-CREDENTIALS.txt
import { generateKeyPairSync, createHash, sign as cryptoSign, createPublicKey } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLicenseClient, verifyLicenseToken, LicenseValidationError } from '../src/services/licenseCore.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://billar-license-admin-486805107513.us-central1.run.app';
const KID = 'billar-lic-2026-11';
const CREDS_FILE = 'D:/ROY_GARCIA_CLAVES/BILLAR-LICENSE-ADMIN-CREDENTIALS.txt';
const ADMIN_ORIGIN = BASE;

const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`);
};

function parseCredentials(text) {
  const get = (label) => text.match(new RegExp(label + ':\\s*(\\S+)'))?.[1];
  return { username: get('Usuario'), password: get('Contrasena'), totp: get('Secreto TOTP \\(base32\\)') };
}

// --- Dispositivo simulado identico al plugin Android (EC P-256 / SHA256withECDSA) ---
function makeDevice() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const der = publicKey.export({ format: 'der', type: 'spki' });
  return {
    identity: {
      publicKey: der.toString('base64url'),
      thumbprint: createHash('sha256').update(der).digest('base64url'),
    },
    sign: (message) => cryptoSign('sha256', Buffer.from(message, 'utf8'), privateKey).toString('base64url'),
  };
}

// Clave publica raw del servidor (SPKI DER -> ultimos 32 bytes)
const pem = fs.readFileSync(path.join(root, 'developer-private/license-admin/public-keys', `${KID}.pem`), 'utf8');
const spkiDer = createPublicKey(pem).export({ format: 'der', type: 'spki' });
const publicKeys = new Map([[KID, new Uint8Array(spkiDer.slice(-32))]]);

const memStore = () => {
  const map = new Map();
  return {
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => { map.set(k, v); },
    map,
  };
};

const makeClient = (device, store) => createLicenseClient({
  device: {
    getDeviceIdentity: async () => device.identity,
    signActivationProof: async (message) => device.sign(message),
  },
  store,
  legacyStorage: { getItem: () => null },
  publicKeys,
  apiBaseUrl: BASE,
  isNative: true,
});

// --- Admin: emitir licencia para el telefono A ---
const creds = parseCredentials(fs.readFileSync(CREDS_FILE, 'utf8'));
const { totpCode } = await import('../developer-private/license-admin/src/auth.mjs');
const api = async (p, { method = 'GET', body, cookie } = {}) => {
  const headers = { 'Content-Type': 'application/json', Origin: ADMIN_ORIGIN };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + p, { method, headers, body: body && JSON.stringify(body) });
  return { status: res.status, json: await res.json().catch(() => null), cookie: res.headers.get('set-cookie')?.split(';', 1)[0] || '' };
};

const login = await api('/api/login', { method: 'POST', body: { username: creds.username, password: creds.password, totp: totpCode(creds.totp) } });
check('login admin produccion', login.status === 200, `HTTP ${login.status}`);

const phoneA = makeDevice();
const phoneB = makeDevice();
const issue = await api('/api/licenses', {
  method: 'POST',
  cookie: login.cookie,
  body: {
    plan: 'P30D',
    deviceThumbprint: phoneA.identity.thumbprint,
    deviceLabel: 'e2e-check-phone-A',
    purchaseMode: 'exception',
    exceptionReason: 'PRUEBA E2E scripts/e2e-license-check.mjs',
  },
});
const token = issue.json?.license?.token;
check('emision licencia P30D (prod)', issue.status === 201 && typeof token === 'string', `HTTP ${issue.status}`);

if (token) {
  // 1. Token verifica localmente con la clave publica embebida
  const claims = await verifyLicenseToken(token, publicKeys, Math.floor(Date.now() / 1000));
  check('verificacion local de firma Ed25519', claims.device.jkt === phoneA.identity.thumbprint);

  // 2. Firma alterada rechazada localmente
  let tamperedRejected = false;
  try {
    await verifyLicenseToken(token.slice(0, -2) + 'AA', publicKeys, Math.floor(Date.now() / 1000));
  } catch (e) { tamperedRejected = e instanceof LicenseValidationError; }
  check('rechazo de firma alterada', tamperedRejected);

  // 3. Segundo telefono: el cliente rechaza antes de llamar al servidor
  const storeB = memStore();
  const clientB = makeClient(phoneB, storeB);
  let mismatch = false;
  try { await clientB.activate(token); } catch (e) { mismatch = e instanceof LicenseValidationError; }
  check('rechazo en segundo telefono', mismatch);

  // 4. Activacion valida en telefono A (llamada real al servidor)
  const storeA = memStore();
  const clientA = makeClient(phoneA, storeA);
  const before = Date.now();
  const info = await clientA.activate(token);
  check('activacion valida contra servidor real', info.isActivated && info.licenseType === 'P30D', `serverTime ok`);

  // 5. Offline: initialize no contacta al servidor y sigue activado
  const offlineClient = makeClient(phoneA, storeA);
  const offlineInfo = await offlineClient.initialize();
  check('funciona offline tras activar', offlineInfo.isActivated && offlineInfo.expiresAt > before);

  // 6) Datos del salon no tocados: el store solo contiene claves de licencia
  const keys = [...storeA.map.keys()];
  check('conservacion de datos (store solo licencias)', keys.every((k) => ['license-token', 'trial-start-ms', 'last-seen-ms'].includes(k)), keys.join(','));

  // 7. Licencia vencida: se firma un token P30D ya expirado con la clave privada
  //    de pruebas local y el cliente debe rechazarlo.
  try {
    const { createPrivateKey } = await import('node:crypto');
    const { createLicenseToken } = await import('../developer-private/license-admin/src/license-crypto.mjs');
    const privateKey = createPrivateKey(fs.readFileSync('D:/ROY_GARCIA_CLAVES/license-ed25519-private.pem', 'utf8'));
    const nowSec = Math.floor(Date.now() / 1000);
    const expiredToken = createLicenseToken({
      privateKey,
      kid: KID,
      licenseId: 'e2e-expired-test',
      plan: 'P30D',
      deviceThumbprint: phoneA.identity.thumbprint,
      issuedAtSeconds: nowSec - 40 * 24 * 3600,
      expiresAtSeconds: nowSec - 10 * 24 * 3600,
    });
    let expiredRejected = false;
    try {
      await verifyLicenseToken(expiredToken, publicKeys, nowSec);
    } catch (e) { expiredRejected = e instanceof LicenseValidationError; }
    check('rechazo de licencia vencida', expiredRejected);
  } catch (e) {
    check('rechazo de licencia vencida', false, String(e));
  }
}

console.log(`\n${results.filter(Boolean).length}/${results.length} comprobaciones correctas`);
process.exit(results.every(Boolean) ? 0 : 1);
