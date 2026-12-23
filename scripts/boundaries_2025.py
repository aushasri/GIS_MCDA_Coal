"""Prepare the 2025 mine boundaries for the land-use version (run by hand when the boundaries change).

    python scripts/boundaries_2025.py path/to/NCL_mine_boundaries_2025_UTM44N.shp      (needs pyshp)

The outlines are used exactly as supplied. This only puts the mines in dashboard order and adds the two fields the
build reads: Name, and mine water availability in Lakh kilo liters per year (Ministry of Coal, 2021).
In 2025 Nigahi and its expansion are one mine, so there are 10.
Output: data/NCL_Boundaries_2025_UTM44N.shp. Run scripts/land_use_2025.py afterwards.
"""
import shutil
import sys
import shapefile
from gisio import path
from input_files import MINES_LAND_SHP, MINE_WATER_FIELD

# dashboard name -> (name in the supplied file, mine water)
MINES = {"Jhingurda": ("Jhingurdah", 8.99), "Kakri": ("Kakri", 5.39), "Bina": ("Bina", 26.49),
         "Krishnashila": ("Krishnashila", 0.0), "Khadia": ("Khadia", 20.23), "Dudhichua": ("Dudhichua", 12.62),
         "Jayant": ("Jayant", 41.75), "Nigahi": ("Nigahi", 27.37), "Amlohri": ("Amlohri", 25.87),
         "Block-B 4.5Mty": ("Block-B", 11.31)}

if __name__ == "__main__":
    src, dst = sys.argv[1], path(MINES_LAND_SHP)
    with shapefile.Reader(src) as r, shapefile.Writer(dst[:-4], shapeType=shapefile.POLYGON) as w:
        fields = [f for f in r.fields if f[0] != "DeletionFlag"]
        w.field("Name", "C", 60)
        w.field(MINE_WATER_FIELD, "N", 13, 2)
        for f in fields:
            w.field(*f)
        rec = {s.record["Mine"]: s for s in r.shapeRecords()}
        assert len(rec) == len(MINES), sorted(rec)
        for name, (key, water) in MINES.items():
            w.shape(rec[key].shape)
            w.record(name, water, *rec[key].record)
    shutil.copy(src[:-4] + ".prj", dst[:-4] + ".prj")
    print("wrote", dst)
