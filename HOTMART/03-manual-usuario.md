# Manual de usuario — Billar Control

## Pantallas principales (barra inferior)

### Mesas
- Vista de todas las mesas con su estado: **Libre, Jugando, Pausada, Reservada**.
- **Iniciar juego**: toca una mesa libre, escribe el nombre del cliente (opcional)
  y confirma la tarifa.
- Durante el juego se muestra el **cronómetro en vivo** y el costo acumulado.
- **Pausar / Reanudar**: congela el cobro sin perder el tiempo jugado.
- **Agregar productos**: suma consumos de la barra (cervezas, snacks, etc.) a la
  mesa; se descuentan del stock automáticamente.
- **Reservar**: programa una mesa para un cliente y horario.
- **Cobrar**: cierra la mesa, calcula tiempo + productos, elige método de pago
  (Efectivo, QR, Transferencia u otro) y genera el **recibo/ticket** imprimible
  o compartible.

### Ventas
- Historial de todas las ventas y OPs emitidas.
- Reimprimir o compartir cualquier recibo.
- Eliminar ventas (disponible según tu rol).

### Productos
- Catálogo de productos de barra con **precio y stock**.
- Agregar, editar o eliminar productos.
- **Venta directa**: cobra productos sin mesa (ej. venta en barra).

### Caja
- **Apertura de caja**: registra el saldo inicial del turno.
- Registra **ingresos** y **egresos** del día con motivo.
- Muestra ventas en efectivo, QR y transferencias por separado.
- **Cierre de caja**: cuenta el efectivo real y calcula la **diferencia**
  (sobrante/faltante) automáticamente.

### Administración (requiere PIN de administrador)
- Nombre del salón, subtítulo, dirección, teléfono.
- **Tarifas**: precio por hora general, modo de cobro (proporcional o por
  bloques) y cargo mínimo.
- **PIN** de administrador y de empleado.
- **Respaldo**: exporta todos tus datos a un archivo JSON e impórtalo en otro
  teléfono o tras una reinstalación.
- Restablecer datos de fábrica (cuidado: borra la información local).

## Roles

- **Empleado**: puede operar mesas, ventas, productos y caja.
- **Administrador**: todo lo anterior + configuración, tarifas y ajustes.
  El cambio de rol se hace con PIN desde el ícono de candado.

## Licencia y demo

- La app inicia con **15 días de demo** sin registro.
- Banner superior muestra los días restantes y el botón **ACTIVAR**.
- Tras activar, la app funciona **sin Internet** de forma permanente.
