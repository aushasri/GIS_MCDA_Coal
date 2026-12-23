"""Extract the ten 2025 NCL project boundaries from the CMPDI land reclamation maps as shapefiles.

Setup:  See README.txt and run python check_setup.py before processing.
        Keep georeference_ncl_mines.py in the same folder: this script uses its map reader and its fit.
Run:    python extract_ncl_boundaries.py CIL_Land_Reclamation_MT5_2526.pdf
Output: boundaries_2025/NCL_mine_boundaries_2025_UTM44N.shp       (all ten mines)
        boundaries_2025/individual/<Mine>_boundary_2025_UTM44N.shp (one mine each)
        boundaries_2025/check/<Mine>.png                           (outline drawn over the map)

The maps are pictures, so the boundary is taken as the edge of the coloured land-use area:
  1. mark every pixel that is not white paper, and blank the title, tables, legend and north arrow (BOXES);
  2. remove thin roads, rail lines and labels, and shrink by half the width of the printed boundary line,
     so that the outline follows the middle of that line;
  3. apply the hand corrections: CUT removes areas where roads, rail or labels run into the boundary,
     and FILL restores parts hidden by a legend box or broken by a label;
  4. keep the largest area, fill small gaps inside it, and convert the outline to UTM 44N.

HAND CORRECTIONS: the polygons in CUT and FILL were read off enlarged views of the 2025 maps by eye.
They are pixel positions (column, row) in the original pictures and fit no other report or year.
"""
import os
import sys

from check_setup import check
if __name__ == "__main__":
    check(vector=True)

import cv2
import geopandas as gpd
import numpy as np
import pymupdf
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely.validation import make_valid

from georeference_ncl_mines import MAPS, fit, map_image

CRS = "EPSG:32644"   # WGS 84 / UTM zone 44N
SCALE = 4            # work at 4x the picture's resolution

# Total area printed on each map (km2), used only to check the result
REPORT_KM2 = {
    'Amlohri': 21.75, 'Nigahi': 35.83, 'Jayant': 31.77, 'Dudhichua': 23.91, 'Khadia': 16.4, 'Krishnashila':
    8.52, 'Bina': 17.9, 'Kakri': 8.28, 'Jhingurdah': 12.0, 'Block-B': 15.0}

# Printed boundary line width, in pixels
LINE_WIDTH = {
    'Amlohri': 3, 'Nigahi': 3, 'Jayant': 4, 'Dudhichua': 3, 'Khadia': 5, 'Krishnashila': 5, 'Bina': 2,
    'Kakri': 5, 'Jhingurdah': 5, 'Block-B': 2}

# Lines and labels thinner than this many pixels are removed (9 unless listed)
THIN = {'Bina': 5, 'Dudhichua': 13}

# Title, tables, legend and north arrow: (left, top, right, bottom)
BOXES = {
    'Amlohri': [
        (80, 60, 206, 222),
        (496, 80, 846, 178),
        (90, 780, 316, 1236),
        (80, 1234, 545, 1861),
        (836, 1628, 1301, 1861),
    ],
    'Nigahi': [
        (100, 110, 230, 250),
        (655, 100, 962, 175),
        (768, 188, 1300, 915),
        (95, 1520, 550, 1830),
        (665, 1525, 1290, 1830),
    ],
    'Jayant': [
        (454, 76, 780, 142),
        (1038, 74, 1162, 200),
        (795, 842, 1195, 1390),
        (816, 1388, 1195, 1730),
        (610, 1670, 790, 1730),
    ],
    'Dudhichua': [
        (70, 48, 202, 178),
        (733, 72, 1094, 162),
        (1228, 104, 1745, 1212),
        (1010, 1138, 1232, 1198),
    ],
    'Khadia': [
        (72, 74, 186, 174),
        (498, 72, 814, 168),
        (1258, 205, 1696, 1172),
        (1168, 806, 1696, 942),
    ],
    'Krishnashila': [
        (84, 84, 182, 176),
        (434, 84, 914, 174),
        (1222, 255, 1657, 1160),
        (1104, 1100, 1220, 1146),
    ],
    'Bina': [
        (66, 64, 200, 196),
        (528, 60, 774, 154),
        (1163, 50, 1607, 1090),
        (542, 1022, 738, 1084),
    ],
    'Kakri': [
        (680, 66, 924, 156),
        (1266, 190, 1694, 1180),
        (1118, 56, 1224, 166),
    ],
    'Jhingurdah': [
        (1190, 66, 1694, 1178),
        (1176, 480, 1200, 1178),
        (1176, 108, 1200, 455),
        (544, 70, 974, 166),
        (70, 88, 158, 194),
    ],
    'Block-B': [
        (88, 82, 180, 170),
        (950, 70, 1254, 136),
        (1210, 136, 1654, 1145),
        (1518, 90, 1654, 136),
    ],
}

