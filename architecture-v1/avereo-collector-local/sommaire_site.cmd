@echo off
rem Ecrit le sommaire cliquable du site collecte.
rem Usage : sommaire_site.cmd
setlocal
title AVEREO Collector - sommaire
set "OUTIL=%~dp0"
set "DONNEES=%OUTIL%..\..\..\AVEREO COLLECTOR\GED_LOCALE"
set "PY=%OUTIL%.venv\Scripts\python.exe"
if not exist "%PY%" set "PY=%OUTIL%..\..\..\AVEREO\architecture-v1\avereo-collector-local\.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Environnement Python introuvable. Rien n'a ete installe.
  pause
  exit /b 1
)
"%PY%" "%OUTIL%sommaire_site.py" --donnees "%DONNEES%"
pause
