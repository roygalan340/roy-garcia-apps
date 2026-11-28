@echo off
setlocal
title PUBLICAR BILLAR CONTROL EN CLOUDFLARE
color 0B

echo ================================================
echo       BILLAR CONTROL - PUBLICACION WEB
echo ================================================
echo.
cd /d "%~dp0"

if not exist "package.json" (
  echo ERROR: No encuentro package.json.
  echo Coloca este BAT dentro de la carpeta principal del proyecto.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js no esta instalado o no esta en el PATH.
  pause
  exit /b 1
)

echo [1/6] Corrigiendo version incompatible de esbuild...
call npm pkg set "devDependencies.esbuild=~0.28.2"
if errorlevel 1 goto error

echo.
echo [2/6] Instalando dependencias...
call npm install
if errorlevel 1 goto error

echo.
echo [3/6] Generando la version web...
call npm run build
if errorlevel 1 goto error

if not exist "dist\index.html" (
  echo ERROR: No se genero dist\index.html.
  goto error
)

echo.
echo [4/6] Comprobando acceso a Cloudflare...
call npx wrangler whoami
if errorlevel 1 (
  echo.
  echo Inicia sesion en Cloudflare en el navegador que se abrira.
  call npx wrangler login
  if errorlevel 1 goto error
)

echo.
echo [5/6] Creando o verificando el proyecto Cloudflare Pages...
call npx wrangler pages project create billar-control --production-branch=main
REM Si ya existe, Wrangler puede mostrar un aviso; continuamos con la publicacion.

echo.
echo [6/6] Publicando Billar Control...
call npx wrangler pages deploy dist --project-name=billar-control --branch=main
if errorlevel 1 goto error

echo.
echo ================================================
echo PUBLICACION COMPLETADA
echo Enlace: https://billar-control.pages.dev
echo ================================================
>"%~dp0ENLACE_PUBLICACION.txt" echo https://billar-control.pages.dev
echo Enlace guardado en: "%~dp0ENLACE_PUBLICACION.txt"
echo.
start "" "https://billar-control.pages.dev"
pause
exit /b 0

:error
echo.
echo ================================================
echo NO SE PUDO COMPLETAR LA PUBLICACION.
echo Revisa el error que aparece arriba.
echo ================================================
pause
exit /b 1
