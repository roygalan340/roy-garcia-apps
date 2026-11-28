# Procedimiento de soporte al cliente — Billar Control

## Canales

- WhatsApp / ticket de Hotmart: [COMPLETAR número de WhatsApp de soporte]
- Horario: [COMPLETAR]

## Casos frecuentes

### "No puedo instalar el APK"
- Indicar que habilite "Instalar apps desconocidas" para la app Archivos/Downloads
  (ver `01-instalacion.md`).

### "La app pide activación y ya pagué"
1. Pedir captura del mensaje de activación donde se ve el **Identificador
   criptográfico del teléfono**.
2. Verificar la compra en Hotmart (número de pedido / email del comprador).
3. En el panel de licencias: ingresar la huella del dispositivo + plan +
   referencia de compra de Hotmart (marcar verificación manual).
4. Copiar el código de licencia generado y enviarlo al cliente.
5. El cliente lo pega en la app → queda activado.

### "Mi licencia no funciona / dice que pertenece a otro teléfono"
- Significa que el código se generó para otro dispositivo. Pedir el
  identificador correcto y re-emitir (o usar **transferencia** si el cliente
  cambió de teléfono; conserva el tiempo restante del plan).

### "Quiero cambiar de teléfono"
- En el panel: acción **transferir** con la huella nueva. La licencia anterior
  queda invalidada: el teléfono viejo **se autobloquea la próxima vez que abra
  la app con Internet** (la app verifica la licencia en línea al iniciar;
  sin conexión sigue funcionando hasta que se conecte). El tiempo restante
  del plan se conserva en el equipo nuevo.

### "Desinstalé la app y mi licencia ya no funciona"
- Al desinstalar, Android borra la llave del dispositivo y los datos locales:
  el teléfono genera una **huella nueva** y la licencia anterior queda
  inválida para ese equipo. Además la demo de 15 días vuelve a empezar.
- Procedimiento (2 minutos):
  1. El cliente reinstala y toca **ACTIVAR** → copia la **huella nueva**.
  2. En el panel: abrir la licencia del cliente → acción **Transferir** con la
     huella nueva (conserva los días restantes del plan).
  3. Enviar el código nuevo → el cliente lo pega y queda activado.
- Advertir al cliente: desinstalar también borra mesas, sesiones y corte de
  caja. Reinstalar **encima** (sin desinstalar) sí conserva los datos.

### "Perdí mis datos / cambié de teléfono sin respaldo"
- Los datos locales no son recuperables sin respaldo. La licencia sí puede
  transferirse. Recomendación preventiva: exportar respaldo semanalmente.

### "La app se cierra o da error"
1. Pedir modelo de teléfono y versión de Android.
2. Reinstalar encima (sin desinstalar) conserva los datos.
3. Si persiste, escalar con captura de pantalla.

## Reglas del panel de licencias

- Nunca compartir la clave privada de firma ni el acceso al panel.
- Toda emisión exige referencia de compra Hotmart verificada manualmente
  (o justificación para cortesías).
- Una licencia vigente por dispositivo; no re-emitir duplicados.
