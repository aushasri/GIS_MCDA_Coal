"""Trace the mine boundaries from the NCL 2024 land-use plates in ArcGIS Pro.

Needs the Spatial Analyst extension. Change PLATES, then paste everything into a new notebook
(Insert > New Notebook) and run it.
Result: NCL_Boundaries_ArcGIS in the project geodatabase, one polygon per mine.
"""
import arcpy
import os
from arcpy.sa import Con, Expand, Raster, SetNull, Shrink

PLATES = r"C:\path\to\GIS_MCDA_Coal\data\land_use_plates_2024"   # change this to your folder

MINES = {"Jhingurdah": "Jhingurda", "Kakri": "Kakri", "Bina": "Bina", "Krishnashila": "Krishnashila",
         "Khadia": "Khadia", "Dudhichua": "Dudhichua", "Jayant": "Jayant", "Nigahi": "Nigahi Existing",
         "Amlohri": "Amlohri", "Block-B": "Block-B 4.5Mty"}
PRINTED = {"Jhingurda": 1200, "Kakri": 828, "Bina": 1798, "Krishnashila": 852, "Khadia": 1640, "Dudhichua": 2391,
           "Jayant": 3177, "Nigahi Existing": 3018, "Amlohri": 2175, "Block-B 4.5Mty": 1339}   # hectares

arcpy.CheckOutExtension("Spatial")
arcpy.env.overwriteOutput = True
gdb = arcpy.env.workspace = arcpy.mp.ArcGISProject("CURRENT").defaultGeodatabase
arcpy.env.addOutputsToMap = False
out = os.path.join(gdb, "NCL_Boundaries_ArcGIS")
sr = arcpy.SpatialReference(32644)                         # WGS 1984 UTM Zone 44N
arcpy.management.CreateFeatureclass(gdb, "NCL_Boundaries_ArcGIS", "POLYGON", spatial_reference=sr)
arcpy.management.AddField(out, "Name", "TEXT", field_length=60)

for plate, mine in MINES.items():
    tif = os.path.join(PLATES, plate + "_2024_UTM44N.tif")
    r, g, b = (Raster(os.path.join(tif, "Band_" + str(i))) for i in (1, 2, 3))
    colour = Con((r > 240) & (g > 240) & (b > 240), 0, 1)   # 0 = white paper, 1 = anything printed
    solid = Expand(Shrink(colour, 7, [1]), 5, [1])          # thin lines, labels and tables disappear
    poly = os.path.join(gdb, "tmp_poly")
    arcpy.conversion.RasterToPolygon(SetNull(solid == 0, solid), poly, "NO_SIMPLIFY", "Value")
    shape = max((row[0] for row in arcpy.da.SearchCursor(poly, ["SHAPE@"])), key=lambda s: s.area)   # the mine
    # keep the outline and any hole of 5 ha or more; smaller holes are labels printed inside the mine
    rings = [arcpy.Array()]
    for p in shape.getPart(0):
        if p:
            rings[-1].add(p)
        else:
            rings.append(arcpy.Array())
    shape = arcpy.Polygon(rings[0], sr)
    for hole in (arcpy.Polygon(r, sr) for r in rings[1:]):
        if hole.area >= 50000:
            shape = shape.difference(hole)
    shape = shape.generalize(10)                            # smooths the stair-step edge, within 10 m
    with arcpy.da.InsertCursor(out, ["SHAPE@", "Name"]) as cur:
        cur.insertRow([shape, mine])
    ha = shape.area / 10000
    print(f"{mine}: {ha:.0f} ha, printed on the plate {PRINTED[mine]} ha ({100 * (ha / PRINTED[mine] - 1):+.1f}%)")

arcpy.management.Delete(os.path.join(gdb, "tmp_poly"))
arcpy.env.addOutputsToMap = True
print("Done. Add NCL_Boundaries_ArcGIS from the project geodatabase to your map.")
