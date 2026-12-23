"""Classes of the NCL land-use plates (2024 and 2025): code -> (name, plate colour, score).

Scores: 3 = agriculture, 2 = plantation and scrubs, 4 = unsuitable (forest, waste land, mining,
settlements and water).
"""
KEY = {
    1: ("Dense forest", "34653d", 4), 2: ("Open forest", "2d963e", 4), 3: ("Scrubs", "74bf3d", 2),
    4: ("Social forestry", "6e7c3f", 2), 5: ("Plantation on backfill", "9aad6b", 2),
    6: ("Plantation on OB dump", "9bca4a", 2), 7: ("Crop land", "e4db25", 3), 8: ("Fallow land", "d9fe92", 3),
    9: ("Wasteland", "a48a6c", 4), 10: ("Coal quarry", "5b666c", 4), 11: ("Barren OB dump", "ac9fa8", 4),
    12: ("Barren backfill", "7a745e", 4), 13: ("Coal dump", "41322a", 4), 14: ("Advance quarry site", "e1e1e1", 4),
    15: ("Water-filled quarry", "328fcd", 4), 16: ("Urban settlement", "bd5c8a", 4),
    17: ("Rural settlement", "d93b40", 4), 18: ("Industrial settlement", "e47b77", 4), 19: ("Water body", "3233fe", 4)}
# General category (Level-I in the area table on the plates) of each class
GROUPS = {"Forest": (1, 2), "Scrubs": (3,), "Plantation Area": (4, 5, 6), "Agriculture": (7, 8), "Waste Land": (9,),
          "Mining Area": (10, 11, 12, 13, 14, 15), "Settlements": (16, 17, 18), "Water Body": (19,)}
GROUP = {k: g for g, ks in GROUPS.items() for k in ks}
# Solid building blocks drawn over the Jayant (dark red) and Amlohri (orange-red) plates, not in the plate key
BUILDINGS = ("a90000", "e34b02")
# Water-filled quarries are drawn in a lighter blue than their box in the plate key
QUARRY_WATER = "4a99db"
NO_PLATE = 20   # land the plates leave white: left blank, not scored
CLASSES = {**{k: (n, s) for k, (n, _, s) in KEY.items()}, NO_PLATE: ("No land use on the plate", 0)}
