@echo off
cd /d "%~dp0"
if errorlevel 1 (
  echo Nao foi possivel acessar a pasta do projeto.
  pause
  exit /b 1
)

start "API" cmd /c ""%~dp0iniciarAPI.bat""
start "AutoSync" cmd /c ""%~dp0iniciarAutoSync.bat""
start "Frontend" cmd /c ""%~dp0iniciarFrontend.bat""
