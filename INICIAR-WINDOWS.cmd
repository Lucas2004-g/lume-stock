@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto semnode
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 goto semnode
echo Deixe esta janela aberta. Use no navegador o endereco mostrado a seguir.
node servidor.mjs
if errorlevel 1 pause
exit /b
:semnode
echo Instale o Node.js 24 ou superior, feche esta janela e tente novamente.
pause
exit /b 1
