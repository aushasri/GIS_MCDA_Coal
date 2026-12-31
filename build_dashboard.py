"""Build the NCL mines Agri-PV suitability dashboard.

Usage (from the repository folder):

    python build_dashboard.py                         # finds the data automatically
    python build_dashboard.py path/to/Mines.zip       # a data ZIP
    python build_dashboard.py path/to/data_folder     # an unzipped data folder

The data must contain the mine boundary shapefile and the 12 criterion rasters
(see README.md). Output: docs/mine-by-mine-landuse/index.html, a single self-contained dashboard
file that opens in any web browser. Add --archive to also rebuild the earlier
versions in docs/archive/.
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
# The earlier versions are archived in docs/archive/ and stay as they are; "--archive" rebuilds them too.
ARCHIVE = os.path.join(ROOT, "docs", "archive")
OUT = os.path.join(ARCHIVE, "first-dashboard", "index.html")
OUT_PARAMS = os.path.join(ARCHIVE, "set-parameters", "index.html")
OUT_SIDE = os.path.join(ARCHIVE, "side-panel", "index.html")
OUT_FIN = os.path.join(ARCHIVE, "set-parameters-financial", "index.html")
OUT_MINE = os.path.join(ARCHIVE, "mine-by-mine", "index.html")
OUT_MINE_HTML = os.path.join(ARCHIVE, "mine-by-mine-html", "index.html")
OUT_MINE_MAP = os.path.join(ARCHIVE, "mine-by-mine-weights", "index.html")
OUT_MINE_LAND = os.path.join(ROOT, "docs", "mine-by-mine-landuse", "index.html")
FIN_XLSX = os.path.join(ROOT, "data", "NCL_AgriPV_Financial_Model.xlsx")
FIN_XLSX2 = os.path.join(ROOT, "data", "NCL_AgriPV_Financial_Model5.xlsx")  # mine-by-mine version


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
# Source of the farm labour figure in the mine-by-mine versions, in place of the job-years-per-MW source they no longer use
REDDY = ('  <li>Reddy, A. A., Rani, Ch. R., &amp; Reddy, G. P. (2014). Labour scarcity and farm mechanisation: A cross state comparison. '
         '<em>Indian Journal of Agricultural Economics</em>, 69(3), 347&ndash;358. '
         '<a href="https://ageconsearch.umn.edu/record/229840/files/13-A%20Amarender-01-n.pdf" target="_blank" rel="noopener">'
         'https://ageconsearch.umn.edu/record/229840/files/13-A%20Amarender-01-n.pdf</a></li>\n')
NTPC = ('  <li>NTPC. (2021). <em>Technical specification for operation &amp; maintenance for 25 MW (AC) floating solar PV power plant at NTPC, Simhadri</em>. '
        '<a href="https://solarquarter.com/wp-content/uploads/2021/08/NIT_NTPC_SIMHADRI_25MW_OM-2021-08-07-11_37_29-29-42.pdf" target="_blank" rel="noopener">'
        'https://solarquarter.com/wp-content/uploads/2021/08/NIT_NTPC_SIMHADRI_25MW_OM-2021-08-07-11_37_29-29-42.pdf</a></li>\n')
def land_method(page, blocks):
    """Put the land-use version's own method text (dashboard/mine-by-mine-landuse/method.html) into the page."""
    text = {n.strip(): t.strip("\n") for n, t in re.findall(r"<!-- block: (.*?) -->\n(.*?)(?=<!-- block:|\Z)", blocks, re.S)}

    def between(start, stop, new):
        nonlocal page
        if page.count(start) != 1:
            sys.exit(f"Method text of the land-use version: start not found once: {start}")
        a = page.index(start)
        page = page[:a] + new + page[page.index(stop, a):]

    # the source table: the page's own rows, numbered and in the write-up's order
    table = re.search(r'  <div class="scroll"><table class="left src-tbl">.*?</table></div>', page, re.S).group()
    rows = re.findall(r"   <tr><td>.*?</tr>\n", table, re.S)
    order = ["GHI", "Slope", "Aspect", "Distance to Substation", "Soil Type", "Annual PM 2.5", "Land Use / Land Cover",
             "Distance to Reservoir", "Mine Water Availability", "Average Annual Precipitation", "Wind Speed"]
    out = []
    for k, name in enumerate(order):
        row, = [r for r in rows if r.startswith("   <tr><td>" + name)]
        row = row.replace("<td>" + name, "<td>" + ("(Optional) " if name == "Wind Speed" else f"{k + 1}. ") + name, 1)
        if name == "Land Use / Land Cover":
            row = ('   <tr><td>7. Land Use / Land Cover</td><td class="src-tools"><span class="tool">Georeferencing code</span></td>'
                   f'<td class="src-cite">{CIL_REPORT_2025}</td></tr>\n')
        if name == "Mine Water Availability":
            row = row.replace('<span class="tool">NA</span>', '<span class="tool">Calculate Field in Attribute table</span>')
        out.append(row)
    if len(rows) != len(order):
        sys.exit("The source table does not have the expected rows")
    table = table[:table.index(rows[0])] + "".join(out) + table[table.index(rows[-1]) + len(rows[-1]):]
    between('<div id="introduction-body">', '\n </div>\n <details class="page-refs">', '<div id="introduction-body">\n' + text["introduction"])
    between("  <p>Multi-criteria decision analysis (MCDA) is a method", "  <h3>Step 3: Reclassify Criteria</h3>",
            text["steps 1 to 3"].replace("  <!-- source table -->", table) + "\n")
    page = page.replace("<h3>Step 3: Reclassify Criteria</h3>", "<h3>Step 4: Reclassify Criteria</h3>")
    between("  <h3>Step 4: Criteria Weights</h3>", ' <details class="page-refs">', text["steps 5 and 6"] + "\n")
    # no separate active-mining layer: the land use classes already mark mined land
    page = re.sub(r'<template id="active-card">.*?</template>', '<template id="active-card"></template>', page, flags=re.S)
    # criterion scores in colours that people with colour blindness can tell apart (yellow, pink, purple in place of red, yellow, green)
    old = "low:[181,80,44],medium:[212,160,23],high:[35,125,88],unc:[190,198,208],exc:[111,123,117]"
    if page.count(old) != 1:
        sys.exit("The criterion score colours were not found")
    page = page.replace(old, "low:[245,216,128],medium:[205,143,208],high:[118,83,179],unc:[255,255,255],exc:[204,210,206]")
    # north arrow: at the bottom left, where no button or label covers it (the map is drawn with north up)
    old = " g.textAlign='left';g.font='700 12px system-ui,sans-serif';g.fillText('N ↑',W-40,22);}"
    if page.count(old) != 1:
        sys.exit("The north arrow was not found")
    page = page.replace(old, """ northArrow(g,H);}
function northArrow(g,H){const x=30,y=H-54;g.fillStyle='rgba(255,255,255,.9)';g.beginPath();g.roundRect(x-17,y-5,34,49,9);g.fill();
 g.fillStyle='#193c34';g.font='700 13px system-ui,sans-serif';g.textAlign='center';g.textBaseline='alphabetic';g.fillText('N',x,y+9);
 g.lineWidth=1.3;g.lineJoin='round';g.strokeStyle='#193c34';const half=d=>{g.beginPath();g.moveTo(x,y+13);g.lineTo(x+9*d,y+39);g.lineTo(x,y+33);g.closePath()};
 half(-1);g.fill();g.stroke();half(1);g.fillStyle='#fff';g.fill();g.stroke();g.textAlign='left'}""")
    # names of the score maps and their legend
    for old, new in (("${esc(c.label)} · criterion score", "${esc(c.label.replace(/\\b(?!to\\b)[a-z]/g,x=>x.toUpperCase()))} Suitability Score"),
                     ("'Score 1'", "'Low (1)'"), ("'Score 2'", "'Medium (2)'"), ("'Score 3'", "'High (3)'")):
        if page.count(old) != 1:
            sys.exit(f"Not found once: {old}")
        page = page.replace(old, new)
    return page.replace("land cover / active mining", "land cover")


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


