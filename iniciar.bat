@echo off
cd /d "%~dp0"
if errorlevel 1 (
  echo Nao foi possivel acessar a pasta do projeto.
  pause
  exit /b 1
)

start "Backend" cmd /k "npm run dev"
start "Frontend" cmd /k "npm run frontend:dev"
