// Smoke test E2E local del flujo de licencias contra un servidor license-admin en ejecucion.
// Uso: node scripts/smoke-activation.mjs [baseUrl] [credentialsFile]
// No imprime secretos. Requiere que el servidor este activo (npm start).
import { generateKeyPairSync, createHash, sign as cryptoSign, createPublicKey } from 'node:crypto';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:4318';
const CREDS_FILE = process.argv[3] || 'D:/ROY_GARCIA_CLAVES/BILLAR-LICENSE-ADMIN-CREDENTIALS.txt';
const ADMIN_ORIGIN = new URL(BASE).origin;

function parseCredentials(text) {
  const get = (label) => {
    const match = text.match(new RegExp(label + ':\\s*(\\S+)'));
    if (!match) throw new Error(`No se encontro ${label} en el archivo de credenciales`);
    return match[1];
  };
  return { username: get('Usuario'), password: get('Contrasena'), totp: get('Secreto TOTP \\(base32\\)') };
}

async function api(path, { method = 'GET', body, cookie, origin = ADMIN_ORIGIN } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.get('set-cookie')?.split(';', 1)[0] || '';
  let payload = null;
  try { payload = await res.json(); } catch { /* empty */ }
  return { status: res.status, payload, setCookie };
}

function deviceKeypair() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const der = publicKey.export({ format: 'der', type: 'spki' });
  return {
    publicKeyB64: der.toString('base64url'),
    thumbprint: createHash('sha256').update(der).digest('base64url'),
    sign: (message) => cryptoSign('sha256', Buffer.from(message, 'utf8'), privateKey).toString('base64url'),
  };
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`);
}

const creds = parseCredentials(fs.readFileSync(CREDS_FILE, 'utf8'));

// 1. Login admin (password + TOTP generado localmente con el secreto del archivo)
const { totpCode } = await import('../src/auth.mjs');
const login = await api('/api/login', {
  method: 'POST',
  body: { username: creds.username, password: creds.password, totp: totpCode(creds.totp) },
});
check('login admin', login.status === 200 && Boolean(login.setCookie), `HTTP ${login.status}`);
const cookie = login.setCookie;

// 2. Clave publica de firma publicada por el servidor
const pub = await api('/api/signing-public-key', { cookie });
check('signing-public-key accesible', pub.status === 200 && typeof pub.payload?.publicKey === 'string', `HTTP ${pub.status}`);

// 3. Dos "telefonos" simulados (P-256 como Android Keystore)
const phoneA = deviceKeypair();
const phoneB = deviceKeypair();

// 4. Emitir licencia para el telefono A (modo exception: prueba local)
const issue = await api('/api/licenses', {
  method: 'POST',
  cookie,
  body: {
    plan: 'P30D',
    deviceThumbprint: phoneA.thumbprint,
    deviceLabel: 'smoke-test-phone-A',
    purchaseMode: 'exception',
    exceptionReason: 'PRUEBA LOCAL smoke-activation',
  },
});
const token = issue.payload?.license?.token;
check('emision de licencia P30D', issue.status === 201 && typeof token === 'string', `HTTP ${issue.status} ${issue.payload?.error || ''}`);

async function activateFlow(phone, tokenToUse) {
  const ch = await api('/api/activation/challenge', {
    method: 'POST',
    origin: 'https://localhost',
    body: { publicKey: phone.publicKeyB64 },
  });
  if (ch.status !== 200) return { status: ch.status, error: ch.payload?.error };
  const digest = createHash('sha256').update(tokenToUse, 'utf8').digest('base64url');
  const message = ['BillarControl-LicenseActivation-v1', ch.payload.challengeId, ch.payload.nonce, digest].join('\n');
  const act = await api('/api/activation/activate', {
    method: 'POST',
    origin: 'https://localhost',
    body: { challengeId: ch.payload.challengeId, token: tokenToUse, signature: phone.sign(message) },
  });
  return { status: act.status, error: act.payload?.error, payload: act.payload };
}

// 5. Firma alterada debe ser rechazada
if (token) {
  const tampered = token.slice(0, -2) + (token.endsWith('AA') ? 'BB' : 'AA');
  const bad = await activateFlow(phoneA, tampered);
  check('rechazo de firma alterada', bad.status >= 400, `HTTP ${bad.status} ${bad.error || ''}`);

  // 6. Activacion en un segundo telefono debe ser rechazada
  const second = await activateFlow(phoneB, token);
  check('rechazo en segundo telefono', second.status === 403 && second.error === 'license_device_mismatch', `HTTP ${second.status} ${second.error || ''}`);

  // 7. Activacion valida en el telefono correcto
  const good = await activateFlow(phoneA, token);
  check('activacion valida', good.status === 200, `HTTP ${good.status} ${good.error || ''}`);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas`);
process.exit(failed.length ? 1 : 0);
