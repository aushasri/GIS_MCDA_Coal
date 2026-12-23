@echo off
cd /d "%~dp0"
py -3.12 -m venv .venv || goto fail
set "PY=.venv\Scripts\python.exe"
"%PY%" -m pip install --only-binary=:all: -r requirements.txt || goto fail
"%PY%" -m pip check || goto fail
"%PY%" check_setup.py || goto fail
echo Ready. Run run_2025.bat with the report in this folder.
pause
exit /b 0
:fail
echo Setup failed. Review the error above and README.txt.
pause
exit /b 1
