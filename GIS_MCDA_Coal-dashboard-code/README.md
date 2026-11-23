# GIS MCDA: Agri-PV suitability at NCL coal mines

An interactive dashboard that screens 11 Northern Coalfields Limited (NCL) mine areas in the
Singrauli coalfield for agri-PV potential, using a multi-criteria decision analysis of 12
criteria on a 30 m grid.

**To view the dashboard**, open `docs/index.html` in any web browser. No ArcGIS or Python is
needed, and it works offline except for the topographic background.

## Rebuilding the dashboard with new data

1. Install Python 3.10 or newer, then the four packages it needs:
   ```
   pip install -r requirements.txt
   ```
   Or use a clone of ArcGIS Pro's Python environment with `tifffile` added.
2. Add the new data to the repository, either as a ZIP anywhere in the repository or unzipped
   into a `data/` folder.
3. From the repository folder, run:
   ```
   python build_dashboard.py
   ```
   With no argument, it uses `data/` if that exists, and otherwise the newest ZIP in the
   repository that contains `NCL_Mines.shp`. To choose specific data, pass a path:
   `python build_dashboard.py path/to/Mines.zip`
4. Open `docs/index.html` to check the result, then commit and push in GitHub Desktop.

### What the data must contain

| File | Criterion |
|---|---|
| `NCL_Mines.shp` (+ `.dbf`, `.shx`, `.prj`) | Mine boundaries, with a `Name` field |
| `GHI_Projected_Resample.tif` | Global horizontal irradiance (kWh/m²/day) |
| `Distanc_Reservoir.tif` | Distance to reservoir (m) |
| `Precip_ProjectPreci_Resample1.tif` | Annual precipitation (mm) |
| `Slope_Resample.tif` | Slope (°). This raster also defines the 30 m analysis grid |
| `Aspect_Resample.tif` | Aspect (°, −1 = flat) |
| `Soils_ProjectednewS_Resample.tif` | Soil class (codes from its `.vat.dbf`) |
| `Soil_Texture_Projec_Resample1.tif` | Soil texture (map-unit codes) |
| `Distanc_Poly4.tif` | Distance to substation (m) |
| `aquifer_type.tif` | Aquifer rock type |
| `LULCFINAL.tif` | Land use / land cover (Esri codes 1, 2, 4, 5, 7, 8, 11) |
| `avgmbgl.tif` | Aquifer depth band |
| `yield.tif` | Aquifer yield (codes from its `.vat.dbf`, field `yield_gw`) |

All rasters must be in WGS 1984 UTM Zone 45N (EPSG:32645). If you rename a file or change
its codes, update the file list in `scripts/step1_build_grid.py` and the category labels and
scores in `scripts/step2_make_data.py`.

## Editing the dashboard

`dashboard/index.html` holds all the dashboard's text, layout, styling and JavaScript. Edit it,
then run `python build_dashboard.py` to rebuild `docs/index.html`.

The text for each tab is in a `<section id="view-…">` block: `view-introduction`,
`view-methods`, `view-reclassification` (Site Suitability Criteria), `view-suitability`
(Results) and `view-limitations` (Discussion). The model logic is in these functions:

- `reclass()`: turns raw values into scores 1–3. The default thresholds are in `DEF_LIM`.
- `calculate()`: weighted mean, unsuitable/unclassified rules, and class breaks at 2 and 2.5.
- `summ()`: area per class (cells × 0.09 ha).
- `drawTiles()`: the topographic background (Esri World Topographic Map, loaded online).

## Repository layout

```
build_dashboard.py      one command that rebuilds the dashboard
requirements.txt        Python packages needed
dashboard/index.html    dashboard source (edit this)
docs/index.html         built dashboard (open this)
scripts/
  gisio.py              shapefile, DBF and GeoTIFF readers
  proj.py               UTM 45N ↔ lat/long ↔ Web Mercator
  labels.py             mine-name label positions
  step1_build_grid.py   30 m cells inside each mine; samples all rasters
  step2_make_data.py    criteria, category labels, default scores, map display grid
  step3_check_results.py  optional: recomputes the default results in Python
  verification/         optional: compares against an earlier dashboard file
```

## Method notes

- A 30 m cell belongs to a mine when its centre falls inside the boundary. Overlapping
  boundaries are counted once in the totals.
- Unsuitable: water, trees and flooded vegetation, whatever the weights.
- Unclassified: any weighted criterion is missing or has an undefined code.
- Capacity: medium or high area × 0.42 MW/ha, a gross indicative figure, not annual generation.
- This is a screening tool, not a feasibility or engineering assessment. Ground testing
  is still needed.
