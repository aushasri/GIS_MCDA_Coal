"""Optional: compare the new build against the previous dashboard HTML.

1. Decodes the arrays embedded in the previous dashboard and checks, cell by cell, that the
   cell set, mine membership and all 12 raw raster values match build/grid.npz.
2. Opens the previous dashboard in headless Chromium (Playwright) at its default settings
   and prints its mine table, for comparison with step3_check_results.py.

Usage: python verification/compare_previous.py path/to/previous-dashboard.html
"""
import sys, os, json
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from gisio import unpack, BUILD_DIR

prev_html = os.path.abspath(sys.argv[1])
s = open(prev_html, encoding="utf-8").read()
tag = '<script id="data" type="application/json">'
a = s.find(tag) + len(tag)
D = json.loads(s[a:s.find("</script>", a)])
N = np.load(f"{BUILD_DIR}/grid.npz")
M = json.load(open(f"{BUILD_DIR}/grid_meta.json", encoding="utf-8"))

# match previous cells to new cells through their slope-grid row/column
orow = unpack(D["rows"], np.uint16).astype(int)
ocol = unpack(D["cols"], np.uint16).astype(int)
offc = round((D["analysisOrigin"][0] - 40354.267312270065) / 30)
offr = round((2690034.922256079 - D["analysisOrigin"][1]) / 30)
lookup = {k: i for i, k in enumerate(N["R"] * 10000 + N["C"])}
perm = np.array([lookup.get(k, -1) for k in (orow + offr) * 10000 + (ocol + offc)])
print("previous cells not found in new grid:", int((perm < 0).sum()), "of", len(perm))

for m, cells in zip(D["mines"], M["mine_cells"]):
    oi = np.cumsum(unpack(m["indices"], np.int32))
    print(f"  {m['name']:17s} same cells: {set(perm[oi]) == set(cells)}")

for j, c in enumerate(D["criteria"]):
    o = unpack(D["raw"][j], np.float32).astype(float)
    n = N["raw_" + c["key"]][perm]
    if c["type"] == "category":   # previous file stores category ids, not source codes
        ids = {cat["id"]: set(cat["sourceCodes"]) for cat in c["categories"]}
        same = np.array([(np.isnan(nv) if ov == 0 else (not np.isnan(nv) and int(nv) in ids.get(int(ov), set())))
                         for ov, nv in zip(o, n)])
    else:
        same = (np.isnan(o) & np.isnan(n)) | np.isclose(np.nan_to_num(o, nan=-9), np.nan_to_num(n, nan=-9), atol=1e-4)
    print(f"  {c['label']:24s} cells that differ: {int((~same).sum())}")

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sys.exit("Playwright not installed; skipping the live-table comparison.")
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith("file:") else r.abort())
    pg.goto("file://" + prev_html)
    pg.wait_for_function("document.querySelectorAll('#comparison-rows tr').length>=11", timeout=60000)
    rows = pg.eval_on_selector_all("#comparison-rows tr", "rs=>rs.map(r=>[...r.cells].map(c=>c.textContent.trim()))")
    print("\nPrevious dashboard (default settings):")
    print("Mine | Total ha | Evaluated ha | Low ha | Low % | Medium ha | Medium % | High ha | High % | Medium MW | High MW")
    for r in rows:
        print(" | ".join(r))
    b.close()
