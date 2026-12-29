@echo off
rem Copie en ligne des contenus d'un site collecte (et d'eux seuls).
rem Usage : envoyer_site.cmd               prepare l'archive, sans rien envoyer
rem         envoyer_site.cmd alias-ssh     prepare l'archive, demande confirmation, puis envoie
setlocal
title AVEREO Collector - copie en ligne
set "OUTIL=%~dp0"
set "DONNEES=%OUTIL%..\..\..\AVEREO COLLECTOR\GED_LOCALE"
set "PY=%OUTIL%.venv\Scripts\python.exe"
if not exist "%PY%" set "PY=%OUTIL%..\..\..\AVEREO\architecture-v1\avereo-collector-local\.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Environnement Python introuvable. Rien n'a ete installe.
  pause
  exit /b 1
)
set "CIBLE="
if not "%~1"=="" set "CIBLE=--serveur %~1"
"%PY%" "%OUTIL%envoyer_site.py" --donnees "%DONNEES%" %CIBLE%
pause
