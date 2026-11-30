@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Bot do 21 - Autorizar na Twitch
echo Vai abrir o navegador. Entre na conta que vai falar no chat e clique em "Autorizar".
echo.
call npm run autorizar
pause
