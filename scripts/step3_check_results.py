"""Step 3 (check): recompute the default scenario in Python, independently of the dashboard JS.

Equal weights, supplied scoring rules, 0.42 MW/ha. Prints per-mine and union areas so they
can be compared with the dashboard's Site suitability table.
"""
import json
import os
import numpy as np
from gisio import BUILD_DIR, DATA_DIR as DATA, read_shp
from input_files import ACTIVE_SHP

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


MINE_WATER = 180.0   # dashboard default (Lakh kL per year), the same for every cell
S = {
    "ghi": num(r["ghi"], lambda x: np.where((x >= 0) & (x <= 7), np.where(x < 3, 1, np.where(x < 4, 2, 3)), 0)),
    "reservoir": num(r["reservoir"], lambda x: np.where(x < 500, 3, np.where(x <= 1000, 2, 1))),
    "rain": num(r["rain"], lambda x: np.where(x < 500, 1, np.where(x <= 1000, 2, 3))),
    "minewater": np.full(n, 1 if MINE_WATER < 700 else 2 if MINE_WATER <= 1400 else 3),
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
kind[v] = np.where(score[v] >= 2.5, 2, np.where(score[v] >= 2, 1, 0))

print(f"{'Mine':17s} {'Total':>9s} {'Eval':>9s} {'Low':>7s} {'Medium':>9s} {'High':>9s} "
      f"{'Unsuit.':>8s} {'Unclass.':>8s} {'MedMW':>7s} {'HighMW':>7s}")
for name, ids in list(zip(M["names"], M["mine_cells"])) + [("UNION", list(range(n)))]:
    c = np.bincount(kind[np.array(ids)], minlength=5) * 0.09
    print(f"{name:17s} {len(ids) * .09:9.2f} {c[:3].sum():9.2f} {c[0]:7.2f} {c[1]:9.2f} {c[2]:9.2f} "
          f"{c[4]:8.2f} {c[3]:8.2f} {c[1] * .42:7.1f} {c[2] * .42:7.1f}")
