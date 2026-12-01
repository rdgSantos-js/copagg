@echo off
cd /d "%~dp0"
if errorlevel 1 (
  echo Nao foi possivel acessar a pasta do projeto.
  pause
  exit /b 1
)

call npm run start:autosync
if errorlevel 1 (
  echo Nao foi possivel iniciar a sincronizacao automatica.
  pause
  exit /b 1
)
