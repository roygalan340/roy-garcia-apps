@echo off
title Billar Control - Publicar APK en GitHub
color 0A
cd /d "%~dp0"

echo ============================================
echo   PUBLICAR APK - ENLACE DE DESCARGA
echo ============================================
echo.
echo   https://github.com/roygalan340/roy-garcia-apps/releases/download/latest/Billar_Control.apk
echo.

if not exist "Billar_Control-v1.0-RELEASE.apk" (
  echo [ERROR] No existe Billar_Control-v1.0-RELEASE.apk
  echo Compila primero el proyecto o genera el APK.
  pause
  exit /b 1
)

node scripts\publish-release.mjs
if errorlevel 1 (
  echo.
  echo ERROR al publicar. Revisa tu conexion a internet.
  pause
  exit /b 1
)

echo.
echo El enlace de descarga ya sirve la version nueva.
start "" "https://github.com/roygalan340/roy-garcia-apps/releases/latest"
pause
