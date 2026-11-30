@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Bot do 21 - LIGADO (feche esta janela pra desligar)
call npm start
echo.
echo O bot parou. Se apareceu algum erro acima, tire um print e mande pra quem te passou o bot.
pause
