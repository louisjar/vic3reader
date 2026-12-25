@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>&1
if errorlevel 1 (
  py -3 -B -X utf8 reader.py %*
) else (
  python -B -X utf8 reader.py %*
)
if errorlevel 1 pause
