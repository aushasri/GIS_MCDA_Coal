"""Step 2: write dashboard/data.json — criteria, default scoring rules, raw cell values,
mine membership, and a Web Mercator display grid for the map.

The scoring rules here are the dashboard's reset defaults; users can change them in the
Reclassification tab. Category labels come from the rasters' attribute tables (.vat.dbf)
and the supplied land-cover legend.
"""
import json
import os
from collections import Counter
import numpy as np
from gisio import read_shp, read_dbf, path, pack, BUILD_DIR, ROOT
from input_files import MINES_SHP, MINES_LAND_SHP, MINE_WATER_FIELD, UTM_ZONE
from proj import utm_inv, utm_fwd, merc, merc_inv
from labels import label_points
from labels_land_use import CLASSES as LAND_USE, GROUP, NO_PLATE

LAND = os.environ.get("NCL_LAND_USE") == "1"      # the land-use version, see step 1
IN = "grid_landuse" if LAND else "grid"
if LAND:
    MINES_SHP = MINES_LAND_SHP
# The financial model has a row for each of the 11 mines, Nigahi Expansion ninth. In the land-use version Nigahi
# includes it, so that row stays empty and the two mines after it keep their own rows.
FIN_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10] if LAND else None
N = np.load(f"{BUILD_DIR}/{IN}.npz")
M = json.load(open(f"{BUILD_DIR}/{IN}_meta.json", encoding="utf-8"))
R, C = N["R"], N["C"]
X0, Y0 = M["grid"]["x0"], M["grid"]["y0"]          # analysis grid origin (UTM, from the LULC snap raster)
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
# Order follows the Methods list. Mine water availability has no raster: every cell takes its mine's
# value (Lakh kilo liters per year) from the mine shapefile's attribute table. Where mine polygons
# overlap, a cell takes the lowest of those mines' values.
_, _mrecs = read_dbf(path(MINES_SHP[:-4] + ".dbf"))
assert [r["Name"] for r in _mrecs] == M["names"], "mine order differs between step 1 and the attribute table"
MINE_WATER = [float(r[MINE_WATER_FIELD] or 0) for r in _mrecs]
crit = [
    dict(key="ghi", label="GHI", unit="kWh/m²/day", type="numeric"),
    dict(key="reservoir", label="Distance to reservoir", unit="m", type="numeric"),
    dict(key="rain", label="Annual precipitation", unit="mm", type="numeric"),
    dict(key="minewater", label="Mine water availability", unit="Lakh kL/yr", type="numeric"),
    dict(key="soil", label="Soil type", unit="", type="category", map=SOIL),
    dict(key="pm25", label="PM 2.5 concentration", unit="µg/m³", type="numeric"),
    dict(key="slope", label="Slope", unit="°", type="numeric"),
    dict(key="aspect", label="Aspect", unit="°", type="numeric"),
    dict(key="lulc", label="Land use / land cover", unit="", type="category",
         map={k: (v, LULC_SCORE[k]) for k, v in LULC.items()}),
    dict(key="substation", label="Distance to substation", unit="m", type="numeric"),
    dict(key="wind", label="Wind speed", unit="m/s", type="numeric"),
]

raw = []
for c in crit:
    if c["key"] == "minewater":
        v = np.full(len(R), np.nan, np.float32)
        for cells, w in zip(M["mine_cells"], MINE_WATER):
            v[cells] = np.fmin(v[cells], w)
        info = dict(file=MINES_SHP + " (" + MINE_WATER_FIELD + ")")
    else:
        v = N["raw_" + c["key"]].astype(np.float32)
        info = M["info"][c["key"]]
    raw.append(pack(v))
    fin = v[~np.isnan(v)]
    c.update(file=info["file"], info=info, defaultWeight=10,
             missingCells=int(np.isnan(v).sum()), min=float(fin.min()), max=float(fin.max()))
    if c["type"] == "category":
        cnt = Counter(fin.astype(int).tolist())
        mp = c.pop("map")
        missing = [k for k in cnt if k not in mp]
        assert not missing, (c["key"], missing)
        # only categories present inside the mines are listed
        c["categories"] = [dict(code=k, name=mp[k][0], score=mp[k][1], cells=cnt[k]) for k in sorted(cnt)]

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
if FIN_ROWS:
    assert len(FIN_ROWS) == len(mines)
    for m, r in zip(mines, FIN_ROWS):
        m["row"] = r
# label anchor: deepest point inside each mine (outside overlapping neighbours where possible)
for m, lp in zip(mines, label_points([[np.array(r) for r in m["drings"]] for m in mines])):
    m["dlabel"] = lp

lonc, latc = merc_inv((x0 + x1) / 2, (y0 + y1) / 2)
D = dict(title="NCL mine-boundary Agri-PV suitability", inputArchive="data/",
         count=int(len(R)), cellHa=0.09, epsg=32600 + UTM_ZONE,
         grid=dict(w=int(C.max() - c0 + 1), h=int(R.max() - r0 + 1), r0=r0, c0=c0, X0=X0, Y0=Y0, cell=30),
         rows=pack((R - r0).astype(np.uint16)), cols=pack((C - c0).astype(np.uint16)),
         raw=raw, **({} if LAND else {"active": pack(N["active"].astype(np.uint8))}),  # land use already marks mined land
         criteria=crit, mines=mines,
         disp=dict(w=w, h=h, x0=float(x0), y1=float(y1), p=P, ids=pack(ids)),
         center=[float(lonc), float(latc)])
if LAND:   # NCL 2025 land use takes the place of LULC
    v = N["raw_landuse"].astype(np.float32)
    cnt = Counter(v.astype(int).tolist())
    at = [x["key"] for x in crit].index("lulc")
    raw[at] = pack(v)
    crit[at] = dict(key="landuse", label="Land use", unit="", type="category",
                    excl=True, blank=NO_PLATE,             # excl: 4 = unsuitable; blank: left out
                    file=M["info"]["landuse"]["file"], info=M["info"]["landuse"], defaultWeight=10,
                    missingCells=0, min=float(v.min()), max=float(v.max()),
                    categories=[dict(code=k, name=LAND_USE[k][0], group=GROUP[k], score=LAND_USE[k][1], cells=cnt[k])
                                for k in GROUP])
out = f"{BUILD_DIR}/data_landuse.json" if LAND else f"{ROOT}/dashboard/data.json"
open(out, "w", encoding="utf-8").write(json.dumps(D, separators=(",", ":"), ensure_ascii=False))
print("wrote", out)
