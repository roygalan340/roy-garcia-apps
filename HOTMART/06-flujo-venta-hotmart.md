# Flujo de venta y entrega — Billar Control en Hotmart

## Producto en Hotmart

- Nombre sugerido: **Billar Control — Gestión para salones de billar (Android)**.
- Entregable digital: el archivo `Billar_Control-vX.Y.apk` + el PDF de
  instrucciones (`01-instalacion.md` + `02-activacion-licencia.md` combinados
  en un solo PDF para el comprador).
- Precio sugerido por plan: definir (30/90/180/365 días o vitalicio).

## Flujo de entrega de licencia (manual, sin integración automática)

1. El cliente compra en Hotmart → recibe el APK y las instrucciones.
2. Instala la app → arranca la demo de 15 días.
3. Para activar, el cliente nos envía su **Identificador criptográfico del
   teléfono** (visible en la pantalla de activación) + número de pedido Hotmart.
4. El operador verifica la compra en el panel de Hotmart.
5. En el panel de licencias (`https://<servidor>/`):
   - Pegar la huella del dispositivo.
   - Elegir plan.
   - `purchaseMode = hotmart`, pegar referencia del pedido, marcar
     "verificado manualmente".
   - Emitir → el sistema genera el código JWS firmado Ed25519.
6. Enviar el código al cliente por el canal de soporte.
7. El cliente lo pega en la app → activado en ese teléfono, funciona offline.

## Por qué es así

La licencia está ligada a la clave criptográfica del dispositivo (Android
Keystore). Por eso el código solo puede emitirse **después** de conocer la
huella del teléfono del comprador — no se puede entregar un código genérico
válido para todos.

## Panel de licencias (operador)

- URL: `https://<URL-CLOUD-RUN>/`
- Acceso: usuario + contraseña + código TOTP (credenciales en
  `D:\ROY_GARCIA_CLAVES\BILLAR-LICENSE-ADMIN-CREDENTIALS.txt`).
- Funciones: emitir licencias, registrar activaciones reportadas,
  transferencias entre teléfonos, revocación, historial de eventos.
- Nunca exponer el panel ni las credenciales; la clave privada de firma vive
  solo en Secret Manager de Google Cloud.
