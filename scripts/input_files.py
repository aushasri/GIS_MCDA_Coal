"""Names of the input files in the data/ folder.

When you rename or replace a dataset in ArcGIS Pro, change its file name here only.
Every build step (and build_dashboard.py) reads the names from this file.
"""

# Mine boundaries: polygon shapefile with a "Name" field (one polygon per mine) and each
# mine's mine water availability (Lakh kilo liters per year) in MINE_WATER_FIELD
MINES_SHP = "MineBoundaries_Updates_With_Water.shp"
MINE_WATER_FIELD = "Water_LKL_"

# Active mining polygons (exclusionary: cells whose centre is inside are scored Unsuitable).
# Duplicated or overlapping polygons are counted once.
ACTIVE_SHP = "ActiveMiningShapefile.shp"

# The criterion rasters (GeoTIFF, WGS 1984 UTM Zone 45N).
# Mine water availability has no raster: each cell takes its mine's value from MINE_WATER_FIELD.
RASTERS = {
    "ghi": "GHI_Projected_Resample_3.tif",
    "reservoir": "Distanc_Reservoir2.tif",
    "rain": "Precip_ProjectPreci_Resample3.tif",
    "soil": "Soils_ProjectedSoil_Resample1.tif",
    "pm25": "GWRPM25_Resample_2.tif",
    "slope": "Slope_Resample_3.tif",
    "aspect": "Aspect_Resample_3.tif",
    "lulc": "LULC.tif",
    "substation": "Distanc_Poly4_3.tif",
    "wind": "IND_windspeed__Proj_Resample.tif",
}

# Snap raster: its 30 m cells form the analysis grid (the same snap raster used in ArcGIS Pro)
SNAP_RASTER = RASTERS["lulc"]
