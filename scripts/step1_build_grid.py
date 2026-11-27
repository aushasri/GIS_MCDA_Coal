"""Step 1: select the 30 m analysis cells inside each mine and sample all 12 rasters.

A cell belongs to a mine when its centre falls inside the polygon (even-odd rule).
Each raster is sampled at the cell centre by nearest neighbour, which handles the
soil raster's 10 m offset, the smaller LULC extent and the ~31 x 33 m yield grid.

Output: build/grid.npz (cell rows/cols/centres + raw values) and build/grid_meta.json
"""
import json
import os
import numpy as np
from matplotlib.path import Path
from gisio import read_dbf, read_shp, read_tif, ring_area, path, BUILD_DIR

FILES = [("ghi", "GHI_Projected_Resample.tif"), ("reservoir", "Distanc_Reservoir.tif"),
         ("rain", "Precip_ProjectPreci_Resample2.tif"), ("slope", "Slope_Resample.tif"),
         ("aspect", "Aspect_Resample.tif"), ("soil", "Soils_ProjectednewS_Resample1.tif"),
         ("texture", "Soil_Texture_Projec_Resample2.tif"), ("substation", "Distanc_Poly4.tif"),
         ("rock", "aquifer_type.tif"), ("lulc", "IndiaSentinel2_Proj_Resam.tif"), ("depth", "avgmbgl.tif"),
         ("yield", "yield.tif")]

_, recs = read_dbf(path("NCL_Mines.dbf"))
shapes = read_shp(path("NCL_Mines.shp"))
names = [r["Name"] for r in recs]

# The slope raster defines the analysis grid (EPSG:32645, 30 m)
slope, (X0, DX, Y0, DY), _ = read_tif("Slope_Resample.tif")

allpts = np.vstack([r for s in shapes for r in s])
c0 = int(np.floor((allpts[:, 0].min() - X0) / DX)) - 1
c1 = int(np.ceil((allpts[:, 0].max() - X0) / DX)) + 1
r0 = int(np.floor((Y0 - allpts[:, 1].max()) / 30)) - 1
r1 = int(np.ceil((Y0 - allpts[:, 1].min()) / 30)) + 1
rr, cc = np.mgrid[r0:r1, c0:c1]
rr, cc = rr.ravel(), cc.ravel()
xc = X0 + (cc + 0.5) * DX
yc = Y0 - (rr + 0.5) * 30
pts = np.c_[xc, yc]

masks = []
for s in shapes:
    m = np.zeros(len(pts), bool)
    for ring in s:
        m ^= Path(ring).contains_points(pts)
    masks.append(m)
union = np.any(masks, axis=0)
R, C, XC, YC = rr[union], cc[union], xc[union], yc[union]
mine_cells = [np.nonzero(m[union])[0] for m in masks]

# Active mining polygons (exclusionary): a cell is excluded when its centre lies in any polygon.
# Polygons are combined with OR, so overlapping or duplicated polygons count once.
ACTIVE_SHP = "ActiveMiningShapeFiles.shp"
active = np.zeros(len(R), bool)
if os.path.isfile(path(ACTIVE_SHP)):
    cpts = np.c_[XC, YC]
    for s in read_shp(path(ACTIVE_SHP)):
        inside = np.zeros(len(R), bool)
        for ring in s:
            inside ^= Path(ring).contains_points(cpts)
        active |= inside
    print(f"active mining: {active.sum()} cells = {active.sum() * 0.09:.2f} ha inside the mine boundaries")
else:
    print("active mining: no", ACTIVE_SHP, "in the data folder; no cells excluded")

raw, info = {}, {}
for key, fn in FILES:
    a, g, nod = read_tif(fn)
    col = np.floor((XC - g[0]) / g[1]).astype(int)
    row = np.floor((g[2] - YC) / (-g[3])).astype(int)
    ok = (row >= 0) & (row < a.shape[0]) & (col >= 0) & (col < a.shape[1])
    v = np.full(len(XC), np.nan)
    v[ok] = a[row[ok], col[ok]]
    if nod is not None:
        v[np.isclose(v, float(nod), rtol=1e-6)] = np.nan
    raw[key] = v
    info[key] = dict(file=fn, shape=list(a.shape), gt=list(g), nodata=nod, dtype=str(a.dtype),
                     missing=int(np.isnan(v).sum()), outside=int((~ok).sum()))

np.savez(f"{BUILD_DIR}/grid.npz", R=R, C=C, XC=XC, YC=YC, active=active, **{"raw_" + k: v for k, v in raw.items()})
json.dump(dict(grid=dict(x0=float(X0), y0=float(Y0), w=int(slope.shape[1]), h=int(slope.shape[0])),
               names=names, mine_cells=[m.tolist() for m in mine_cells], info=info,
               polyHa=[-sum(ring_area(r) for r in s) / 1e4 for s in shapes]),
          open(f"{BUILD_DIR}/grid_meta.json", "w", encoding="utf-8"))
print("cells in union:", len(R))
for n_, m in zip(names, mine_cells):
    print(f"  {n_:17s} {len(m):6d} cells = {len(m) * 0.09:9.2f} ha")
