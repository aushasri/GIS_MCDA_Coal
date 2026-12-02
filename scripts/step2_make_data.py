"""Step 2: write dashboard/data.json — criteria, default scoring rules, raw cell values,
mine membership, and a Web Mercator display grid for the map.

The scoring rules here are the dashboard's reset defaults; users can change them in the
Reclassification tab. Category labels come from the rasters' attribute tables (.vat.dbf)
and the supplied land-cover legend.
"""
import json
from collections import Counter
import numpy as np
from gisio import read_shp, path, pack, BUILD_DIR, ROOT
from input_files import MINES_SHP
from proj import utm_inv, utm_fwd, merc, merc_inv
from labels import label_points

N = np.load(f"{BUILD_DIR}/grid.npz")
M = json.load(open(f"{BUILD_DIR}/grid_meta.json", encoding="utf-8"))
R, C = N["R"], N["C"]
X0, Y0 = M["grid"]["x0"], M["grid"]["y0"]          # analysis grid origin (UTM 45N, from the LULC snap raster)
GW, GH = M["grid"]["w"], M["grid"]["h"]            # analysis grid size
r0, c0 = int(R.min()), int(C.min())

# ---- category labels and default scores (0 = unclassified, 4 = unsuitable) ----
# The land cover raster (Esri Sentinel-2 land cover) numbers its classes 1-9 in this order:
# 1 Water, 2 Trees, 3 Flooded vegetation, 4 Crops, 5 Built area, 6 Bare ground, 7 Snow/ice, 8 Clouds,
# 9 Rangeland (0 = no data). Checked cell by cell against the earlier LULCFINAL.tif (Esri codes).
# Scores follow the criteria table: built area = 2; crops, rangeland, bare ground = 3;
# snow/ice = 1, clouds = 2 (not present); water, trees and flooded vegetation = unsuitable (4).
LULC = {1: "Water", 2: "Trees", 3: "Flooded vegetation", 4: "Crops", 5: "Built area", 6: "Bare ground",
        7: "Snow/ice", 8: "Clouds", 9: "Rangeland"}
LULC_SCORE = {1: 4, 2: 4, 3: 4, 4: 3, 5: 2, 6: 3, 7: 1, 8: 2, 9: 3}
SOIL = {5: ("Calcisols", 1), 6: ("Cambisols", 3), 11: ("Fluvisols", 0), 16: ("Leptosols", 1),
        18: ("Luvisols", 3), 20: ("Phaeozems", 3), 24: ("Regosols", 1), 29: ("Vertisols", 3)}
TEX = {3785: ("Sandy loam topsoil (Lixisols, map unit 3785)", 2),
       3791: ("Sandy loam topsoil (Lixisols, map unit 3791)", 2)}
# Codes below follow the attribute tables (.tif.vat.dbf) of the current rasters.
ROCK = {1: ("Sandstone", 3), 2: ("Basement Gneissic Complex", 1), 3: ("Gneiss", 1), 4: ("Intrusive", 1),
        5: ("Schist", 1), 6: ("Shale", 1)}
DEPTH = {1: ("5–20 m below ground", 2), 2: ("5–10 m below ground", 3), 3: ("Blank depth label", 0),
         4: ("“10 - 20” m (separate code)", 1), 5: ("10–20 m below ground", 1)}
# yield.tif classes from its attribute table (yield.tif.vat.dbf, field yield_gw)
YIELD = {1: ("Up to 3%", 1), 2: ("Up to 2%", 1), 3: ("Up to 1.5%", 1), 5: ("No label in attribute table", 0),
         6: ("Up to 8%", 3)}

crit = [
    dict(key="ghi", label="GHI", unit="kWh/m²/day", type="numeric"),
    dict(key="reservoir", label="Distance to reservoir", unit="m", type="numeric"),
    dict(key="rain", label="Annual precipitation", unit="mm", type="numeric"),
    dict(key="slope", label="Slope", unit="°", type="numeric"),
    dict(key="aspect", label="Aspect", unit="°", type="numeric"),
    dict(key="soil", label="Soil class", unit="", type="category", map=SOIL),
    dict(key="texture", label="Soil texture", unit="", type="category", map=TEX),
    dict(key="substation", label="Distance to substation", unit="m", type="numeric"),
    dict(key="rock", label="Aquifer rock type", unit="", type="category", map=ROCK),
    dict(key="lulc", label="Land use / land cover", unit="", type="category",
         map={k: (v, LULC_SCORE[k]) for k, v in LULC.items()}),
    dict(key="depth", label="Aquifer depth band", unit="", type="category", map=DEPTH),
    dict(key="yield", label="Aquifer yield", unit="class", type="category", map=YIELD),
]

