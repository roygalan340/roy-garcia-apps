@echo off
title Billar Control - Subir a GitHub
color 0B
cd /d "%~dp0"

echo ============================================
echo   BILLAR CONTROL - RESPALDO EN GITHUB
echo ============================================
echo.

git status --short | findstr /r "." >nul
if errorlevel 1 (
  echo No hay cambios nuevos para subir.
  echo.
  pause
  exit /b 0
)

echo Cambios detectados:
echo.
git status --short
echo.
set /p MSG="Escribe una descripcion del cambio (Enter = respaldo automatico): "
if "%MSG%"=="" set "MSG=Respaldo automatico %DATE% %TIME:~0,5%"

git add -A
git commit -m "%MSG%"
if errorlevel 1 (
  echo.
  echo ERROR al crear el commit.
  pause
  exit /b 1
)

echo.
echo Subiendo a GitHub (roy-garcia-apps)...
git push origin main
if errorlevel 1 (
  echo.
  echo ERROR al subir. Revisa tu conexion a internet
  echo y que hayas iniciado sesion en GitHub.
  pause
  exit /b 1
)

echo.
echo ============================================
echo   RESPALDO COMPLETO - codigo seguro en GitHub
echo ============================================
echo.
pause
