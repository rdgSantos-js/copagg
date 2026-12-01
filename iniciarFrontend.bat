@echo off
cd /d "%~dp0"
if errorlevel 1 (
  echo Nao foi possivel acessar a pasta do projeto.
  pause
  exit /b 1
)

call npm run frontend:dev
if errorlevel 1 (
  echo Nao foi possivel iniciar o frontend.
  pause
  exit /b 1
)
