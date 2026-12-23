"""Georeference the ten NCL mine maps in CMPDI's land reclamation reports.

Setup:  See README.txt and run python check_setup.py before processing.
Run:    python georeference_ncl_mines.py 2025 CIL_Land_Reclamation_MT5_2526.pdf
        python georeference_ncl_mines.py 2024 CIL_Land_Reclamation_MT5_2024-25_6301.pdf
        (optional third argument: EPSG code of the output, default 32644 = WGS 84 / UTM 44N)
Output: georeferenced_<year>/<Mine>_<year>_UTM44N.tif

How it works, for each map:
  1. take the original map picture out of the PDF page;
  2. find the black latitude/longitude ticks on the four sides of the map frame;
  3. join opposite ticks: every crossing is a point with a known longitude AND latitude;
  4. convert those points to UTM metres and fit an affine transformation (ArcGIS: 1st Order Polynomial);
  5. resample to square, north-up pixels and save a GeoTIFF.

The tick labels and rough tick positions in MAPS were read off each map by eye. The script then
finds each tick's exact centre near that position. New maps need new entries.
"""
import os
import sys

from check_setup import check
if __name__ == "__main__":
    check(vector=False)

import cv2
import pymupdf
import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.transform import Affine
from rasterio.warp import Resampling, reproject

LON_DEG, LAT_DEG = 82, 24   # every map lies between 82-83 E and 24-25 N

