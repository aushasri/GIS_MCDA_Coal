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
import re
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
OUT_MINE = os.path.join(ROOT, "docs", "mine-by-mine", "index.html")
OUT_MINE_HTML = os.path.join(ROOT, "docs", "mine-by-mine-html", "index.html")
OUT_MINE_MAP = os.path.join(ROOT, "docs", "mine-by-mine-weights", "index.html")
OUT_MINE_LAND = os.path.join(ROOT, "docs", "mine-by-mine-landuse", "index.html")
FIN_XLSX = os.path.join(ROOT, "data", "NCL_AgriPV_Financial_Model.xlsx")
FIN_XLSX2 = os.path.join(ROOT, "data", "NCL_AgriPV_Financial_Model2.xlsx")  # mine-by-mine version


# The source of the mine boundaries traced from the NCL 2024 land-use plates
CIL_REPORT = ('Central Mine Planning &amp; Design Institute. (2025). <em>Land restoration / reclamation monitoring of 75 opencast '
              'coal mines projects of CIL producing more than 5 mcm (coal+OB) annually based on satellite data for the year 2024</em> '
              '(Job No. 564924124). Coal India Limited. <a href="https://d3u7ubx0okog7j.cloudfront.net/documents/CIL_Land_Reclamation_MT5_2024-25.pdf" '
              'target="_blank" rel="noopener">https://d3u7ubx0okog7j.cloudfront.net/documents/CIL_Land_Reclamation_MT5_2024-25.pdf</a>')
# The 2025 report, the source of the land-use version's plates and boundaries
CIL_REPORT_2025 = ('Central Mine Planning &amp; Design Institute. (2026). <em>Land reclamation monitoring of 75 opencast '
                   'coal mines projects of CIL producing more than 5 mcm (coal+OB) annually based on satellite data for the year 2025</em> '
                   '(Job No. 564924124). Coal India Limited. <a href="https://www.cmpdi.co.in/en/land-restoration-reclamation-monitoring-of-75-opencast-coal-mines-projects-of-cil-producing-more" '
                   'target="_blank" rel="noopener">https://www.cmpdi.co.in/en/land-restoration-reclamation-monitoring-of-75-opencast-coal-mines-projects-of-cil-producing-more</a>')
# Source of the farm labour figures in the mine-by-mine versions, in place of the job-years-per-MW source they no longer use
SHILPA = ('  <li>Shilpa, P. C., Mundinamani, S. M., &amp; Rudrapur, S. (2017). Comparative economic analysis of chickpea cultivation in '
          'mechanized and non-mechanized farms of India. <em>Agriculture Update</em>, 12(3), 770&ndash;776. '
          '<a href="https://researchjournal.co.in/upload/assignments/12_770-776.pdf" target="_blank" rel="noopener">'
          'https://researchjournal.co.in/upload/assignments/12_770-776.pdf</a></li>\n')
# Method text that differs in the version with NCL 2025 land use in place of LULC (LULC stays the snap raster only)
LAND_USE_TEXT = [
    ("land use / land cover, average wind speed", "land use, average wind speed"),
    ("<li><b>Land Use Land Cover (LULC)</b>: Remotely sensed land cover categories, including land areas to exclude (such as water and forestry regions).</li>",
     "<li><b>Land Use</b>: Land use classes read from the NCL 2025 land reclamation monitoring plates. Agriculture scores 3, plantation and scrubs score 2. Forest, water, mining areas, settlements and waste land are unsuitable.</li>"),
    ("This processed LULC layer was used as a snap raster for the remaining data.",
     "This processed LULC layer was used only as a snap raster for the remaining data. Land use was read from the colours of the NCL plates onto the same 30 m cells."),
    ("LULC is used as exclusionary criteria, where any land that has water, flooded vegetation, forest, or active mining is automatically scored as unsuitable and is excluded from the analysis.",
     "Land use is used as exclusionary criteria, where any land that has forest, water, mining areas, settlements or waste land is automatically scored as unsuitable and is excluded from the analysis."),
    ('<tr><td>Land Use / Land Cover</td><td class="src-tools">', '<tr><td>Land Use / Land Cover</td><td class="src-tools"><span class="tool">Georeferencing</span> '),
    ('<span class="tool">Resample</span></td><td class="src-cite">ESRI. (2025).', '<span class="tool">Resample</span></td><td class="src-cite">' + CIL_REPORT_2025 + '<br><br>ESRI. (2025).'),
    ("The mine boundaries were traced from the 2024 land use plates in the land reclamation report (Central Mine Planning &amp; Design Institute, 2025).",
     "The mine boundaries were traced from the 2025 land use plates in the land reclamation report (Central Mine Planning &amp; Design Institute, 2026)."),
]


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


def fin_script_for(xlsx, js_name):
    """Compile a financial-model workbook and return it as a <script> block."""
    os.makedirs(BUILD, exist_ok=True)
    js = os.path.join(BUILD, js_name)
    subprocess.run([sys.executable, os.path.join(SCRIPTS, "compile_fin_model.py"), xlsx, js], check=True)
    return fin_script_from(js)


def fin_script_from(js):
    """A compiled financial model plus its calculation engine, as a <script> block."""
    code = (open(js, encoding="utf-8").read() + "\n"
            + open(os.path.join(ROOT, "dashboard", "fin_model_runtime.js"), encoding="utf-8").read())
    return "<script>\n" + code.replace("</", "<\\/") + "\n</script>\n"


