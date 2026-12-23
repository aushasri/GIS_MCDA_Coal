"""Classes of the NCL land-use plates, named and grouped as in the legend of the 2025 plates: code -> (name, plate colour, score).

Scores: 3 = agriculture, 2 = plantation and scrubs, 4 = unsuitable (settlements, forest, waste land, mining
and water).
"""
KEY = {
    1: ("Dense Forest", "34653d", 4), 2: ("Open Forest", "2d963e", 4), 3: ("Scrubs", "74bf3d", 2),
    4: ("Social Forestry", "6e7c3f", 2), 5: ("Plantation on OB Dump", "9aad6b", 2),
    6: ("Plantation on Backfill", "9bca4a", 2), 7: ("Crop lands", "e4db25", 3), 8: ("Fallow Land", "d9fe92", 3),
    9: ("Wastelands", "a48a6c", 4), 10: ("Coal Quarry", "5b666c", 4), 11: ("Barren OB Dump", "ac9fa8", 4),
    12: ("Barren Backfill", "7a745e", 4), 13: ("Coal Dump", "41322a", 4), 14: ("Advance Quarry Site", "e1e1e1", 4),
    15: ("Waterfilled Quarry", "328fcd", 4), 16: ("Urban Settlements", "bd5c8a", 4),
    17: ("Rural Settlements", "d93b40", 4), 18: ("Industrial Settlements", "e47b77", 4), 19: ("Water Body", "3233fe", 4)}
# The two plantations on mined land follow the legend on the 2025 plates. Table 7.2 of the same report gives them the
# other way round (OB dump 9bca4a, backfill 9aad6b), and so do the areas printed for each mine. Both score 2.
# In the 2025 legend with 0.00 sq km at every mine. They are listed and scored, but no pixel is read as one of them:
# their colours (light blue, white) are also those of drawn lines and blank paper.
NOT_FOUND = {21: ("Barren Rocky Land", 4), 22: ("Fly Ash", 4), 23: ("Sand Body", 4)}
# General category (Level-I in the legend) of each class, in the legend's order
GROUPS = {"Settlements": (16, 17, 18), "Forest": (1, 2), "Scrubs": (3,), "Plantation Area": (4, 5, 6),
          "Agriculture": (7, 8), "Waste Land": (9, 21, 22, 23), "Mining Area": (10, 14, 11, 13, 12, 15), "Water Body": (19,)}
GROUP = {k: g for g, ks in GROUPS.items() for k in ks}
# Solid building blocks drawn over the Jayant (dark red) and Amlohri (orange-red) plates, not in the plate key
BUILDINGS = ("a90000", "e34b02")
# Water-filled quarries are drawn in a lighter blue than their box in the plate key
QUARRY_WATER = "4a99db"
NO_PLATE = 20   # land the plates leave white: left blank, not scored
CLASSES = {**{k: (n, s) for k, (n, _, s) in KEY.items()}, **NOT_FOUND, NO_PLATE: ("No land use on the plate", 0)}