# mine: (PDF page, map frame in pixels (left, right, top, bottom),
#        minutes of the first (west) longitude, its ticks on the top edge, and on the bottom edge,
#        minutes of the first (north) latitude, its ticks on the left edge, and on the right edge)
# Ticks are 1 minute apart. None = that tick is hidden or missing on the map.
MAPS = {
    2024: {
        'Amlohri': (141, (57.5, 888.5, 59.5, 1284.5),
            34, [181, 398, 615, 832], [195, 412, 629, 846],
            10, [69, 305, 541, 776, 1012, 1248], [60, 295, 531, 767, 1003, None]),
        'Nigahi': (142, (78.5, 1279.5, 82.5, 1865),
            36, [203, 413, 624, 835, 1045, 1256], [222, 433, 644, 855, 1066, 1277],
            11, [288, 525, 761, 998, 1234, 1470, 1706], [274, 510, 747, 983, 1219, 1455, 1692]),
        'Jayant': (143, (110.5, 1282.5, 74.5, 1842),
            38, [132, 406, 681, 955, 1230], [153, 427, 702, 977, 1252],
            12, [89, 389, 688, 988, 1287, 1587], [None, 374, 674, 973, 1273, 1572]),
        'Dudhichua': (144, (71, 1817, 44, 1222),
            40, [192, 471, 751, 1030, 1309, 1588], [207, 486, 766, 1045, 1325, 1604],
            11, [119, 411, 704, 996], [98, 391, 683, 975]),
        'Khadia': (145, (55, 1290, 54.5, 820.5),
            40, [78, 270, 462, 654, 846, 1038, 1230], [88, 280, 472, 664, 856, 1048, 1240],
            9, [157, 349, 540, 730], [144, 335, 526, 717]),
        'Krishnashila': (146, (39, 1232.5, 40.5, 782.5),
            44, [48, 357, 665, 973], [58, 367, 675, 984],
            9, [174, 483], [160, 469]),
        'Bina': (147, (80, 1752, 79.5, 1198.5),
            44, [331, 654, 976, 1298, 1620], [345, 668, 990, 1313, 1635],
            10, [352, 703, 1054], [331, 682, 1033]),
        'Kakri': (148, (64, 1693.5, 52, 1149),
            45, [348, 750, 1151, 1553], [362, 764, 1166, 1568],
            12, [118, 544, 969], [98, 523, 949]),
        'Jhingurdah': (149, (47.5, 1244.5, 41.5, 779),
            42, [269, 555, 842, 1129], [279, 566, 853, 1139],
            13, [133, 413, 694], [119, 400, 681]),
        'Block-B': (150, (64, 1657, 68, 1155),
            33, [208, 489, 771, 1053, 1334, 1616], [220, 502, 783, 1065, 1347, 1629],
            12, [358, 665, 972], [339, 647, 953]),
    },
    2025: {
        'Amlohri': (141, (81.5, 1300.5, 67, 1861),
            34, [263, 581, 900, 1218.5], [283.5, 602, 920.5, 1239],
            10, [81, 427, 772, 1118, 1463, 1809], [None, 413, 758.5, 1104, 1449, 1795]),
        'Nigahi': (142, (79, 1298, 81, 1840),
            36, [205.5, 419, 633, 847, 1061, 1274.5], [226, 440, 654, 868, 1082, 1296],
            11, [285, 518, 751, 985, 1218, 1451, 1684], [270.5, 504, 737, 970, 1203, 1436, 1669.5]),
        'Jayant': (143, (75, 1191.5, 59.5, 1740.5),
            38, [96, 357, 618, 880, 1141], [115, 377, 638, 900, 1161],
            12, [73, 358, 642, 927, 1212, 1497], [None, 344, 629, 914, 1199, 1483]),
        'Dudhichua': (144, (68.5, 1744, 44, 1222),
            40, [184, 452, 720, 988, 1256.5, 1524.5], [199, 467, 735, 1003, 1271, 1539],
            11, [119, 411, 703, 996], [98, 391, 683, 975]),
        'Khadia': (145, (58, 1694, 61, 1171.5),
            40, [89, 343, 597.5, 852, 1106, 1360, 1614], [102, 357, 611, 865, 1120, 1374, 1628.5],
            9, [210, 487.5, 765, 1042], [190, 467, 744.5, 1022]),
        'Krishnashila': (146, (62, 1656, 82, 1164),
            44, [75, 487, 899, 1310.5], [88, 499.5, 912, 1324.5],
            9, [278, 727], [258, 707]),
        'Bina': (147, (47.5, 1605.5, 48.5, 1092.5),
            44, [282, 582, 882.5, 1183, 1483], [295, 595.5, 896, 1196, 1497],
            10, [303, 630.5, 958], [283, 611, 938]),
        'Kakri': (148, (64, 1693, 53, 1182),
            45, [431, 833, 1234, 1636], [445, 847, 1249, 1651],
            12, [183, 621, 1059], [163, 600, 1038]),
        'Jhingurdah': (149, (65, 1690, 63, 1178),
            42, [365.5, 754.5, 1144, 1533], [379, 768, 1158, 1547],
            13, [202, 626, 1050], [181, 606, 1030]),
        'Block-B': (150, (64.5, 1654, 68, 1153),
            33, [207, 488, 769, 1050.5, 1331.5, 1613], [219, 500.5, 782, 1063, 1344, 1625.5],
            12, [357, 663.5, 970], [339, 645.5, 952]),
    },
}


def map_image(pdf, page):
    """The largest picture on a PDF page, at its original resolution (BGR)."""
    images = pdf[page - 1].get_images(full=True)
    xref = max(images, key=lambda i: i[2] * i[3])[0]
    data = pdf.extract_image(xref)["image"]
    return cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)


def tick_centre(darkness, approx, reach=6):
    """Exact centre (sub-pixel) of the darkest mark within `reach` pixels of the rough position."""
    if approx is None:
        return None
    a = int(approx) - reach
    s = darkness[a:a + 2 * reach + 1].astype(float)
    base = np.median(s)
    s = np.clip(s - base - 0.35 * (s.max() - base), 0, None)
    k = int(s.argmax())
    lo, hi = max(0, k - 2), min(k + 3, len(s))
    return a + float((np.arange(lo, hi) * s[lo:hi]).sum() / s[lo:hi].sum())


