"""Names of the input files in the data/ folder.

When you rename or replace a dataset in ArcGIS Pro, change its file name here only.
Every build step (and build_dashboard.py) reads the names from this file.
"""

# UTM zone (WGS 1984, north) of the criterion rasters and the analysis grid.
# The rasters must already be in this zone. Shapefiles may be in any UTM north zone: the build
# reads the zone from each .prj file and converts the points.
UTM_ZONE = 44

# Mine boundaries: polygon shapefile with a "Name" field (one polygon per mine) and each
# mine's mine water availability (Lakh kilo liters per year) in MINE_WATER_FIELD
MINES_SHP = "Mines_Final_UTM.shp"
MINE_WATER_FIELD = "Water_LKL_"

# Active mining polygons (exclusionary: cells whose centre is inside are scored Unsuitable).
# Duplicated or overlapping polygons are counted once.
ACTIVE_SHP = "ActiveMining12_22.shp"

# The criterion rasters (GeoTIFF, WGS 1984 UTM Zone 44N, 30 m cells).
# Mine water availability has no raster: each cell takes its mine's value from MINE_WATER_FIELD.
RASTERS = {
    "ghi": "GHI_Projected_Resample_5.tif",
    "reservoir": "Distanc_Reservoir2_3.tif",
    "rain": "Precip_ProjectPreci_Resample3_3.tif",
    "soil": "WorldSoilGroup_Proj_Resample.tif",
    "pm25": "GWRPM25_Resample_4.tif",
    "slope": "Slope_Resample2.tif",
    "aspect": "Aspect_Nearest.tif",
    "lulc": "LULC_12_22.tif",
    "substation": "Distanc_Poly4_5.tif",
    "wind": "IND_windspeed__Proj_Resample_2.tif",
}

# NCL 2024 land-use plates (georeferenced map sheets, WGS 1984 UTM Zone 44N), one per mine.
# There is no plate for Nigahi Expansion.
PLATES = {mine: f"land_use_plates_2024/{f}_2024_UTM44N.tif" for mine, f in {
    "Jhingurda": "Jhingurdah", "Kakri": "Kakri", "Bina": "Bina", "Krishnashila": "Krishnashila",
    "Khadia": "Khadia", "Dudhichua": "Dudhichua", "Jayant": "Jayant", "Nigahi Existing": "Nigahi",
    "Amlohri": "Amlohri", "Block-B 4.5Mty": "Block-B"}.items()}

# Mine boundaries traced from the plates by scripts/ncl_boundaries.py, in the same order as MINES_SHP. Used in the
# mine-by-mine-landuse version only; names and mine water still come from MINES_SHP.
NCL_BOUNDARY_SHP = "NCL_Boundaries_2024_UTM44N.shp"

# 30 m land-use raster read from the plates by scripts/land_use_2024.py. Takes the place of "lulc" in the
# mine-by-mine-landuse version.
LAND_USE_2024 = "LandUse_2024_UTM44N.tif"

# Snap raster: its 30 m cells form the analysis grid (the same snap raster used in ArcGIS Pro)
SNAP_RASTER = RASTERS["lulc"]
