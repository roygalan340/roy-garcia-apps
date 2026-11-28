# Despliegue del servidor de licencias en Google Cloud Run

Guía paso a paso para publicar `license-admin` con costo ~$0 (cuota gratuita).

## 0. Prerrequisitos (una sola vez)

1. Instala Google Cloud SDK: https://cloud.google.com/sdk/docs/install (elige el instalador de Windows).
2. Abre "Google Cloud SDK Shell" o PowerShell y ejecuta:
   ```
   gcloud auth login
   gcloud config set project TU_PROYECTO
   ```
3. Activa la facturación en el proyecto (Cloud Run exige cuenta de facturación activa aunque uses la cuota gratuita). Configura un presupuesto con alerta en: Facturación → Presupuestos y alertas → crear presupuesto (ej. $1) con alertas por correo. Esto evita cargos inesperados.

## 1. Crear el bucket para la base de datos

```
gcloud storage buckets create gs://NOMBRE_UNICO-billar-licenses --location=us-central1 --uniform-bucket-level-access
```

El servicio usa este bucket para guardar `licenses.sqlite` de forma persistente (el disco de Cloud Run es efímero).

## 2. Crear los secretos en Secret Manager

```
gcloud secrets create billar-admin-password-hash --data-file=-
```
(pega el valor de `ADMIN_PASSWORD_HASH` del archivo de credenciales cuando lo pida; termina con Ctrl+Z + Enter en Windows)

Repite para:
- `billar-admin-totp-secret` ← `ADMIN_TOTP_SECRET`
- `billar-license-signing-key` ← contenido completo del archivo `D:\ROY_GARCIA_CLAVES\license-ed25519-private.pem`

Luego concede acceso a la cuenta de servicio de Cloud Run:

```
gcloud secrets add-iam-policy-binding billar-admin-password-hash --member="serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com" --role="roles/secretmanager.secretAccessor"
```
(repite para los otros dos secretos; el número de proyecto lo ves con `gcloud projects describe TU_PROYECTO --format="value(projectNumber)"`)

## 3. Dar acceso al bucket

```
gcloud storage buckets add-iam-policy-binding gs://NOMBRE_UNICO-billar-licenses --member="serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com" --role="roles/storage.objectAdmin"
```

## 4. Desplegar

Desde esta carpeta (`developer-private/license-admin`):

```
gcloud run deploy billar-license-admin ^
  --source . ^
  --region us-central1 ^
  --allow-unauthenticated ^
  --max-instances 1 ^
  --memory 512Mi ^
  --cpu 1 ^
  --set-env-vars "NODE_ENV=production,HOST=0.0.0.0,PORT=8080,PUBLIC_ORIGIN=https://URL-A-DEFINIR,CLIENT_ORIGINS=https://localhost,capacitor://localhost,LICENSE_DATABASE_PATH=/tmp/licenses.sqlite,LICENSE_DATABASE_GCS_BUCKET=NOMBRE_UNICO-billar-licenses,LICENSE_SIGNING_KID=billar-lic-2026-11,ADMIN_USERNAME=USUARIO" ^
  --set-secrets "ADMIN_PASSWORD_HASH=billar-admin-password-hash:latest,ADMIN_TOTP_SECRET=billar-admin-totp-secret:latest,LICENSE_SIGNING_PRIVATE_KEY_PEM=billar-license-signing-key:latest"
```

Notas:
- `PUBLIC_ORIGIN` debe ser la URL `https://...run.app` que asigna Cloud Run. Despliega una vez con cualquier URL https válida, copia la URL real, actualiza `PUBLIC_ORIGIN` con:
  ```
  gcloud run services update billar-license-admin --region us-central1 --update-env-vars "PUBLIC_ORIGIN=https://URL-REAL.a.run.app"
  ```
- `--max-instances 1` evita que dos instancias escriban la base al mismo tiempo.
- `--allow-unauthenticated` es necesario porque la app del cliente llama a `/api/activation/*` sin login (esos endpoints tienen sus propias protecciones: origen permitido, rate limit y prueba de posesión del dispositivo).

## 5. Verificación

```
curl https://URL-REAL.a.run.app/api/activation/challenge -X POST -H "Content-Type: application/json" -H "Origin: https://localhost" -d "{\"publicKey\":\"x\"}"
```
Debe responder `{"error":"invalid_device_key"}` (HTTP 400), lo que confirma que el servicio está vivo.

Panel admin: `https://URL-REAL.a.run.app/` — inicia sesión con el usuario/contraseña/TOTP del archivo de credenciales.

## 6. Configurar la app cliente

En `src/services/licenseServiceV2.ts` cambia `DEFAULT_API_BASE_URL`... (ver constante) por la URL real, recompila el APK/AAB y `npx cap sync android`.

## Costos estimados (cuota gratuita)

- Cloud Run: 2M requests/mes, 360.000 GB-s/mes gratis → el servidor de licencias usa una fracción mínima.
- Cloud Storage: 5 GB gratis → la base pesa KBs.
- Secret Manager: 6 versiones de secreto gratis → usamos 3.
- Facturación sigue siendo necesaria como método de pago; con el presupuesto/alerta no habrá cargos por este uso.