def write_page(path, text, name):
    """Write one dashboard; an archived one only when the build is run with --archive."""
    if path.startswith(ARCHIVE + os.sep) and "--archive" not in sys.argv:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8").write(text)
    print(f"Dashboard ({name}) written to {os.path.relpath(path, ROOT)}")


def main():
    args = [a for a in sys.argv[1:] if a != "--archive"]
    data_dir = find_data(args[0] if args else None)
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
    write_page(OUT, out, "first version")

    # Second version: criteria weights and assumptions on their own "Set Parameters" tab.
    flag = "const LAYOUT='standard';"
    if flag not in out:
        sys.exit("dashboard/index.html is missing the LAYOUT flag")
    write_page(OUT_PARAMS, out.replace(flag, "const LAYOUT='parameters';", 1), "Set Parameters version")

    # The financial-model versions also carry the compiled financial-model workbook
    # (data/NCL_AgriPV_Financial_Model.xlsx) for the Financial Results tab.
    fin_flag = "const FIN=false;"
    if fin_flag not in out:
        sys.exit("dashboard/index.html is missing the FIN flag")
    fin_script = fin_script_for(FIN_XLSX, "fin_model_data.js")
    fin_out = out.replace(marker, fin_script + marker, 1).replace(fin_flag, "const FIN=true;", 1)

    # Fourth version: the Set Parameters version with the financial model.
    write_page(OUT_FIN, fin_out.replace(flag, "const LAYOUT='parameters';", 1), "Set Parameters + financial model")

    # Third version: criteria weights, assumptions and the financial model at the top of the Results tab.
    write_page(OUT_SIDE, fin_out.replace(flag, "const LAYOUT='sidepanel';", 1), "side panel version")

    # Fifth to eighth versions: the mine-by-mine page. Its look and page script live in dashboard/mine-by-mine/;
    # the land study (data, map, scoring) is the same code as the other versions, kept hidden on the page.
    # One copy takes its money figures from data/NCL_AgriPV_Financial_Model5.xlsx, the other from the model
    # that came inside NCL_AgriPV_site_v7.html (html_model_data.js, already compiled).
    # The third uses the HTML model too, with the criteria weights beside the map;
    # the fourth scores NCL 2025 land use, inside the 2025 boundaries, in place of LULC and adds the land-use plates as a second map.
    # The fourth has its own look, page script and model (Financial_Model7, already compiled) in dashboard/mine-by-mine-landuse/.
    page = os.path.join(ROOT, "dashboard", "mine-by-mine")
    head = open(os.path.join(page, "head.html"), encoding="utf-8").read()
    story = open(os.path.join(page, "page.js"), encoding="utf-8").read()
    html_model = fin_script_from(os.path.join(page, "html_model_data.js"))
    land = os.path.join(ROOT, "dashboard", "mine-by-mine-landuse")
    head_land = open(os.path.join(land, "head.html"), encoding="utf-8").read()
    story_land = open(os.path.join(land, "page.js"), encoding="utf-8").read()
    land_model = fin_script_from(os.path.join(land, "model_data.js"))
    w_flag = "const MAP_WEIGHTS=false;"
    if w_flag not in story:
        sys.exit("dashboard/mine-by-mine/page.js is missing the MAP_WEIGHTS flag")
    story_w = story.replace(w_flag, "const MAP_WEIGHTS=true;", 1)
    print("\n--- land_use_plates.py ---")
    runpy.run_path(os.path.join(SCRIPTS, "land_use_plates.py"), run_name="__main__")
    plates = ('<script id="plates" type="application/json">'
              + open(os.path.join(BUILD, "land_use_plates.json"), encoding="utf-8").read() + "</script>\n")
    data_land = open(os.path.join(BUILD, "data_landuse.json"), encoding="utf-8").read().replace("</", "<\\/")
    out_land = html.replace(marker, '<script id="data" type="application/json">' + data_land + "</script>\n" + marker, 1)
    out_land = out_land.replace(CIL_REPORT, CIL_REPORT_2025)
    out_land = land_method(out_land, open(os.path.join(land, "method.html"), encoding="utf-8").read())
    # The mine-by-mine versions start with the land shared equally among the eight crops on the page
    start = "FM_START={"
    shares = "".join(f"'Dashboard!D{r}':0.125," for r in range(53, 61))
    for base, target, model, script, name in (
            (out, OUT_MINE, fin_script_for(FIN_XLSX2, "fin_model2_data.js"), story, "Excel model"),
            (out, OUT_MINE_HTML, html_model, story, "HTML model"),
            (out, OUT_MINE_MAP, html_model, story_w, "HTML model, weights beside the map"),
            (out_land, OUT_MINE_LAND, plates + land_model, story_land, "weights version with NCL 2025 land use")):
        engine = base.replace(marker, model + marker, 1).replace(fin_flag, "const FIN=true;", 1)
        if engine.count(start) != 1:
            sys.exit("dashboard/index.html is missing FM_START")
        if target.startswith(ARCHIVE + os.sep) and "--archive" not in sys.argv:
            continue
        engine = engine.replace(start, start + shares)
        engine, n = re.subn(r"  <li>Scherfler, M\..*?</li>\n", "", engine)
        engine, n2 = re.subn(r"  <li>Reher, T\.", lambda m: REDDY + m.group(), engine)
        engine, n3 = re.subn(r"  <li>OpenStreetMap contributors", lambda m: ("" if target == OUT_MINE_LAND else NTPC) + m.group(), engine)
        if not n or n2 != n or n3 != n:
            sys.exit("The Scherfler et al., Reher et al. or OpenStreetMap reference was not found")
        engine = engine[engine.index("<body>") + len("<body>"):engine.rindex("</body>")]
        os.makedirs(os.path.dirname(target), exist_ok=True)
        open(target, "w", encoding="utf-8").write(
            (head_land if target == OUT_MINE_LAND else head) + '<body>\n<div id="story"></div>' + engine + "<script>\n" + script + "</script>\n</body>\n</html>\n")
        print(f"Dashboard (mine-by-mine, {name}) written to {os.path.relpath(target, ROOT)}")


if __name__ == "__main__":
    main()
