"""Build the NCL mines Agri-PV suitability dashboard.

Usage (from the repository folder):

    python build_dashboard.py                         # finds the data automatically
    python build_dashboard.py path/to/Mines.zip       # a data ZIP
    python build_dashboard.py path/to/data_folder     # an unzipped data folder

The data must contain the mine boundary shapefile and the 12 criterion rasters
(see README.md). Output: docs/index.html, a single self-contained dashboard file
that opens in any web browser.
"""
import glob
import os
import runpy
import subprocess
import shutil
import sys
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "scripts"))
from input_files import MINES_SHP  # noqa: E402  (file names live in scripts/input_files.py)

ROOT = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(ROOT, "scripts")
BUILD = os.path.join(ROOT, "build")
OUT = os.path.join(ROOT, "docs", "index.html")
OUT_PARAMS = os.path.join(ROOT, "docs", "set-parameters", "index.html")
OUT_SIDE = os.path.join(ROOT, "docs", "side-panel", "index.html")
OUT_FIN = os.path.join(ROOT, "docs", "set-parameters-financial", "index.html")
FIN_XLSX = os.path.join(ROOT, "data", "NCL_AgriPV_Financial_Model.xlsx")


def has_mines(folder):
    return os.path.isfile(os.path.join(folder, MINES_SHP))


def zip_has_mines(z):
    try:
        with zipfile.ZipFile(z) as f:
            return any(n.endswith(MINES_SHP) for n in f.namelist())
    except zipfile.BadZipFile:
        return False


def from_zip(z):
    """Extract a data ZIP into build/data and return the folder holding the mine shapefile."""
    dest = os.path.join(BUILD, "data")
    shutil.rmtree(dest, ignore_errors=True)
    with zipfile.ZipFile(z) as f:
        f.extractall(dest)
    for d, _, files in os.walk(dest):
        if MINES_SHP in files:
            return d
    sys.exit(f"No {MINES_SHP} found inside {z}")


def find_data(arg):
    if arg:
        p = os.path.abspath(arg)
        if os.path.isdir(p):
            for d, _, files in os.walk(p):
                if MINES_SHP in files:
                    return d
            sys.exit(f"No {MINES_SHP} found in {p}")
        if p.lower().endswith(".zip") and os.path.isfile(p):
            return from_zip(p)
        sys.exit(f"Not a folder or .zip file: {p}")
    # automatic: a data/ folder first, then the newest ZIP in the repository that holds the data
    if has_mines(os.path.join(ROOT, "data")):
        return os.path.join(ROOT, "data")
    for d, _, files in os.walk(os.path.join(ROOT, "data")):
        if MINES_SHP in files:
            return d
    zips = [z for z in glob.glob(os.path.join(ROOT, "**", "*.zip"), recursive=True)
            if BUILD not in z and zip_has_mines(z)]
    if zips:
        newest = max(zips, key=os.path.getmtime)
        print("Using data ZIP:", os.path.relpath(newest, ROOT))
        return from_zip(newest)
    sys.exit("Could not find the data. Put it in a data/ folder or pass a .zip or folder path.")


def main():
    data_dir = find_data(sys.argv[1] if len(sys.argv) > 1 else None)
    print("Data folder:", data_dir)
    os.environ["NCL_DATA_DIR"] = data_dir
    sys.path.insert(0, SCRIPTS)
    for step in ("step1_build_grid.py", "step2_make_data.py"):
        print(f"\n--- {step} ---")
        runpy.run_path(os.path.join(SCRIPTS, step), run_name="__main__")

    html = open(os.path.join(ROOT, "dashboard", "index.html"), encoding="utf-8").read()
    data = open(os.path.join(ROOT, "dashboard", "data.json"), encoding="utf-8").read().replace("</", "<\\/")
    marker = "<script>\n'use strict';"
    if marker not in html:
        sys.exit("dashboard/index.html is missing its main <script> block")
    out = html.replace(marker, '<script id="data" type="application/json">' + data + "</script>\n" + marker, 1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, "w", encoding="utf-8").write(out)
    print(f"\nDashboard written to {os.path.relpath(OUT, ROOT)} ({len(out) / 1e6:.1f} MB)")

    # Second version: criteria weights and assumptions on their own "Set Parameters" tab.
    flag = "const LAYOUT='standard';"
    if flag not in out:
        sys.exit("dashboard/index.html is missing the LAYOUT flag")
    os.makedirs(os.path.dirname(OUT_PARAMS), exist_ok=True)
    open(OUT_PARAMS, "w", encoding="utf-8").write(out.replace(flag, "const LAYOUT='parameters';", 1))
    print(f"Dashboard (Set Parameters version) written to {os.path.relpath(OUT_PARAMS, ROOT)}")

    # The financial-model versions also carry the compiled financial-model workbook
    # (data/NCL_AgriPV_Financial_Model.xlsx) for the Financial Results tab.
    fin_flag = "const FIN=false;"
    if fin_flag not in out:
        sys.exit("dashboard/index.html is missing the FIN flag")
    fin_js = os.path.join(BUILD, "fin_model_data.js")
    os.makedirs(BUILD, exist_ok=True)
    subprocess.run([sys.executable, os.path.join(SCRIPTS, "compile_fin_model.py"), FIN_XLSX, fin_js], check=True)
    fin_code = (open(fin_js, encoding="utf-8").read() + "\n"
                + open(os.path.join(ROOT, "dashboard", "fin_model_runtime.js"), encoding="utf-8").read())
    fin_script = "<script>\n" + fin_code.replace("</", "<\\/") + "\n</script>\n"
    fin_out = out.replace(marker, fin_script + marker, 1).replace(fin_flag, "const FIN=true;", 1)

    # Fourth version: the Set Parameters version with the financial model.
    os.makedirs(os.path.dirname(OUT_FIN), exist_ok=True)
    open(OUT_FIN, "w", encoding="utf-8").write(
        fin_out.replace(flag, "const LAYOUT='parameters';", 1))
    print(f"Dashboard (Set Parameters + financial model) written to {os.path.relpath(OUT_FIN, ROOT)}")

    # Third version: criteria weights, assumptions and the financial model at the top of the Results tab.
    os.makedirs(os.path.dirname(OUT_SIDE), exist_ok=True)
    open(OUT_SIDE, "w", encoding="utf-8").write(
        fin_out.replace(flag, "const LAYOUT='sidepanel';", 1))
    print(f"Dashboard (side panel version) written to {os.path.relpath(OUT_SIDE, ROOT)}")


if __name__ == "__main__":
    main()
