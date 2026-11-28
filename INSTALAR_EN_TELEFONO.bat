@echo off
title Billar Control - Instalador en telefono
color 0A
cd /d "%~dp0"

set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
set "APK=%~dp0Billar_Control-v1.0-RELEASE.apk"

if not exist "%ADB%" set "ADB=adb"

echo ============================================
echo   BILLAR CONTROL - Instalacion en telefono
echo ============================================
echo.

if not exist "%APK%" (
  echo [ERROR] No se encontro el APK:
echo   %APK%
  pause
  exit /b 1
)

echo Conecta el telefono por USB y acepta "Depuracion USB".
echo.

"%ADB%" start-server >nul 2>&1
"%ADB%" devices | findstr /r "device$" >nul
if errorlevel 1 (
  echo [AVISO] No hay telefono detectado.
  echo.
  echo Si es la primera vez en este telefono:
  echo   1. Activa "Opciones de desarrollador" (toca 7 veces "Numero de compilacion" en Ajustes ^> Acerca del telefono^).
  echo   2. En "Opciones de desarrollador" activa "Depuracion USB".
  echo   3. Conecta el cable y acepta el aviso en el telefono.
  echo.
  pause
  exit /b 1
)

echo [1/2] Instalando Billar_Control-v1.0-RELEASE.apk...
echo       (conserva los datos si ya estaba instalada)
"%ADB%" install -r "%APK%"
if errorlevel 1 (
  echo.
  echo [ERROR] La instalacion fallo. Revisa que el telefono este desbloqueado
  echo        y que aceptaste la depuracion USB.
  pause
  exit /b 1
)

echo [2/2] Abriendo la app...
"%ADB%" shell monkey -p com.billarcontrol.app -c android.intent.category.LAUNCHER 1 >nul 2>&1

echo.
echo ============================================
echo   LISTO - Billar Control instalado
echo ============================================
echo.
echo La app ya esta abierta en el telefono.
echo Si es una venta nueva, el cliente vera la DEMO de 15 dias.
echo.
pause
