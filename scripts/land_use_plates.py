"""Turn the georeferenced NCL 2025 land-use plates (data/land_use_plates_2025) into map images.

Each plate is trimmed to its mine boundary (this removes the title, tables and legend printed on the
sheet), re-drawn on the dashboard's Web Mercator map grid at 7x its 30 m pixels, and stored as WebP.
The plates are pictures only: they do not change any score. Run after step 2.
Output: build/land_use_plates.json
"""
import base64
import io
import json
import numpy as np
from PIL import Image, ImageDraw
from gisio import read_shp, read_dbf, read_tif, path, BUILD_DIR
from input_files import MINES_LAND_SHP as MINES_SHP, PLATES_LAND as PLATES
from proj import utm_fwd, merc_inv

F = 7   # image pixels per 30 m map pixel (about 4 m on the ground)
D = json.load(open(f"{BUILD_DIR}/data_landuse.json", encoding="utf-8"))["disp"]
names = [r["Name"] for r in read_dbf(path(MINES_SHP[:-4] + ".dbf"))[1]]
D_mines = json.load(open(f"{BUILD_DIR}/data_landuse.json", encoding="utf-8"))["mines"]
out = []
for mine, fn in PLATES.items():
    k = names.index(mine)
    rings = D_mines[k]["drings"]                      # mine outline in map pixels
    p = np.vstack([np.array(r) for r in rings])
    x0, y0 = np.floor(p.min(0)).astype(int)
    w, h = (np.ceil(p.max(0)).astype(int) - (x0, y0)) * F
    a, g, _ = read_tif(fn)
    jj, ii = np.mgrid[0:h, 0:w]
    E, N = utm_fwd(*merc_inv(D["x0"] + (x0 + (ii + .5) / F) * D["p"], D["y1"] - (y0 + (jj + .5) / F) * D["p"]))
    c, r = np.floor((E - g[0]) / g[1]).astype(int), np.floor((g[2] - N) / -g[3]).astype(int)
    ok = (r >= 0) & (r < a.shape[0]) & (c >= 0) & (c < a.shape[1])
    rgb = np.full((h, w, 3), 255, np.uint8)
    rgb[ok] = a[r[ok], c[ok], :3]
    mask = Image.new("1", (int(w), int(h)))
    for ring in rings:
        ImageDraw.Draw(mask).polygon([((x - x0) * F, (y - y0) * F) for x, y in ring], fill=1)
    alpha = np.where(np.array(mask) & (rgb.min(2) < 246), 255, 0).astype(np.uint8)   # blank paper is left out
    b = io.BytesIO()
    Image.fromarray(np.dstack([rgb, alpha])).save(b, "WEBP", quality=78, method=6)
    out.append(dict(mine=k, x=int(x0), y=int(y0), w=int(w) / F, h=int(h) / F,
                    src="data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()))
    print(f"  {mine:17s} {w} x {h} px, {len(b.getvalue()) / 1e3:.0f} KB, {100 * (alpha > 0).sum() / np.array(mask).sum():.0f}% of the mine drawn")
json.dump(out, open(f"{BUILD_DIR}/land_use_plates.json", "w", encoding="utf-8"))
