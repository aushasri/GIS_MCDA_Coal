NCL maps and boundaries • Windows 64-bit • Python 3.12

1. Extract the ZIP into a new writable folder. Copy CIL_Land_Reclamation_MT5_2526.pdf into it.
2. Install 64-bit Python 3.12 with the Windows Python launcher if needed.
   Double-click setup_windows.bat. Internet access to the Python package index is needed.
   This creates .venv in the extracted folder. Leave ArcGIS Pro's own environment unchanged.
3. After Setup tests passed, double-click run_2025.bat. Back up existing output folders
   before rerunning. The scripts reuse output names.
4. Open boundaries_2025/NCL_mine_boundaries_2025_UTM44N.shp in ArcGIS Pro.
   Keep all shapefile sidecar files together. Compare boundaries_2025/check images
   against the source maps. These are approximate boundaries traced from printed maps.
   GeoTIFFs are in georeferenced_2025. Both scripts default to EPSG 32644.

VS Code users can select .venv/Scripts/python.exe as the interpreter.
Manual commands from the extracted folder using the environment's Python
    python -m pip install --only-binary=:all: -r requirements.txt
    python -m pip check
    python check_setup.py
    python georeference_ncl_mines.py 2025 CIL_Land_Reclamation_MT5_2526.pdf
    python extract_ncl_boundaries.py CIL_Land_Reclamation_MT5_2526.pdf

Troubleshooting
If py is missing, check your Python launcher installation. If downloads fail,
check access to your organization's approved Python package index. A blocked
index can produce a misleading no matching distribution error. For DLL errors,
check the named package and 64-bit Python installation. Use only one OpenCV
distribution in the environment. The headless package provides cv2.
The setup pins direct dependencies and selected supporting packages. Tests check
imports and sample file operations. They do not verify map accuracy.
The original map parameters and extraction algorithms are unchanged.
