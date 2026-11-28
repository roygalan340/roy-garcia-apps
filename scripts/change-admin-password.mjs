// Cambia la contrasena del panel de licencias en produccion (Cloud Run + Secret Manager).
// Uso: node scripts/change-admin-password.mjs "NUEVA-CONTRASENA"
// La contrasena queda guardada en D:/ROY_GARCIA_CLAVES/BILLAR-LICENSE-ADMIN-CREDENTIALS.txt
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePasswordHash } from '../developer-private/license-admin/src/auth.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('Uso: node scripts/change-admin-password.mjs "NUEVA-CONTRASENA" (minimo 8 caracteres)');
  process.exit(1);
}

const envPath = path.join(root, 'developer-private/license-admin/.env');
const credsPath = 'D:/ROY_GARCIA_CLAVES/BILLAR-LICENSE-ADMIN-CREDENTIALS.txt';

const hash = await makePasswordHash(password);

// 1. .env local
let env = fs.readFileSync(envPath, 'utf8');
env = env.replace(/^ADMIN_PASSWORD_HASH=.*$/m, 'ADMIN_PASSWORD_HASH=' + hash);
fs.writeFileSync(envPath, env);

// 2. Secret Manager (gcloud debe estar autenticado)
const gcloudCandidates = [
  'gcloud.cmd',
  'gcloud',
  path.join(process.env.LOCALAPPDATA || '', 'Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd'),
  path.join(process.env.USERPROFILE || '', 'AppData/Local/Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd'),
];
let secretUpdated = false;
let lastError = null;
for (const candidate of gcloudCandidates) {
  try {
    execSync(`"${candidate}" secrets versions add billar-admin-password-hash --project=billar-control-licenses --data-file=-`, {
      input: hash,
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    secretUpdated = true;
    break;
  } catch (error) {
    lastError = error;
  }
}
if (!secretUpdated) {
  console.error('No se pudo actualizar Secret Manager. Ultimo error:', lastError?.message);
  console.error('Verifica que gcloud este instalado y autenticado (gcloud auth login).');
  process.exit(1);
}

// 3. Archivo de credenciales local
let creds = fs.readFileSync(credsPath, 'utf8');
creds = creds.replace(/^Contrasena:.*$/m, 'Contrasena: ' + password);
fs.writeFileSync(credsPath, creds);

console.log('Contrasena actualizada en: .env local, Secret Manager y archivo de credenciales.');
console.log('El servidor toma el nuevo valor en el proximo arranque (escalado desde cero, ~1 min).');
