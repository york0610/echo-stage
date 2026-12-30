@echo off
cd /d "%~dp0"
title ECHO STAGE
node server.js --open
if errorlevel 1 pause
