"""Read the NCL 2025 land-use plates into a 30 m land-use raster (run by hand when the plates change).

    python scripts/land_use_2025.py        (needs scipy as well as requirements.txt)

The plates are scanned map sheets, so each pixel's colour is matched to the plate key:
1. pixels close to one of the 19 key colours, with enough of the same colour around them, are read directly;
   Solid building blocks drawn in dark red or orange-red count as urban settlement (lines do not);
2. printed lines, labels and blurred edges take the class of the nearest pixel read in step 1;
3. each 30 m cell takes the class that covers most of it. Where plates of neighbouring mines overlap and
   disagree, the more restrictive class is kept.
Run scripts/boundaries_2025.py first: the mines are cut to those boundaries.
Cells the plates leave white are stored as 20.
Output: data/LandUse_2025_UTM44N.tif on the LULC snap grid (0 = outside the mines).
"""
import numpy as np
import tifffile
from matplotlib.path import Path
from scipy import ndimage as nd
from gisio import read_shp, read_dbf, read_tif, path
from input_files import MINES_LAND_SHP as MINES_SHP, PLATES_LAND as PLATES, RASTERS, LAND_USE
from labels_land_use import BUILDINGS, KEY, NO_PLATE, QUARRY_WATER

RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for _, h, _ in KEY.values()])
RANK = np.array([{4: 0, 1: 1, 2: 2, 3: 3}[s] for _, _, s in KEY.values()])   # 0 = most restrictive


def inside(rings, x, y):
    m = np.zeros(x.size, bool)
    p = np.c_[x.ravel(), y.ravel()]
    for r in rings:
        m ^= Path(r).contains_points(p)
    return m.reshape(x.shape)


def read_plate(a, m):
    """Class (0-18) of every plate pixel inside the mine; -2 = outside."""
    a = a[..., :3].astype(int)
    d, c = np.full(a.shape[:2], 1e9), np.full(a.shape[:2], -1, int)
    for i, p in enumerate(RGB):
        e = np.sqrt(((a - p) ** 2).sum(-1))
        near = e < d
        d[near], c[near] = e[near], i
    e = np.sqrt(((a - [int(QUARRY_WATER[i:i + 2], 16) for i in (0, 2, 4)]) ** 2).sum(-1))
    near = e < d
    d[near], c[near] = e[near], 14        # code 15, water-filled quarry
    ok, keep = (d < 10) & m, np.zeros(m.shape, bool)
    for i in range(len(RGB)):
        k = ok & (c == i)
        keep |= k & (nd.uniform_filter(k.astype(float), 5) > .45)
    for h in BUILDINGS:
        p = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)])
        k = np.sqrt(((a - p) ** 2).sum(-1)) < 40
        k &= nd.binary_dilation(nd.uniform_filter(k.astype(float), 7) > .85, iterations=3) & m
        c[k], keep[k] = 15, True        # code 16, urban settlement
    j, i = nd.distance_transform_edt(~keep, return_distances=False, return_indices=True)
    r = c[j, i]
    r[~m] = -2
    return r


lulc, (X0, DX, Y0, DY), _ = read_tif(RASTERS["lulc"])
H, W = lulc.shape
names = [r["Name"] for r in read_dbf(path(MINES_SHP[:-4] + ".dbf"))[1]]
shapes = read_shp(path(MINES_SHP))
yy, xx = np.mgrid[0:H, 0:W]
cx, cy = X0 + (xx + .5) * 30, Y0 - (yy + .5) * 30
out = np.zeros((H, W), np.uint8)
mines = np.zeros((H, W), bool)
both = differ = 0
for name, rings in zip(names, shapes):
    cell = inside(rings, cx, cy)
    mines |= cell
    if name not in PLATES:
        continue
    a, g, _ = read_tif(PLATES[name])
    jj, ii = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    ex, ny = g[0] + (ii + .5) * g[1], g[2] + (jj + .5) * g[3]
    r = read_plate(a, inside(rings, ex, ny))
    use = r >= -1
    gi = (np.floor((Y0 - ny[use]) / 30).astype(int) * W + np.floor((ex[use] - X0) / 30).astype(int))
    n = np.stack([np.bincount(gi[r[use] == k], minlength=H * W) for k in range(-1, len(RGB))]).reshape(-1, H, W)
    cls = np.where(n.sum(0) > 0, n.argmax(0), 0)      # 0 = blank or no pixels, else class 1-19
    new = cell & (cls > 0)
    old = new & (out > 0)
    both += old.sum()
    differ += (old & (out != cls)).sum()
    new &= ~old | (RANK[cls - 1] < RANK[np.maximum(out, 1) - 1])
    out[new] = cls[new]
    print(f"  {name:17s} {(cell & (cls > 0)).sum() * .09:8.1f} ha read from the plate, {(cell & (cls == 0)).sum() * .09:6.1f} ha blank")
blank = mines & (out == 0)
out[blank] = NO_PLATE
print(f"overlapping plates: {both * .09:.1f} ha, different class on {differ * .09:.1f} ha; no plate on {blank.sum() * .09:.1f} ha")

with tifffile.TiffFile(path(RASTERS["lulc"])) as t:   # same georeferencing as the snap raster
    tags = [(x.code, x.dtype, x.count, x.value, True) for x in t.pages[0].tags if x.code in (33550, 33922, 34735, 34736, 34737)]
tifffile.imwrite(path(LAND_USE), out, extratags=tags, metadata=None)
print("wrote", path(LAND_USE))
