@echo off
cd /d "%~dp0"
if exist cloudflare_token.txt set /p CLOUDFLARE_API_TOKEN=<cloudflare_token.txt
call npm run build
call npx wrangler pages deploy dist --project-name=roy-garcia-sellos --branch=main
pause