# GIS_MCDA_Coal
This repository will support a GIS multi-criteria decision analysis for just energy transition options.

## Agri-PV suitability at NCL coal mines

An interactive dashboard that screens 11 Northern Coalfields Limited (NCL) mine areas in the
Singrauli coalfield for agri-PV potential, using a multi-criteria decision analysis of 12
criteria on a 30 m grid.

**To view the dashboard**, open `docs/mine-by-mine-landuse/index.html` in any web browser; `docs/index.html` leads there. The earlier versions are archived in `docs/archive/`, and their old addresses in `docs/` lead to the archived copies. Where the text below names `docs/mine-by-mine/`, `docs/mine-by-mine-html/`, `docs/mine-by-mine-weights/` or `docs/mine-by-mine-landuse-old/`, the page is now in `docs/archive/` under the same name. The first dashboard is `docs/archive/first-dashboard/`. A normal build leaves the archive as it is; `python build_dashboard.py --archive` rebuilds it.

A mine-by-mine version is written to `docs/mine-by-mine/index.html`. Its look and page script are in `dashboard/mine-by-mine/`, and its money figures come from `data/NCL_AgriPV_Financial_Model5.xlsx`. A copy that uses the calculations from `NCL_AgriPV_site_v7.html` instead (`dashboard/mine-by-mine/html_model_data.js`, with jobs and wages copied from the workbook by `scripts/sync_labour_to_html_model.js`) is written to `docs/mine-by-mine-html/index.html`. The same page with the criteria weights beside the map is written to `docs/mine-by-mine-weights/index.html`, and that page with NCL 2025 land use in place of LULC, with a switch between the results map and the land-use map (`data/land_use_plates_2025/`, read into `data/LandUse_2025_UTM44N.tif` by `scripts/land_use_2025.py`) and the 2025 mine boundaries (`data/NCL_Boundaries_2025_UTM44N.shp`, 10 mines, prepared by `scripts/boundaries_2025.py`; the maps and boundaries come from the 2025 CMPDI report, and `georeferencing/` holds the report and the code that makes them) to `docs/mine-by-mine-landuse/index.html`. That page has its own look, page script and financial model (Financial Model 6, already compiled) in `dashboard/mine-by-mine-landuse/`. `docs/mine-by-mine-landuse-old/index.html` is a saved copy of that page from 23 December 2026, before the jobs estimate changed; the build does not touch it. The other versions use the boundaries traced from the 2024 plates (`data/land_use_plates_2024/`) by `scripts/ncl_boundaries.py`; `scripts/arcgis_trace_ncl_boundaries.py` does a similar trace inside ArcGIS Pro.

**Financial Results tab** (the two financial-model versions): the workbook `data/NCL_AgriPV_Financial_Model.xlsx` is compiled into the page by `scripts/compile_fin_model.py` and recalculated live (every formula; checked against Excel's own values). Each mine's suitable land, the selected mine, MW per hectare and FTE job-years per MW come from the dashboard. To change the model, edit the workbook and run `python build_dashboard.py` again. No ArcGIS or Python is
needed, and it works offline.

## Rebuilding the dashboard with new data

1. Install Python 3.10 or newer, then the four packages it needs:
   ```
   pip install -r requirements.txt
   ```
   Or use a clone of ArcGIS Pro's Python environment with `tifffile` added.
2. Put the new data in the `data/` folder, replacing the old files. It currently holds the
   `Mines_11_17_4_30` data set. You can also upload files to `data/` on github.com
   (**Add file → Upload files**), then pull them in GitHub Desktop.
3. From the repository folder, run:
   ```
   python build_dashboard.py
   ```
   It uses the `data/` folder. To build from other data instead, pass a ZIP or folder:
   `python build_dashboard.py path/to/Mines.zip`
4. Open `docs/mine-by-mine-landuse/index.html` to check the result, then commit and push in GitHub Desktop.

### What the data must contain

All input file names are set in `scripts/input_files.py`. If you rename a dataset, change it there.

| File | Criterion |
|---|---|
| `NCL_Boundaries_2024_UTM44N.shp` (+ `.dbf`, `.shx`, `.prj`) | Mine boundaries, with a `Name` field and mine water availability in Lakh kilo liters per year (`Water_LKL_`). Traced from the 2024 land-use plates in the CMPDI land reclamation report by `scripts/ncl_boundaries.py` |
| `ActiveMining12_22.shp` | Active mining polygons, used by the archived versions only (the land-use version takes mined land from the land use classes) |
| `LULC_12_22.tif` | Snap raster (defines the 30 m analysis grid) and land use / land cover (Esri Sentinel-2 classes 1–9) |
| `GHI_Projected_Resample_5.tif` | Global horizontal irradiance (kWh/m²/day) |
| `Distanc_Reservoir2_3.tif` | Distance to reservoir (m) |
| `Precip_ProjectPreci_Resample3_3.tif` | Average annual precipitation (mm) |
| `WorldSoilGroup_Proj_Resample.tif` (+ `.vat.dbf`) | Soil type (World Reference Base soil groups) |
| `GWRPM25_Resample_4.tif` | PM 2.5 concentration (µg/m³) |
| `Slope_Resample2.tif` | Slope (°) |
| `Aspect_Nearest.tif` | Aspect (°; −1 = flat) |
| `Distanc_Poly4_5.tif` | Distance to substation (m) |
| `IND_windspeed__Proj_Resample_2.tif` | Wind speed (m/s) |

Mine water availability has no raster: every cell takes its mine's `Water_LKL_` value from the mine boundary attribute table (where mines overlap, the lower value). It is scored Low below 15, Medium 15–30 and High above 30 Lakh kilo liters per year.

All rasters must be in WGS 1984 UTM Zone 44N (EPSG:32644). Shapefiles in another UTM zone are converted by the build. If you rename a file or change
its codes, update the file list in `scripts/step1_build_grid.py` and the category labels and
scores in `scripts/step2_make_data.py`.

## Editing the dashboard

`dashboard/index.html` holds all the dashboard's text, layout, styling and JavaScript. Edit it,
then run `python build_dashboard.py` to rebuild `docs/mine-by-mine-landuse/index.html`.

The text for each tab is in a `<section id="view-…">` block: `view-introduction`,
`view-methods`, `view-reclassification` (Site Suitability Criteria), `view-suitability`
(Results) and `view-limitations` (Discussion). The model logic is in these functions:

- `reclass()`: turns raw values into scores 1–3. The default thresholds are in `DEF_LIM`.
- `calculate()`: weighted mean, unsuitable/unclassified rules, and class breaks: above 2 is medium, 2.5 and up is high; 2 or below is unsuitable.
- `summ()`: area per class (cells × 0.09 ha).

## Repository layout

```
data/                   current input data (rasters + mine and active mining shapefiles)
build_dashboard.py      one command that rebuilds the dashboard
requirements.txt        Python packages needed
dashboard/index.html    dashboard source (edit this)
docs/mine-by-mine-landuse/index.html   built dashboard (open this)
docs/archive/           earlier versions
scripts/
  gisio.py              shapefile, DBF and GeoTIFF readers
  proj.py               UTM ↔ lat/long ↔ Web Mercator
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
