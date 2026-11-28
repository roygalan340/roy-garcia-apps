@echo off
chcp 65001 >nul
title Guardar Token de Cloudflare
color 1F
cls
echo ======================================================================
echo             CONFIGURAR TOKEN DE CLOUDFLARE
echo ======================================================================
echo.
echo Haz clic derecho en esta ventana para PEGAR tu token:
echo.
set /p TOKEN="Pega tu token aqui y presiona ENTER: "
if "%TOKEN%"=="" (
    echo No pegaste ningun token.
    pause
    exit /b
)
<nul set /p="%TOKEN%"> cloudflare_token.txt
echo.
echo ======================================================================
echo ¡LISTO! Tu token quedo guardado en cloudflare_token.txt
echo Ahora ya puedes abrir 'publicar_cloud.bat' y presionar la opcion [1].
echo ======================================================================
echo.
pause
