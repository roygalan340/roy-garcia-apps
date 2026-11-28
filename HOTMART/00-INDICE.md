# Billar Control — Documentación de venta Hotmart

App Android de gestión para salones de billar: control de mesas con cronómetro,
cobro automático, productos/barra, caja diaria, ventas y reportes. Funciona 100%
sin Internet después de la activación.

## Contenido de esta carpeta

| Archivo | Uso |
|---|---|
| `01-instalacion.md` | Instrucciones que recibe el comprador para instalar el APK |
| `02-activacion-licencia.md` | Manual de activación de la licencia (demo 15 días + código) |
| `03-manual-usuario.md` | Descripción de funciones y uso diario |
| `04-requisitos.md` | Requisitos técnicos y de funcionamiento |
| `05-soporte.md` | Procedimiento de soporte al cliente |
| `06-flujo-venta-hotmart.md` | Procedimiento interno de venta y entrega de licencias |

## Resumen del modelo de licencia

- Al instalar, la app inicia una **demo gratuita de 15 días** automáticamente.
- Al terminar la demo (o antes), el cliente activa con un **código de licencia**.
- Cada licencia queda **vinculada a un solo teléfono** (huella criptográfica de la
  clave del dispositivo Android Keystore; no se puede copiar a otro equipo).
- La activación requiere Internet **una sola vez**; después la app verifica la
  firma digital localmente y funciona **sin conexión permanente**.
- Los datos del salón (mesas, ventas, caja, productos) **no se borran** al
  activar ni al cambiar de licencia.
- Planes disponibles: 30, 90, 180 y 365 días, o licencia vitalicia.