# Hand corrections: areas to remove
CUT = {
    'Amlohri': [
        [(1229, 1025), (1010, 1034), (1014, 1080), (1018, 1140), (997, 1180), (1000, 1238), (1106, 1404), (1104,
         1460), (1087, 1552), (1300, 1560), (1300, 1025)],
        [(931, 177), (1120, 765), (1200, 765), (1200, 177)],
        [(495, 376), (278, 827), (200, 827), (200, 376)],
    ],
    'Nigahi': [
        [(633, 170), (636, 217), (727, 212), (719, 229), (630, 269), (634, 360), (639, 470), (642, 540), (646,
         590), (648, 625), (653, 665), (657, 725), (660, 770), (665, 840), (669, 890), (674, 960), (676, 1002),
         (690, 1004), (740, 1012), (786, 1003), (784, 1060), (781, 1100), (778, 1178), (789, 1178), (788, 1297),
         (1058, 1243), (1058, 1100), (1290, 1100), (1290, 90), (633, 90)],
        [(296, 791), (320, 867), (332, 925), (339, 958), (336, 980), (361, 1074), (381, 1160), (332, 1157),
         (360, 1230), (400, 1335), (461, 1474), (461, 1600), (90, 1600), (90, 860), (250, 860)],
        [(118, 617), (130, 640), (175, 702), (197, 728), (240, 765), (296, 791), (250, 860), (90, 860), (90,
         617)],
        [(461, 1474), (572, 1431), (681, 1453), (1054, 1360), (1054, 1600), (461, 1600)],
    ],
    'Jayant': [
        [(866, 463), (838, 531), (808, 604), (742, 681), (700, 728), (654, 782), (636, 803), (578, 867), (584,
         874), (610, 889), (645, 918), (670, 940), (690, 962), (706, 969), (706, 975), (690, 1028), (672, 1080),
         (650, 1134), (636, 1143), (638, 1156), (650, 1162), (650, 1175), (640, 1188), (632, 1202), (626, 1225),
         (600, 1257), (591, 1280), (592, 1298), (600, 1316), (604, 1330), (603, 1345), (603, 1360), (610, 1367),
         (620, 1368), (638, 1376), (641, 1395), (650, 1407), (663, 1402), (676, 1400), (684, 1412), (688, 1430),
         (700, 1436), (715, 1430), (733, 1417), (750, 1430), (782, 1446), (800, 1432), (805, 1436), (806, 1470),
         (811, 1510), (818, 1532), (828, 1557), (1000, 1557), (1000, 463)],
        [(110, 560), (111, 610), (80, 610), (80, 560)],
    ],
    'Dudhichua': [
        [(945, 692), (930, 708), (922, 722), (919, 737), (900, 753), (890, 765), (878, 772), (858, 788), (840,
         797), (800, 822), (776, 840), (740, 866), (720, 880), (690, 888), (672, 902), (650, 908), (610, 940),
         (606, 960), (1000, 960), (1000, 692)],
        [(586, 1143), (520, 1145), (420, 1141), (376, 1137), (330, 1139), (290, 1144), (252, 1147), (247, 1152),
         (249, 1172), (246, 1186), (230, 1195), (219, 1200), (213, 1190), (213, 1174), (195, 1163), (179, 1157),
         (176, 1145), (130, 1145), (130, 1222), (700, 1222), (700, 1143)],
        [(187, 658), (197, 668), (213, 695), (235, 712), (258, 740), (277, 748), (272, 768), (262, 800), (250,
         840), (240, 880), (232, 905), (229, 924), (207, 929), (198, 945), (191, 962), (201, 980), (199, 1000),
         (195, 1018), (180, 1038), (168, 1048), (160, 1065), (157, 1082), (164, 1100), (174, 1112), (176, 1130),
         (176, 1145), (110, 1145), (110, 680), (150, 665)],
    ],
    'Khadia': [
        [(728, 656), (800, 668), (860, 677), (940, 688), (1040, 698), (1120, 705), (1120, 711), (1040, 704),
         (940, 697), (860, 684), (800, 676), (728, 664)],
        [(60, 560), (60, 620), (200, 618), (440, 612), (442, 560)],
        [(447, 454), (480, 437), (575, 364), (660, 296), (737, 237), (774, 228), (776, 255), (783, 253), (838,
         211), (838, 150), (447, 150)],
        [(728, 712), (735, 705), (756, 722), (760, 724), (772, 732), (785, 734), (806, 727), (828, 736), (856,
         775), (780, 790), (700, 770)],
        [(1216, 640), (1209, 690), (1202, 738), (1190, 738), (1163, 763), (1150, 842), (1240, 842), (1250,
         640)],
    ],
    'Bina': [
        [(758, 242), (814, 263), (850, 272), (862, 284), (884, 296), (905, 300), (905, 150), (758, 150)],
        [(624, 947.5), (912, 950), (912, 1085), (624, 1085)],
        [(1000, 909), (1030, 920), (1042, 926), (1042, 1000), (1000, 1000)],
        [(486, 142), (560, 257), (620, 257), (620, 142)],
    ],
    'Kakri': [
        [(740, 318), (755, 333), (765, 340), (779, 350), (782, 375), (785, 395), (795, 408), (803, 422), (800,
         440), (792, 460), (800, 475), (812, 492), (820, 502), (819, 525), (817, 546), (850, 549), (850, 250),
         (740, 250)],
        [(393, 521), (272.5, 754), (204, 893), (150, 893), (150, 480), (393, 480)],
        [(393, 521), (546, 515), (546, 490), (393, 490)],
        [(318, 1114), (370, 1057), (405, 1012), (440, 1030), (480, 1047), (500, 1056), (600, 1060), (690, 1071),
         (722, 1081), (840, 1086), (882, 1088), (892, 1073), (975, 1033), (977, 1200), (318, 1200)],
        [(975, 1033), (977, 1015), (990, 1012), (1004, 1003), (1011, 1010), (1015, 1028), (1024, 1034), (1050,
         1022), (1090, 1010), (1097, 998), (1132, 978), (1152, 994), (1200, 994), (1200, 1120), (977, 1120)],
        [(1152, 827), (1022, 828), (1026, 795), (1030, 779), (1040, 787), (1050, 777), (1058, 783), (1075, 759),
         (1100, 773), (1115, 748), (1142, 764), (1156, 745), (1200, 745), (1200, 827)],
    ],
    'Jhingurdah': [
        [(748, 291), (1068, 297), (1068, 240), (748, 240)],
        [(1060, 432), (1187, 467), (1187, 400), (1072, 400)],
        [(1188, 468), (1168, 510), (1147, 552), (1200, 552), (1200, 468)],
        [(1172, 645), (1000, 740), (1000, 770), (1172, 770)],
        [(290, 211), (685, 214), (685, 180), (290, 180)],
        [(272, 570), (237, 857), (200, 857), (200, 570)],
        [(237, 857), (954, 1120), (237, 1120)],
        [(99, 378), (272, 570), (99, 570)],
    ],
    'Block-B': [
        [(548, 112), (580, 119), (560, 124), (547, 136), (558, 147), (574, 152), (660, 171), (763, 196), (755,
         235), (738, 278), (750, 284), (808, 292), (805, 335), (790, 352), (757, 382), (783, 435), (800, 430),
         (845, 388), (878, 379), (884, 345), (910, 338), (935, 313), (977, 286), (1050, 240.5), (1050, 60),
         (548, 60)],
        [(292, 718), (303, 700), (312, 690), (322, 686), (333, 692), (339, 705), (338, 745), (328, 762), (320,
         763), (320, 785), (300, 803), (270, 803), (270, 748)],
        [(318, 878), (305, 893), (283, 908), (256, 927), (215, 943), (195, 952), (170, 970), (157, 995), (100,
         995), (100, 878)],
        [(548, 112), (530, 118), (508, 138), (480, 174), (440, 226), (418, 255), (396, 292), (388, 315), (375,
         360), (362, 405), (356, 435), (352, 470), (347, 500), (315, 543), (204, 675), (150, 675), (150, 60),
         (548, 60)],
    ],
}

