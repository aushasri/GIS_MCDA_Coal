"""Trace each mine's boundary from its NCL 2024 land-use plate (run by hand when the plates change).

    python scripts/ncl_boundaries.py       (needs scipy, opencv-python and pyshp as well as requirements.txt)

The plates are pictures, so the boundary is the edge of the coloured land-use area (NCL's red project line):
1. rough extent: every pixel goes to the nearer of solid land-use colour and white paper;
2. exact edge: the edge of the white paper, once thin lines and labels drawn on it are removed, close to that extent.
White areas of 5 ha or more inside a mine, which NCL did not classify, stay out of it.
Nigahi Expansion has no plate of its own: its outline is the unmined "Forest" and "Non-Forest" area drawn beside
Nigahi on the Nigahi plate, less the land inside a traced mine. The plate does not name that area.
Source of the plates: Central Mine Planning & Design Institute (2025), land reclamation report for 2024.
Output: data/NCL_Boundaries_2024_UTM44N.shp, and each area next to the total printed on the plate.
Run scripts/land_use_2024.py afterwards.
"""
import os
import cv2
import numpy as np
import shapefile
from scipy import ndimage as nd
from gisio import read_tif, ring_area, path
from input_files import MINES_SHP, MINE_WATER_FIELD, PLATES
from labels_land_use import KEY

RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for _, h, _ in KEY.values()])
PRINTED = {"Jhingurda": 1200, "Kakri": 828, "Bina": 1798, "Krishnashila": 852, "Khadia": 1640, "Dudhichua": 2391,
           "Jayant": 3177, "Nigahi Existing": 3018, "Amlohri": 2175, "Block-B 4.5Mty": 1339}   # hectares

# Mine names, in dashboard order, with mine water availability in Lakh kilo liters per year (Ministry of Coal, 2021)
WATER = {"Jhingurda": 8.99, "Kakri": 5.39, "Bina": 26.49, "Krishnashila": 0.0, "Khadia": 20.23,
         "Dudhichua": 12.62, "Jayant": 41.75, "Nigahi Existing": 27.37, "Nigahi Expansion": 0.0, "Amlohri": 25.87, "Block-B 4.5Mty": 11.31}
# Corners of the "Forest" and "Non-Forest" outlines on the Nigahi plate, in plate pixels (column, row). The south-east side
# runs inside Nigahi on purpose: the Nigahi boundary cuts it.
EXPANSION = [(90, 291), (258, 259), (248, 248), (253, 239), (670, 181), (676, 233), (676, 256), (418, 412), (229, 568), (215, 556), (194, 476), (181, 461)]
PRJ = '''PROJCS["WGS_1984_UTM_Zone_44N",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.017453292519943295]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",81.0],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]],VERTCS["EGM96_height",VDATUM["EGM96_Geoid"],PARAMETER["Vertical_Shift",0.0],PARAMETER["Direction",1.0],UNIT["Meter",1.0]]'''


def disc(k):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))


def main_part(m, px):
    """The largest patch, with any other patch over 2 ha within 60 m of it."""
    lab, n = nd.label(m)
    ha = nd.sum(m, lab, range(1, n + 1)) * px * px / 1e4
    big = lab == np.argmax(ha) + 1
    near = nd.binary_dilation(big, iterations=int(60 / px))
    for t in range(1, n + 1):
        if ha[t - 1] > 2 and near[lab == t].any():
            big |= lab == t
    return big


def trace(a, px):
    a = a[..., :3].astype(int)
    sure = np.zeros(a.shape[:2], bool)
    for p in RGB:
        k = ((a - p) ** 2).sum(-1) < 14 ** 2
        sure |= k & (cv2.blur(k.astype(np.float32), (5, 5)) > .45)
    paper = a.min(-1) > 240
    paper &= cv2.blur(paper.astype(np.float32), (7, 7)) > .4
    m = nd.distance_transform_edt(~sure) < nd.distance_transform_edt(~paper)
    rough = nd.binary_fill_holes(main_part(cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, disc(5)), px))
    white = np.pad((a.min(-1) > 246).astype(np.uint8), 20, constant_values=1)
    m = cv2.morphologyEx(white, cv2.MORPH_CLOSE, disc(9))[20:-20, 20:-20] == 0
    m = nd.binary_erosion(m & (nd.distance_transform_edt(~rough) <= 6), iterations=2)
    m = main_part(cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, disc(11)), px)
    holes, n = nd.label(nd.binary_fill_holes(m) & ~m)
    for t in range(1, n + 1):
        if (holes == t).sum() * px * px / 1e4 < 5:
            m |= holes == t
    return m


def rings(m, g):
    """Outlines of a mask as closed rings in metres: outer rings clockwise, holes counter-clockwise."""
    big = np.kron(np.pad(m, 1).astype(np.uint8), np.ones((4, 4), np.uint8))
    cs, tree = cv2.findContours(big, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c, h in zip(cs, tree[0]):
        c = cv2.approxPolyDP(c, 4, True)[:, 0].astype(float)
        if len(c) < 3:
            continue
        r = np.c_[g[0] + ((c[:, 0] + .5) / 4 - 1) * g[1], g[2] + ((c[:, 1] + .5) / 4 - 1) * g[3]]
        r = np.vstack([r, r[:1]])
        if (ring_area(r) > 0) != (h[3] >= 0):
            r = r[::-1]
        out.append(r)
    return out


def fill(rs, g, shape):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(np.c_[(r[:, 0] - g[0]) / g[1], (r[:, 1] - g[2]) / g[3]]).astype(np.int32) for r in rs], 1)
    return m > 0


if __name__ == "__main__":
    new = {}
    for n, fn in PLATES.items():
        a, g, _ = read_tif(fn)
        new[n] = rings(trace(a, g[1]), g)
        ha = -sum(ring_area(r) for r in new[n]) / 1e4
        print(f"  {n:17s} traced {ha:7.1f} ha, printed {PRINTED[n]} ha ({100 * (ha / PRINTED[n] - 1):+.1f}%)")
    for n in WATER:
        if n in new:
            continue
        a, g, _ = read_tif(PLATES["Nigahi Existing"])
        p = np.array([(g[0] + c * g[1], g[2] + r * g[3]) for c, r in EXPANSION + EXPANSION[:1]])
        g = (p[:, 0].min() - 50, 5.0, p[:, 1].max() + 50, -5.0)
        shape = (int(np.ptp(p[:, 1]) / 5) + 20, int(np.ptp(p[:, 0]) / 5) + 20)
        m = fill([p], g, shape)
        for rs in list(new.values()):
            m &= ~fill(rs, g, shape)
        new[n] = rings(main_part(cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, disc(9)), 5), g)
        print(f"  {n:17s} no plate of its own, {-sum(ring_area(r) for r in new[n]) / 1e4:7.1f} ha beside Nigahi on its plate")
    dst = path(MINES_SHP)
    for e in (".shp", ".shx", ".dbf"):          # start afresh: pyshp would add to an existing file
        if os.path.exists(dst[:-4] + e):
            os.remove(dst[:-4] + e)
    with shapefile.Writer(dst[:-4], shapeType=shapefile.POLYGON) as w:
        w.field("Name", "C", 60)
        w.field("Source", "C", 60)
        w.field(MINE_WATER_FIELD, "N", 13, 2)
        for n in WATER:
            w.poly([r.tolist() for r in new[n]])
            w.record(n, "NCL 2024 land-use plate" if n in PLATES else "NCL 2024 land-use plate of Nigahi", WATER[n])
    open(dst[:-4] + ".prj", "w").write(PRJ)
    print("wrote", dst)
