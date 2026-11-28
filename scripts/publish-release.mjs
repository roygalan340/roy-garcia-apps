// Sube el APK de release a GitHub Releases (tag "latest") de roy-garcia-apps.
// El enlace de descarga nunca cambia:
//   https://github.com/roygalan340/roy-garcia-apps/releases/download/latest/Billar_Control.apk
// Uso: node scripts/publish-release.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'roygalan340/roy-garcia-apps';
const ASSET_NAME = 'Billar_Control.apk';
const TOKEN_FILE = 'D:/ROY_GARCIA_CLAVES/github-token.txt';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const token = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
const apkPath = path.join(ROOT, 'Billar_Control-v1.0-RELEASE.apk');
if (!fs.existsSync(apkPath)) {
  console.error('No existe:', apkPath);
  process.exit(1);
}
const apk = fs.readFileSync(apkPath);
const H = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'billar-control-release',
};

const list = await (await fetch(`https://api.github.com/repos/${REPO}/releases`, { headers: H })).json();
let release = list.find((r) => r.tag_name === 'latest');
if (!release) {
  const created = await fetch(`https://api.github.com/repos/${REPO}/releases`, {
    method: 'POST',
    headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tag_name: 'latest',
      target_commitish: 'main',
      name: 'Billar Control - Ultima version',
      body: 'Descarga siempre esta version. Billar Control para Android.',
      draft: false,
      prerelease: false,
    }),
  });
  release = await created.json();
  if (!created.ok) {
    console.error('No se pudo crear la release:', created.status, JSON.stringify(release));
    process.exit(1);
  }
}

const assets = await (await fetch(release.assets_url, { headers: H })).json();
const old = assets.find((a) => a.name === ASSET_NAME);
if (old) {
  const del = await fetch(old.url, { method: 'DELETE', headers: H });
  if (!del.ok) console.warn('No se pudo borrar el asset viejo:', del.status);
}

const upload = await fetch(`${release.upload_url.split('{')[0]}?name=${ASSET_NAME}`, {
  method: 'POST',
  headers: { ...H, 'Content-Type': 'application/vnd.android.package-archive' },
  body: apk,
});
const result = await upload.json();
if (!upload.ok) {
  console.error('Error al subir el APK:', upload.status, JSON.stringify(result));
  process.exit(1);
}
console.log('APK publicado. Enlace fijo de descarga:');
console.log(result.browser_download_url);
