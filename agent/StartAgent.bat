@echo off
title UPF WorkHub Agent
rem Optional: set HRC_API_URL before running to point at another server (default http://localhost:3001/api).
rem The employee PIN is entered in the app window, not here.
if "%HRC_API_URL%"=="" set HRC_API_URL=http://localhost:3001/api
cd /d "%~dp0"
start "" "%~dp0UPF_Agent.exe"