# Hand corrections: areas to restore
FILL = {
    'Amlohri': [
        [(300, 778), (277, 828), (330, 800), (330, 778)],
    ],
    'Khadia': [
        [(1000, 227), (1068, 229), (1068, 242), (1000, 240)],
        [(70, 622), (76, 645), (82, 651), (102, 649), (110, 658), (106, 668), (112, 682), (122, 684), (136,
         677), (140, 640)],
    ],
    'Jayant': [
        [(795, 1480), (806, 1480), (811, 1510), (818, 1532), (828, 1557), (780, 1566)],
    ],
    'Jhingurdah': [
        [(1170, 470), (1187, 468), (1168, 510), (1160, 510)],
    ],
}


def disc(n):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


def trace(img, mine, frame):
    """Mask of the project area, at SCALE times the picture's resolution."""
    m = (img.min(axis=2) < 243).astype("uint8")
    left, right, top, bottom = map(int, frame)
    m[:top + 6] = 0
    m[bottom - 5:] = 0
    m[:, :left + 6] = 0
    m[:, right - 5:] = 0
    for x0, y0, x1, y1 in BOXES[mine]:
        m[y0:y1, x0:x1] = 0
    for p in FILL.get(mine, []):
        cv2.fillPoly(m, [np.array(p)], 1)

    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, disc(THIN.get(mine, 9)))
    m = cv2.resize(m * 255, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_LINEAR)
    m = (m > 127).astype("uint8")
    m = cv2.erode(m, disc(2 * int(round(LINE_WIDTH[mine] * SCALE / 2)) + 1))
    for p in CUT.get(mine, []):
        cv2.fillPoly(m, [((np.array(p) + .5) * SCALE).round().astype(int)], 0)

    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, disc((2 if mine == "Bina" else 5) * SCALE + 1))
    if mine not in ("Bina", "Khadia"):      # these two have narrow gaps that must stay open
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, disc(5 * SCALE + 1))

    # the project area: the largest patch (Khadia: every patch over 12,000 fine pixels)
    _, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
    keep = [1 + int(st[1:, 4].argmax())]
    if mine == "Khadia":
        keep = [i for i in range(1, len(st)) if st[i, 4] > 3000 * SCALE]
    m = np.isin(lab, keep).astype("uint8")

    # fill gaps inside it, except the large area that Khadia's boundary leaves out
    _, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
    for i in range(1, len(st)):
        if st[i, 0] > 0 and (mine != "Khadia" or st[i, 4] < 400 * SCALE ** 2):
            m[lab == i] = 1
    return m