def fit(img, spec, crs):
    """Affine transformation from image pixels to map coordinates, and the error at each point."""
    _, (L, R, T, B), lon0, top, bottom, lat0, left, right = spec
    dark = 255 - img.max(axis=2).astype(int)   # red Coal Grid ticks stay faint, black ticks stand out
    l, r, t, b = int(L), int(np.ceil(R)), int(T), int(np.ceil(B))
    strips = (np.median(dark[t - 8:t - 3], axis=0), np.median(dark[b + 4:b + 9], axis=0),
              np.median(dark[:, l - 8:l - 3], axis=1), np.median(dark[:, r + 4:r + 9], axis=1))
    top, bottom, left, right = ([tick_centre(s, p) for p in ticks]
                                for s, ticks in zip(strips, (top, bottom, left, right)))
    pixels, lonlat = [], []
    for i, (xt, xb) in enumerate(zip(top, bottom)):
        for j, (yl, yr) in enumerate(zip(left, right)):
            if None in (xt, xb, yl, yr):
                continue
            m, n = (xb - xt) / (B - T), (yr - yl) / (R - L)
            y = (yl + n * (xt - m * T - L)) / (1 - n * m)
            pixels.append((xt + m * (y - T) + .5, y + .5))
            lonlat.append((LON_DEG + (lon0 + i) / 60, LAT_DEG + (lat0 - j) / 60))
    pixels, lonlat = np.array(pixels), np.array(lonlat)
    world = np.column_stack(Transformer.from_crs(4326, crs, always_xy=True).transform(*lonlat.T))
    A = np.column_stack([pixels, np.ones(len(pixels))])
    coef, *_ = np.linalg.lstsq(A, world, rcond=None)
    return Affine(*coef[:, 0], *coef[:, 1]), np.hypot(*(A @ coef - world).T)


def save(img, transform, crs, target):
    """Resample to square, north-up pixels (nearest neighbour keeps the map colours) and save."""
    h, w = img.shape[:2]
    size = min(np.hypot(transform.a, transform.d), np.hypot(transform.b, transform.e))
    cell = float(np.floor(size * 2) / 2)
    c = np.array([transform * p for p in [(0, 0), (w, 0), (0, h), (w, h)]])
    x0, y0 = np.floor(c[:, 0].min() / cell) * cell, np.ceil(c[:, 1].max() / cell) * cell
    W, H = int(np.ceil((c[:, 0].max() - x0) / cell)), int(np.ceil((y0 - c[:, 1].min()) / cell))
    grid = Affine(cell, 0, x0, 0, -cell, y0)
    how = dict(src_transform=transform, src_crs=crs, dst_transform=grid, dst_crs=crs,
               resampling=Resampling.nearest)
    rgb, mask = np.zeros((3, H, W), "uint8"), np.zeros((H, W), "uint8")
    reproject(cv2.cvtColor(img, cv2.COLOR_BGR2RGB).transpose(2, 0, 1), rgb, **how)
    reproject(np.full((h, w), 255, "uint8"), mask, **how)
    with rasterio.Env(GDAL_TIFF_INTERNAL_MASK=True), rasterio.open(
            target, "w", driver="GTiff", width=W, height=H, count=3, dtype="uint8", crs=crs,
            transform=grid, photometric="RGB", compress="lzw") as f:
        f.write(rgb)
        f.write_mask(mask)
    return cell


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ("2024", "2025"):
        sys.exit(__doc__)
    year, pdf = int(sys.argv[1]), pymupdf.open(sys.argv[2])
    epsg = int(sys.argv[3]) if len(sys.argv) > 3 else 32644
    label = f"UTM{epsg - 32600}N" if 32601 <= epsg <= 32660 else f"EPSG{epsg}"
    folder = f"georeferenced_{year}"
    os.makedirs(folder, exist_ok=True)
    for mine, spec in MAPS[year].items():
        img = map_image(pdf, spec[0])
        transform, error = fit(img, spec, f"EPSG:{epsg}")
        cell = save(img, transform, f"EPSG:{epsg}", os.path.join(folder, f"{mine}_{year}_{label}.tif"))
        print(f"{mine:13s} page {spec[0]}  {len(error):2d} points  "
              f"average error (RMSE) {np.sqrt((error ** 2).mean()):.2f} m  worst {error.max():.2f} m  cell {cell} m")


if __name__ == "__main__":
    main()
