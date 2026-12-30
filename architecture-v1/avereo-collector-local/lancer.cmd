@echo off
rem Met a jour l'index puis ouvre la recherche locale d'AVEREO Collector.
rem Usage : lancer.cmd "dossier des donnees"   (le dossier contient config.json)
setlocal
set "OUTIL=%~dp0"
set "DONNEES=%~1"
set "PY=%OUTIL%.venv\Scripts\python.exe"
if not exist "%PY%" if exist "%OUTIL%..\..\..\AVEREO\architecture-v1\avereo-collector-local\.venv\Scripts\python.exe" set "PY=%OUTIL%..\..\..\AVEREO\architecture-v1\avereo-collector-local\.venv\Scripts\python.exe"
if "%DONNEES%"=="" (
  echo Usage : lancer.cmd "dossier des donnees"
  exit /b 1
)
if not exist "%PY%" (
  echo Premiere utilisation : preparation de l'environnement Python...
  python -m venv "%OUTIL%.venv" || goto :erreur
  "%PY%" -m pip install --disable-pip-version-check -r "%OUTIL%requirements.txt" || goto :erreur
)
echo Mise a jour de l'index...
"%PY%" "%OUTIL%collector.py" indexer --donnees "%DONNEES%" || goto :erreur
"%PY%" "%OUTIL%collector.py" servir --donnees "%DONNEES%" --ouvrir || goto :erreur
exit /b 0

:erreur
echo Une erreur est survenue : voir les messages ci-dessus.
pause
exit /b 1
