@echo off
cd /d "%~dp0"
set "PY=.venv\Scripts\python.exe"
set "PDF=CIL_Land_Reclamation_MT5_2526.pdf"
if not exist "%PDF%" (echo Missing %PDF% & goto fail)
"%PY%" -m pip check || goto fail
"%PY%" check_setup.py || goto fail
"%PY%" georeference_ncl_mines.py 2025 "%PDF%" || goto fail
"%PY%" extract_ncl_boundaries.py "%PDF%" || goto fail
echo Finished. See georeferenced_2025 and boundaries_2025.
pause
exit /b 0
:fail
echo Run stopped. Check the message above and run setup_windows.bat if needed.
pause
exit /b 1
