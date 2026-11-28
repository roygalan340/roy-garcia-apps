// Emite una licencia via API de produccion. Uso:
//   node scripts/issue-license.mjs <thumbprint> <etiqueta> <plan> <referencia-compra>
// Ej: node scripts/issue-license.mjs tOBS... ROY P30D PRUEBA-ROY-2026-001
import fs from 'node:fs';
import { totpCode } from '../developer-private/license-admin/src/auth.mjs';

const BASE = 'https://billar-license-admin-486805107513.us-central1.run.app';
const [thumbprint, label = '', plan = 'P30D', reference = 'SIN-REFERENCIA'] = process.argv.slice(2);
if (!thumbprint) { console.error('Falta thumbprint'); process.exit(1); }

const text = fs.readFileSync('D:/ROY_GARCIA_CLAVES/BILLAR-LICENSE-ADMIN-CREDENTIALS.txt', 'utf8');
const get = (l) => text.match(new RegExp(l + ':\\s*(\\S+)'))?.[1];

const login = await fetch(BASE + '/api/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: BASE },
  body: JSON.stringify({ username: get('Usuario'), password: get('Contrasena'), totp: totpCode(get('Secreto TOTP \\(base32\\)')) }),
});
if (login.status !== 200) { console.error('login fallo', login.status); process.exit(1); }
const cookie = login.headers.get('set-cookie').split(';', 1)[0];

const res = await fetch(BASE + '/api/licenses', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: BASE, Cookie: cookie },
  body: JSON.stringify({
    plan,
    deviceThumbprint: thumbprint,
    deviceLabel: label,
    purchaseMode: 'hotmart',
    purchaseReference: reference,
    purchaseVerified: true,
    purchaseNote: 'Emitida por scripts/issue-license.mjs',
  }),
});
const data = await res.json();
if (res.status !== 201) { console.error('error', res.status, JSON.stringify(data)); process.exit(1); }
console.log('LICENCIA EMITIDA');
console.log('plan:', data.license.plan);
console.log('TOKEN:\n' + data.license.token);
fs.writeFileSync('D:/ROY_GARCIA_CLAVES/ultima-licencia-token.txt', data.license.token);
