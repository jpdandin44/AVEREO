@echo off
rem Collecte lente d'un site........
rem Usage : collecter_site.cmd [nombre de pages] ["dossier des donnees"]
rem         collecter_site.cmd oublier   (efface les identifiants du coffre de Windows)
setlocal
title AVEREO Collector - collecte du site
set "OUTIL=%~dp0"
set "PAGES=%~1"
if "%PAGES%"=="" set "PAGES=5"
set "DONNEES=%~2"
if "%DONNEES%"=="" set "DONNEES=%OUTIL%..\..\..\AVEREO COLLECTOR\GED_LOCALE"
set "PY=%OUTIL%.venv\Scripts\python.exe"
if not exist "%PY%" set "PY=%OUTIL%..\..\..\AVEREO\architecture-v1\avereo-collector-local\.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Environnement Python introuvable. Rien n'a ete installe.
  pause
  exit /b 1
)
if /i "%PAGES%"=="oublier" (
  "%PY%" "%OUTIL%collecter_site.py" --donnees "%DONNEES%" --oublier
  pause
  exit /b 0
)
"%PY%" "%OUTIL%collecter_site.py" --donnees "%DONNEES%" --pages %PAGES%
pause
