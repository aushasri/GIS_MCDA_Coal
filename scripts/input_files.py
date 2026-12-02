"""Names of the input files in the data/ folder.

When you rename or replace a dataset in ArcGIS Pro, change its file name here only.
Every build step (and build_dashboard.py) reads the names from this file.
"""

# Mine boundaries: polygon shapefile with a "Name" field (one polygon per mine)
MINES_SHP = "MineBoundaries.shp"

# Active mining polygons (exclusionary: cells whose centre is inside are scored Unsuitable).
# Duplicated or overlapping polygons are counted once.
ACTIVE_SHP = "ActiveMiningShapefile.shp"

# The 12 criterion rasters (GeoTIFF, WGS 1984 UTM Zone 45N).
RASTERS = {
    "ghi": "GHI_Projected_Resample.tif",
    "reservoir": "Distanc_Reservoir.tif",
    "rain": "Precip_ProjectPreci_Resample2.tif",
    "slope": "Slope_Resample.tif",
    "aspect": "Aspect_Resample.tif",
    "soil": "Soils_ProjectednewS_Resample1.tif",
    "texture": "Soil_Texture_Projec_Resample2.tif",
    "substation": "Distanc_Poly4.tif",
    "rock": "aquifer_type.tif",
    "lulc": "LULC.tif",
    "depth": "avgmbgl.tif",
    "yield": "yield.tif",
}

# Snap raster: its 30 m cells form the analysis grid (the same snap raster used in ArcGIS Pro)
SNAP_RASTER = RASTERS["lulc"]
