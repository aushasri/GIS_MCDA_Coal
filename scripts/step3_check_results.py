"""Step 3 (check): recompute the default scenario in Python, independently of the dashboard JS.

Equal weights, supplied scoring rules, 0.42 MW/ha. Prints per-mine and union areas so they
can be compared with the dashboard's Site suitability table.
"""
import json
import os
import numpy as np
from gisio import BUILD_DIR, DATA_DIR as DATA, read_shp, read_dbf
from input_files import ACTIVE_SHP, MINES_SHP, MINE_WATER_FIELD

N = np.load(f"{BUILD_DIR}/grid.npz")
M = json.load(open(f"{BUILD_DIR}/grid_meta.json", encoding="utf-8"))
r = {k[4:]: N[k] for k in N.files if k.startswith("raw_")}
n = len(r["ghi"])


def num(x, f):
    s = np.zeros(n, int)
    ok = ~np.isnan(x)
    s[ok] = f(x[ok])
    return s


def cat(x, mapping, unknown=0):
    s = np.full(n, unknown)
    for code, v in mapping.items():
        s[x == code] = v
    return s


# Mine water availability (Lakh kL per year): each cell takes its mine's value from the attribute
# table; where mines overlap, the lowest value.
_, _mrecs = read_dbf(os.path.join(DATA, MINES_SHP[:-4] + ".dbf"))
water = np.full(n, np.inf)
for rec, ids in zip(_mrecs, M["mine_cells"]):
    water[ids] = np.minimum(water[ids], float(rec[MINE_WATER_FIELD] or 0))
S = {
    "ghi": num(r["ghi"], lambda x: np.where((x >= 0) & (x <= 7), np.where(x < 3, 1, np.where(x < 4, 2, 3)), 0)),
    "reservoir": num(r["reservoir"], lambda x: np.where(x < 500, 3, np.where(x <= 1000, 2, 1))),
    "rain": num(r["rain"], lambda x: np.where(x < 500, 1, np.where(x <= 1000, 2, 3))),
    "minewater": np.where(water < 15, 1, np.where(water <= 30, 2, 3)),
    "soil": cat(r["soil"], {5: 1, 6: 3, 16: 1, 18: 3, 20: 3, 24: 1, 29: 3}),
    "pm25": num(r["pm25"], lambda x: np.where(x <= 5, 3, np.where(x <= 15, 2, 1))),
    "slope": num(r["slope"], lambda x: np.where(x <= 10, 3, np.where(x <= 15, 2, 1))),
    "aspect": num(r["aspect"], lambda x: np.where((x == -1) | ((x >= 113) & (x <= 248)), 3, 1)),
    "lulc": cat(r["lulc"], {1: 4, 2: 4, 3: 4, 4: 3, 5: 2, 6: 3, 7: 1, 8: 2, 9: 3}),  # Sentinel-2 class order; 4 = unsuitable
    "substation": num(r["substation"], lambda x: np.where(x <= 3000, 3, 1)),
    "wind": num(r["wind"], lambda x: np.where(x < 20, 3, np.where(x <= 40, 2, 1))),
}
A = np.stack(list(S.values()), 1)


def in_ring(x, y, ring):
    """Ray casting, written separately from step 1 (which uses matplotlib)."""
    inside = np.zeros(len(x), bool)
    xs, ys = ring[:, 0], ring[:, 1]
    for k in range(len(ring) - 1):
        x1, y1, x2, y2 = xs[k], ys[k], xs[k + 1], ys[k + 1]
        if y1 == y2:
            continue
        hit = ((y1 > y) != (y2 > y)) & (x < x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        inside ^= hit
    return inside


active = np.zeros(n, bool)
if os.path.isfile(os.path.join(DATA, ACTIVE_SHP)):
    for shp in read_shp(os.path.join(DATA, ACTIVE_SHP)):
        a = np.zeros(n, bool)
        for ring in shp:
            a ^= in_ring(N["XC"], N["YC"], np.asarray(ring))
        active |= a
unsuitable = (S["lulc"] == 4) | active
unclassified = ~unsuitable & (A == 0).any(1)
score = A.sum(1) / A.shape[1]
kind = np.full(n, 3)                      # 0 low, 1 medium, 2 high, 3 unclassified, 4 unsuitable
kind[unsuitable] = 4
v = ~unsuitable & ~unclassified
kind[v] = np.where(score[v] >= 2.5 - 1e-9, 2, np.where(score[v] > 2 + 1e-9, 1, 0))

# Minimum parcel width and area, measured within each mine:
# 1) width: keep suitable (medium/high) cells inside a solid BLOCK x BLOCK square of suitable cells (binary opening);
# 2) area: remaining cells must form a group of at least MIN_CELLS cells joined by their sides.
from scipy import ndimage
# Dashboard default: both restrictions off. Set APPLY_PARCELS=1 to check them switched on.
APPLY = os.environ.get("APPLY_PARCELS") == "1"
BLOCK = 3 if APPLY else 0                   # 3 cells = 90 m
MIN_PARCEL_HA = 5.0 if APPLY else 0.0
MIN_CELLS = int(np.ceil(MIN_PARCEL_HA / 0.09 - 1e-9))
col = np.round((N["XC"] - N["XC"].min()) / 30).astype(int)
row = np.round((N["YC"].max() - N["YC"]) / 30).astype(int)
suit = (kind == 1) | (kind == 2)


def kept_in(ids):
    ids = np.asarray(ids)
    s_ = ids[suit[ids]]
    grid = np.zeros((row.max() + 1, col.max() + 1), bool)
    grid[row[s_], col[s_]] = True
    if BLOCK > 1:
        grid = ndimage.binary_opening(grid, structure=np.ones((BLOCK, BLOCK), bool))
    lab, _ = ndimage.label(grid)            # default structure = sides only
    big = np.bincount(lab.ravel()) >= max(MIN_CELLS, 1)
    big[0] = False
    return set(s_[big[lab[row[s_], col[s_]]]].tolist())


mine_keep = [kept_in(ids) for ids in M["mine_cells"]]
any_keep = set().union(*mine_keep)
print(f"Minimum parcel: width {BLOCK} cells ({BLOCK * 30} m), area {MIN_PARCEL_HA} ha = {MIN_CELLS} cells, within each mine")


def view(ids, keep):
    k = kind[np.array(ids)].copy()
    small = np.array([suit[i] and i not in keep for i in ids])
    k[small] = 4
    return k


print(f"{'Mine':17s} {'Total':>9s} {'Eval':>9s} {'Low':>7s} {'Medium':>9s} {'High':>9s} "
      f"{'Unsuit.':>8s} {'Unclass.':>8s} {'MedMW':>7s} {'HighMW':>7s}")
for name, ids, keep in list(zip(M["names"], M["mine_cells"], mine_keep)) + [("UNION", list(range(n)), any_keep)]:
    c = np.bincount(view(ids, keep), minlength=5) * 0.09
    print(f"{name:17s} {len(ids) * .09:9.2f} {c[:3].sum():9.2f} {c[0]:7.2f} {c[1]:9.2f} {c[2]:9.2f} "
          f"{c[4]:8.2f} {c[3]:8.2f} {c[1] * .42:7.1f} {c[2] * .42:7.1f}")