def main():
    data_dir = find_data(sys.argv[1] if len(sys.argv) > 1 else None)
    print("Data folder:", data_dir)
    os.environ["NCL_DATA_DIR"] = data_dir
    sys.path.insert(0, SCRIPTS)
    # twice: with LULC, then with the NCL land use for the land-use version
    for land in ("0", "1"):
        os.environ["NCL_LAND_USE"] = land
        for step in ("step1_build_grid.py", "step2_make_data.py"):
            print(f"\n--- {step}{' (land-use version)' if land == '1' else ''} ---")
            runpy.run_path(os.path.join(SCRIPTS, step), run_name="__main__")

    html = open(os.path.join(ROOT, "dashboard", "index.html"), encoding="utf-8").read()
    # the reference lists cite the land reclamation report, the source of the mine boundaries (before Central Water Commission)
    cwc = "  <li>Central Water Commission."
    html = html.replace(cwc, f"  <li>{CIL_REPORT}</li>\n{cwc}")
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
    fin_script = fin_script_for(FIN_XLSX, "fin_model_data.js")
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

    # Fifth to eighth versions: the mine-by-mine page. Its look and page script live in dashboard/mine-by-mine/;
    # the land study (data, map, scoring) is the same code as the other versions, kept hidden on the page.
    # One copy takes its money figures from data/NCL_AgriPV_Financial_Model2.xlsx, the other from the model
    # that came inside NCL_AgriPV_site_v7.html (html_model_data.js, already compiled).
    # The third uses the HTML model too, with the criteria weights beside the map;
    # the fourth scores NCL 2025 land use, inside the 2025 boundaries, in place of LULC and adds the land-use plates as a second map.
    page = os.path.join(ROOT, "dashboard", "mine-by-mine")
    head = open(os.path.join(page, "head.html"), encoding="utf-8").read()
    story = open(os.path.join(page, "page.js"), encoding="utf-8").read()
    html_model = fin_script_from(os.path.join(page, "html_model_data.js"))
    w_flag = "const MAP_WEIGHTS=false;"
    if w_flag not in story:
        sys.exit("dashboard/mine-by-mine/page.js is missing the MAP_WEIGHTS flag")
    story_w = story.replace(w_flag, "const MAP_WEIGHTS=true;", 1)
    print("\n--- land_use_plates.py ---")
    runpy.run_path(os.path.join(SCRIPTS, "land_use_plates.py"), run_name="__main__")
    plates = ('<script id="plates" type="application/json">'
              + open(os.path.join(BUILD, "land_use_plates.json"), encoding="utf-8").read() + "</script>\n")
    # Nigahi and its expansion are one mine in 2025: the model's "all mines" choice counts 10 for the per-mine staff
    count = '"All 11 mines"),()=>11,()=>1)'
    if html_model.count(count) != 1:
        sys.exit("The number of mines (Labour!B41) was not found in the HTML model")
    html_model_land = html_model.replace(count, count.replace("()=>11", "()=>10"))
    for old, new in (("121 across the 11 mines", "110 across the 10 mines"), ("44 across the 11 mines", "40 across the 10 mines")):
        if html_model_land.count(old) != 1:
            sys.exit(f"Staffing note not found once in the HTML model: {old}")
        html_model_land = html_model_land.replace(old, new)
    data_land = open(os.path.join(BUILD, "data_landuse.json"), encoding="utf-8").read().replace("</", "<\\/")
    out_land = html.replace(marker, '<script id="data" type="application/json">' + data_land + "</script>\n" + marker, 1)
    out_land = out_land.replace(CIL_REPORT, CIL_REPORT_2025)
    for old, new in LAND_USE_TEXT:
        if out_land.count(old) != 1:
            sys.exit(f"Text to change for the land-use version not found once: {old}")
        out_land = out_land.replace(old, new)
    # The mine-by-mine versions start with the land shared equally among the eight crops on the page
    start = "FM_START={"
    shares = "".join(f"'Dashboard!D{r}':0.125," for r in range(53, 61))
    # Published jobs figures (Agri-PV_Employment_Shilpa_2017.docx): solar job-years per MW, working days in a year,
    # then person-days per acre for each farm task, in the order of JOB_F in page.js
    jobs = dict(zip((1, 2, 3, 4, 5), (0.18, 0.11, 0.45, 0.26, 260)))
    jobs.update(zip(range(11, 21), (2.07, 1.33, 1.96, 6.89, 10.11, 0.63, 0.96, 1.47, 6.23, 3.88)))
    shares += "".join(f"'Jobs!B{i}':{v}," for i, v in jobs.items())
    for base, target, model, script, name in (
            (out, OUT_MINE, fin_script_for(FIN_XLSX2, "fin_model2_data.js"), story, "Excel model"),
            (out, OUT_MINE_HTML, html_model, story, "HTML model"),
            (out, OUT_MINE_MAP, html_model, story_w, "HTML model, weights beside the map"),
            (out_land, OUT_MINE_LAND, plates + html_model_land, story_w, "weights version with NCL 2025 land use")):
        engine = base.replace(marker, model + marker, 1).replace(fin_flag, "const FIN=true;", 1)
        if engine.count(start) != 1:
            sys.exit("dashboard/index.html is missing FM_START")
        engine = engine.replace(start, start + shares)
        engine, n = re.subn(r"  <li>Scherfler, M\..*?</li>\n", lambda m: SHILPA, engine)
        if not n:
            sys.exit("The Scherfler et al. reference was not found")
        engine = engine[engine.index("<body>") + len("<body>"):engine.rindex("</body>")]
        os.makedirs(os.path.dirname(target), exist_ok=True)
        open(target, "w", encoding="utf-8").write(
            head + '<body>\n<div id="story"></div>' + engine + "<script>\n" + script + "</script>\n</body>\n</html>\n")
        print(f"Dashboard (mine-by-mine, {name}) written to {os.path.relpath(target, ROOT)}")


if __name__ == "__main__":
    main()
