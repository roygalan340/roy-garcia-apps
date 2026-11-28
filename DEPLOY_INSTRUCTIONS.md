# Guía de Publicación en la Nube - Roy Garcia Imprenta

Este proyecto incluye el script automatizado **`publicar_cloud.bat`** para que puedas publicar la aplicación completa en **Google Cloud Run** directamente desde tu computadora con un solo clic.

---

## 🚀 Requisitos Previos en tu Computadora (Windows)

1. **Node.js**:
   - Descarga e instala la versión recomendada (LTS) desde [nodejs.org](https://nodejs.org/).
2. **Google Cloud SDK (gcloud CLI)**:
   - Descarga e instala el instalador oficial de Windows desde:  
     👉 [cloud.google.com/sdk/docs/install#windows](https://cloud.google.com/sdk/docs/install#windows)
   - Al finalizar la instalación, marca la casilla para inicializar `gcloud`.

---

## 📦 Pasos para Publicar

1. Ve a la carpeta del proyecto en tu Escritorio.
2. Haz **doble clic** sobre el archivo **`publicar_cloud.bat`**.
3. Se abrirá una ventana interactiva con las siguientes opciones:
   - **Opción [3] - Iniciar Sesión**: Si es tu primera vez, presiona `3` para iniciar sesión en tu cuenta de Google Cloud y seleccionar tu proyecto.
   - **Opción [1] - Publicar en Google Cloud Run**: Presiona `1` y luego `Enter`. El script:
     - Verificará que las herramientas estén instaladas.
     - Compilará la aplicación para producción (`npm run build`).
     - Subirá el contenedor con el frontend y el backend a Google Cloud.
     - Te entregará al finalizar el **enlace HTTPS público** (ejemplo: `https://roy-garcia-sellos-xxxxx.a.run.app`).

---

## 🛠 Probar en tu PC antes de publicar

Si deseas probar la versión de producción en tu propia máquina antes de subirla a la nube:
- Selecciona la **Opción [2]** en `publicar_cloud.bat`.
- Se compilará el proyecto y se abrirá automáticamente en tu navegador en `http://localhost:3000`.

---

## 🌐 Configuración de Dominio Propio (Opcional)

Si en el futuro deseas conectar un dominio propio (por ejemplo `sellosroygarcia.com`):
1. Ingresa a la [Consola de Google Cloud Run](https://console.cloud.google.com/run).
2. Haz clic en el servicio `roy-garcia-sellos`.
3. Ve a la pestaña **Asignaciones de dominios personalizados** (Custom domains) y agrega tu dominio con el certificado SSL gratuito que Google Cloud provee de forma automática.
