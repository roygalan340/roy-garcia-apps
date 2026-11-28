import fs from 'node:fs';
import { totpCode } from '../developer-private/license-admin/src/auth.mjs';

const BASE = 'https://billar-license-admin-486805107513.us-central1.run.app';
const text = fs.readFileSync('D:/ROY_GARCIA_CLAVES/BILLAR-LICENSE-ADMIN-CREDENTIALS.txt', 'utf8');
const get = (l) => text.match(new RegExp(l + ':\\s*(\\S+)'))?.[1];

const login = await fetch(BASE + '/api/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: BASE },
  body: JSON.stringify({
    username: get('Usuario'),
    password: get('Contrasena'),
    totp: totpCode(get('Secreto TOTP \\(base32\\)')),
  }),
});
console.log('login', login.status);
if (login.status !== 200) { console.log(await login.text()); process.exit(1); }
const cookie = login.headers.get('set-cookie').split(';', 1)[0];
const res = await fetch(BASE + '/api/licenses', { headers: { Cookie: cookie } });
const data = await res.json();
for (const l of data.licenses) {
  console.log(l.id, '|', l.plan, '|', l.status, '|', l.deviceThumbprint.slice(0, 16), '|', l.deviceLabel);
}
