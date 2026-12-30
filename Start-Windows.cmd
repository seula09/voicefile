@echo off
chcp 65001 >nul
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
if exist "VoiceFile\bootstrap.py" cd /d "VoiceFile"
if not exist "bootstrap.py" (
 echo Extract the entire ZIP first. Keep the VoiceFile folder next to Start-Windows.cmd.
 pause
 exit /b 1
)
set "PYTHONUTF8=1"
set "PYTHONPATH="
set "PYTHONHOME="
set "PYLAUNCHER_ALLOW_INSTALL="
set "PYLAUNCHER_ALWAYS_INSTALL="
call :findpython
if defined VF_PY goto run
echo Voice File requires 64-bit Python 3.11, 3.12 or 3.10.
where winget.exe >nul 2>nul
if errorlevel 1 goto help
choice /C YN /N /M "Install Python 3.11 for this Windows user using WinGet? [Y/N] "
if errorlevel 2 exit /b 1
if not errorlevel 1 exit /b 1
winget install --id Python.Python.3.11 --exact --scope user --source winget
call :findpython
if not defined VF_PY goto help

:run
echo [Voice File] Using
"%VF_PY%" -c "import sys; print(sys.executable,sys.version.split()[0])"
"%VF_PY%" -u bootstrap.py %*
set "VF_RC=%ERRORLEVEL%"
if not "%VF_RC%"=="0" pause
exit /b %VF_RC%

:findpython
set "VF_PY="
for %%V in (311 312 310) do (
 if not defined VF_PY if exist "%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe" call :probe "%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe"
 if not defined VF_PY if exist "%ProgramFiles%\Python%%V\python.exe" call :probe "%ProgramFiles%\Python%%V\python.exe"
)
if defined VF_PY exit /b 0
where py.exe >nul 2>nul
if not errorlevel 1 (
 for %%V in (3.11 3.12 3.10) do if not defined VF_PY (
  py -0p 2>nul | findstr /L /C:"%%V" >nul
  if not errorlevel 1 for /f "delims=" %%P in ('py -%%V -I -c "import sys;print(sys.executable)" 2^>nul') do call :probe "%%P"
 )
)
if defined VF_PY exit /b 0
for /f "delims=" %%P in ('where python.exe 2^>nul') do if not defined VF_PY call :probe "%%P"
exit /b 0

:probe
if not exist "%~1" exit /b 1
"%~1" -I -c "import sys,struct,venv;sys.exit(0 if sys.version_info[:2] in [(3,10),(3,11),(3,12)] and struct.calcsize('P')==8 else 1)" >nul 2>nul
if not errorlevel 1 set "VF_PY=%~1"
exit /b 0

:help
echo No compatible Python found. Install 64-bit Python 3.11, reopen PowerShell and retry.
echo Python download: https://www.python.org/downloads/windows/
pause
exit /b 1
