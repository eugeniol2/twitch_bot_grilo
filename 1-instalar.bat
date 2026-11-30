@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Bot do 21 - Instalar

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo O Node.js nao esta instalado.
  echo Vou abrir o site: baixe a versao LTS, instale e depois abra este arquivo de novo.
  start "" "https://nodejs.org/pt"
  pause
  exit /b
)

echo Instalando o que o bot precisa (pode demorar um pouco)...
call npm install
if errorlevel 1 (
  echo.
  echo Deu erro na instalacao. Tire um print desta janela e mande pra quem te passou o bot.
  pause
  exit /b
)

if not exist .env (
  copy .env.example .env >nul
  echo.
  echo Criei o arquivo .env. Vou abrir ele no Bloco de Notas: preencha, salve e feche.
  notepad .env
)

echo.
echo Pronto! Agora abra o 2-autorizar.bat
pause