def to_polygon(mask, transform):
    """Outline of a mask as a polygon in map coordinates."""
    def ring(c):
        return [transform * ((x - .5) / SCALE, (y - .5) / SCALE) for x, y in c[:, 0, :]]

    contours, tree = cv2.findContours(np.pad(mask, 1), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    parts = []
    for i, c in enumerate(contours):
        if tree[0][i][3] >= 0 or len(c) < 4:      # holes are added with their outer ring
            continue
        holes, j = [], tree[0][i][2]
        while j >= 0:
            if len(contours[j]) > 3:
                holes.append(ring(contours[j]))
            j = tree[0][j][0]
        parts.append(Polygon(ring(c), holes).buffer(0))
    pixel = np.sqrt(abs(transform.determinant))
    shape = make_valid(unary_union(parts).buffer(pixel / SCALE / 2).simplify(pixel * .6))
    if shape.geom_type == "GeometryCollection":
        shape = unary_union([g for g in shape.geoms if "Polygon" in g.geom_type])
    return shape, pixel


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    pdf, folder = pymupdf.open(sys.argv[1]), "boundaries_2025"
    for sub in ("individual", "check"):
        os.makedirs(os.path.join(folder, sub), exist_ok=True)
    rows = []
    for mine, spec in MAPS[2025].items():
        img = map_image(pdf, spec[0])
        transform, _ = fit(img, spec, CRS)
        mask = trace(img, mine, spec[1])
        shape, pixel = to_polygon(mask, transform)
        km2, report = shape.area / 1e6, REPORT_KM2[mine]
        diff = 100 * (km2 / report - 1)
        rows.append(dict(Mine=mine, Report_Yr="2025-26", PDF_Page=spec[0], Rpt_km2=report,
                         GIS_km2=round(km2, 3), Diff_pct=round(diff, 2), Pixel_m=round(float(pixel), 1),
                         Source=f"CMPDI Plate 7-{spec[0] - 140}", geometry=shape))
        print(f"{mine:13s} {km2:6.2f} km2   report {report:6.2f} km2   {diff:+.1f}%")

        view = cv2.resize(img, None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR)
        lines, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(view, [c * 2 // SCALE for c in lines], -1, (255, 0, 255), 3)
        cv2.imwrite(os.path.join(folder, "check", f"{mine}.png"), view)

    mines = gpd.GeoDataFrame(rows, crs=CRS)
    mines.to_file(os.path.join(folder, "NCL_mine_boundaries_2025_UTM44N.shp"))
    for i, mine in enumerate(mines.Mine):
        mines.iloc[[i]].to_file(os.path.join(
            folder, "individual", f"{mine.replace('-', '_')}_boundary_2025_UTM44N.shp"))
    print("Saved in", folder)


if __name__ == "__main__":
    main()
