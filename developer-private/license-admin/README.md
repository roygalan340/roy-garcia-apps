# Billar Control — panel privado de licencias (Fase B)

Proyecto independiente del cliente Android. No se importa desde Vite/Capacitor y su panel no está en la carpeta `public` del cliente. El servidor sirve solo `public/` de este subproyecto.

## Alcance actual

- Emite JWS de licencia Ed25519 para `P30D`, `P90D`, `P180D`, `P365D` y `LIFETIME`.
- Vincula cada emisión a una huella de clave pública del dispositivo.
- Registra emisión, verificación manual de compra Hotmart, activación reportada manualmente, expiración, revocación y transferencias.
- La revisión de Hotmart es manual. No hay integración de pagos, webhook ni activación automática desde el cliente.
- La app Android cliente usa un reto de un solo uso y prueba de posesión de la clave privada del teléfono durante la primera activación. Después verifica la firma localmente y no necesita conectarse al servidor para iniciar.

## Requisitos

- Node.js 24 o superior (incluye `node:sqlite`).
- Para producción: HTTPS en un proxy inverso, almacenamiento persistente y una ruta de clave privada Ed25519 accesible solo por la identidad del servicio.
- No se necesita `npm install`; el backend usa módulos integrados de Node.

## Preparación local

1. Copia `.env.example` a `.env` dentro de este subproyecto.
2. Ejecuta `npm run setup:admin` en una terminal local interactiva (en PowerShell de Windows, usa `npm.cmd run setup:admin`). El asistente pide una contraseña sin mostrarla y genera parámetros scrypt y un secreto TOTP. Guarda sus resultados únicamente en el entorno privado del servidor; no los pegues en el código, el panel web ni Vite.
3. En el host destinado al servidor, crea una carpeta de secretos con ACL restringida al operador y a la cuenta del servicio. No guardes la clave privada en el repositorio ni en la copia del cliente.
4. Configura `LICENSE_SIGNING_PRIVATE_KEY_PATH` con una ruta absoluta fuera de este subproyecto y de toda la copia de trabajo. Configura un `LICENSE_SIGNING_KID` único. En Windows, restringe previamente la ACL de la carpeta de claves al operador y la cuenta de servicio; solo entonces configura `LICENSE_KEY_ACL_CONFIRMED=1`.
5. Ejecuta `npm run keys:generate` una sola vez en ese entorno (en PowerShell de Windows, `npm.cmd run keys:generate`). El script carga las variables de `.env`, se niega a sobrescribir claves existentes y no imprime ni copia la clave privada. La clave pública raw base64url y el identificador `kid` se consultan desde el panel autenticado.
6. Completa las variables de `.env` para el entorno privado. No incluyas valores reales en el repositorio.
7. Ejecuta `npm start` (en PowerShell de Windows, `npm.cmd start`); abre `http://127.0.0.1:4318` solo para pruebas locales.
8. Para conectar una compilación cliente, configura `CLIENT_ORIGINS` con los orígenes WebView exactos. Publica el API bajo HTTPS y define en `.env.local` del proyecto cliente `VITE_LICENSE_API_BASE_URL`, `VITE_LICENSE_SIGNING_KID` y `VITE_LICENSE_PUBLIC_KEY` usando únicamente los valores públicos exportados desde el panel. No expongas el panel administrativo a Internet sin controles de red y TLS.

El servidor falla al iniciar si faltan credenciales o la clave privada. En producción `PUBLIC_ORIGIN` debe ser HTTPS y el proceso debe quedar detrás de un proxy TLS. El bind predeterminado es `127.0.0.1`; no se debe exponer el proceso HTTP directamente a Internet.

## Autenticación y controles

- Sin registro público ni credenciales predeterminadas.
- Inicio de sesión con contraseña scrypt y código TOTP.
- Sesión aleatoria de servidor, cookie `HttpOnly`, `SameSite=Strict`, y `Secure` en producción.
- Límite temporal de intentos fallidos en memoria; protección CSRF por origen estricto y JSON de mismo origen.
- Sin CORS, CDN, scripts externos ni secretos en el panel.
- En producción, restringe ACL del archivo de clave, configura HTTPS, limita acceso de red y protege/respaldada la base SQLite.

## Flujo administrativo

1. En el teléfono (cuando se implemente Fase C) se mostrará una huella de la clave pública Android Keystore.
2. El operador pega esa huella en el panel y elige el plan.
3. Para Hotmart, el operador introduce el identificador de compra y marca que lo comprobó manualmente en Hotmart. Para cortesías/otros pagos, debe dejar una justificación.
4. El servidor emite el JWS firmado y el operador entrega el token al cliente.
5. El cliente valida la firma y la vinculación localmente, solicita un reto al API y firma la prueba con su clave Android Keystore. El backend confirma la licencia emitida y registra la activación del cliente.

Para transferir, el operador proporciona la huella nueva. Se firma una licencia de reemplazo con el mismo plan y vencimiento restante; la anterior queda marcada como transferida en la base. Un teléfono desconectado no recibe una revocación inmediata: una licencia offline, especialmente vitalicia, puede seguir funcionando en el equipo antiguo.

## Licencia y almacenamiento

El JWS incluye versión, emisor, audiencia `com.billarcontrol.app`, `jti`, plan, `iat`, `nbf`, vencimiento cuando aplica y `device.jkt`. El panel nunca entrega la clave privada. La app cliente incorpora solo la clave pública raw identificada por `kid`.

La base SQLite y los registros administrativos son datos privados. En producción configura `LICENSE_DATABASE_PATH` en un volumen persistente con permisos limitados y copias cifradas.

## Límites

Un teléfono sin conexión no ofrece un reloj confiable a perpetuidad. La app registra una marca de tiempo de alto nivel cifrada con una clave Android Keystore y detecta retrocesos del reloj, pero no puede garantizar el vencimiento ante manipulación del sistema, root o modificación del APK. Una transferencia no puede inutilizar inmediatamente un token que ya se validó y permanezca en un teléfono desconectado.

## Pruebas

Desde este directorio ejecuta `npm test` (en PowerShell de Windows, `npm.cmd test`). Las pruebas usan claves temporales en memoria y base SQLite `:memory:`; no generan ni leen claves de producción.
