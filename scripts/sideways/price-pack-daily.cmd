@echo off
rem The daily Sideways Studio price pack, run by the Windows scheduled task
rem "FlipDeck Sideways Price Pack" (21:30 UTC, backup run 04:30 UTC).
rem Captures the day's TCGplayer prices (tcgcsv) and Cardmarket price guide,
rem then rebuilds out\sideways\riftbound-prices.json. A day already on disk
rem is skipped, so an extra run only rebuilds the pack. Everything it prints
rem goes to out\sideways\prices\capture.log.
setlocal
cd /d "%~dp0..\.."
set "PATH=C:\Program Files\nodejs;%PATH%"
set "LOG=out\sideways\prices\capture.log"
if not exist out\sideways\prices mkdir out\sideways\prices
>>"%LOG%" echo.
>>"%LOG%" echo ===== %DATE% %TIME% start =====
call "C:\Program Files\nodejs\npm.cmd" run sideways:prices >>"%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
>>"%LOG%" echo ===== %DATE% %TIME% exit %RC% =====
exit /b %RC%