raw = []
for c in crit:
    v = N["raw_" + c["key"]].astype(np.float32)
    raw.append(pack(v))
    fin = v[~np.isnan(v)]
    c.update(file=M["info"][c["key"]]["file"], info=M["info"][c["key"]], defaultWeight=10,
             missingCells=int(np.isnan(v).sum()), min=float(fin.min()), max=float(fin.max()))
    if c["type"] == "category":
        cnt = Counter(fin.astype(int).tolist())
        mp = c.pop("map")
        missing = [k for k in cnt if k not in mp]
        assert not missing, (c["key"], missing)
        # only categories present inside the mines are listed
        c["categories"] = [dict(code=k, name=mp[k][0], score=mp[k][1], cells=cnt[k]) for k in sorted(cnt)]
        if c["key"] in ("yield", "depth"):   # list the unlabelled (unclassified) class first
            c["categories"].sort(key=lambda x: (x["score"] != 0, x["code"]))

# ---- Web Mercator display grid (30 m pixels) for the map and basemap tiles ----
shapes = read_shp(path(MINES_SHP))
P, pad = 30.0, 60
mrings, allx, ally = [], [], []
for s in shapes:
    rr = []
    for ring in s:
        X, Y = merc(*utm_inv(ring[:, 0], ring[:, 1]))
        rr.append((X, Y))
        allx += list(X)
        ally += list(Y)
    mrings.append(rr)
x0, x1 = min(allx) - pad * P, max(allx) + pad * P
y0, y1 = min(ally) - pad * P, max(ally) + pad * P
w, h = int(np.ceil((x1 - x0) / P)), int(np.ceil((y1 - y0) / P))

gid = np.full((GH, GW), -1, np.int32)
gid[R, C] = np.arange(len(R))
jj, ii = np.mgrid[0:h, 0:w]
E, No = utm_fwd(*merc_inv(x0 + (ii + .5) * P, y1 - (jj + .5) * P))
gc = np.floor((E - X0) / 30).astype(int)
gr = np.floor((Y0 - No) / 30).astype(int)
ok = (gr >= 0) & (gr < GH) & (gc >= 0) & (gc < GW)
ids = np.full(h * w, -1, np.int32)
ids[ok.ravel()] = gid[gr[ok], gc[ok]]
assert len(np.unique(ids[ids >= 0])) == len(R), "every analysis cell should appear on the map"

mines = []
for name, cells, pha, rr in zip(M["names"], M["mine_cells"], M["polyHa"], mrings):
    idx = np.array(sorted(cells), dtype=np.int32)
    drings = [[[round((X[k] - x0) / P, 2), round((y1 - Y[k]) / P, 2)] for k in range(len(X))] for X, Y in rr]
    mines.append(dict(name=name, cells=len(cells), polygonHa=pha,
                      indices=pack(np.diff(idx, prepend=0).astype(np.int32)),   # delta-encoded
                      drings=drings))
# label anchor: deepest point inside each mine (outside overlapping neighbours where possible)
for m, lp in zip(mines, label_points([[np.array(r) for r in m["drings"]] for m in mines])):
    m["dlabel"] = lp

lonc, latc = merc_inv((x0 + x1) / 2, (y0 + y1) / 2)
D = dict(title="NCL mine-boundary Agri-PV suitability", inputArchive="data/",
         count=int(len(R)), cellHa=0.09, epsg=32645,
         grid=dict(w=int(C.max() - c0 + 1), h=int(R.max() - r0 + 1), r0=r0, c0=c0, X0=X0, Y0=Y0, cell=30),
         rows=pack((R - r0).astype(np.uint16)), cols=pack((C - c0).astype(np.uint16)),
         raw=raw, active=pack(N["active"].astype(np.uint8)), criteria=crit, mines=mines,
         disp=dict(w=w, h=h, x0=float(x0), y1=float(y1), p=P, ids=pack(ids)),
         center=[float(lonc), float(latc)])
out = f"{ROOT}/dashboard/data.json"
open(out, "w", encoding="utf-8").write(json.dumps(D, separators=(",", ":"), ensure_ascii=False))
print("wrote", out)
