@echo off
chcp 65001 >nul
title Lanterne
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable. Installe Node 22 ou plus recent, puis recommence.
  pause
  exit /b 1
)
node lanterne.mjs interface --ouvrir
if errorlevel 1 pause
