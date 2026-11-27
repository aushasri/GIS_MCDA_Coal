// =====================================================================
// Active coal surface mine mapping in India
// Landsat 8 + 9 (Collection 2, Level-2 SR) + SNIC segmentation
// Paste into the Google Earth Engine Code Editor and click Run.
// =====================================================================

// ---------------------------------------------------------------------
// 1. SETTINGS - edit these
// ---------------------------------------------------------------------

// Approximate boxes around major coalfields. Check them against the
// Satellite basemap and adjust, or draw your own with the geometry tool.
var coalfields = {
  'Jharia':    ee.Geometry.Rectangle([86.15, 23.65, 86.50, 23.85]), // Jharkhand
  'Korba':     ee.Geometry.Rectangle([82.50, 22.25, 82.75, 22.42]), // Chhattisgarh
  'Singrauli': ee.Geometry.Rectangle([82.45, 24.05, 82.80, 24.25]), // MP / UP
  'Talcher':   ee.Geometry.Rectangle([85.05, 20.85, 85.30, 21.10])  // Odisha
};
var siteName = 'Jharia';
var aoi = coalfields[siteName];

// Dry-season composites (Oct -> Mar). The monsoon (Jun-Sep) is too cloudy.
// Each year means: 1 Oct of that year to 31 Mar of the next year.
var currentYear  = 2025;  // Oct 2025 - Mar 2026
var baselineYear = 2022;  // Oct 2022 - Mar 2023, used to find new clearing

// SNIC parameters (tune by trial)
var snicSize        = 12;   // seed spacing in pixels (12 x 30 m = ~360 m)
var snicCompactness = 0.5;  // lower = segments follow edges more closely

// Classification thresholds, applied to segment means (tune with the Inspector)
var NDVI_BARE   = 0.20;  // below this = bare / unvegetated
var BRIGHT_COAL = 0.12;  // mean reflectance below this = dark, coal-like
var NDVI_DROP   = 0.15;  // NDVI loss vs baseline that counts as new clearing
var MNDWI_WATER = 0.10;  // above this = water (flooded pits, ponds)
var MIN_PIXELS  = 50;    // smallest patch to keep (50 px = 4.5 ha)

// ---------------------------------------------------------------------
// 2. LANDSAT PREPARATION
// ---------------------------------------------------------------------

function prepL89(img) {
  // QA_PIXEL bits 0-4: fill, dilated cloud, cirrus, cloud, cloud shadow
  var clear = img.select('QA_PIXEL').bitwiseAnd(31).eq(0);
  var sr = img.select(
      ['SR_B2', 'SR_B3', 'SR_B4', 'SR_B5', 'SR_B6', 'SR_B7'],
      ['blue',  'green', 'red',   'nir',   'swir1', 'swir2'])
    .multiply(0.0000275).add(-0.2);           // C2 L2 scale factors
  return ee.Image(sr.updateMask(clear)
    .copyProperties(img, ['system:time_start']));
}

function dryComposite(year) {
  var start = ee.Date.fromYMD(year, 10, 1);
  var end   = ee.Date.fromYMD(year + 1, 4, 1);
  var col = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
    .merge(ee.ImageCollection('LANDSAT/LC09/C02/T1_L2'))
    .filterBounds(aoi)
    .filterDate(start, end)
    .filter(ee.Filter.lt('CLOUD_COVER', 60))
    .map(prepL89);
  print('Scenes used for ' + year + ':', col.size());
  return col.median().clip(aoi);
}

function addIndices(img) {
  var ndvi  = img.normalizedDifference(['nir', 'red']).rename('ndvi');
  var mndwi = img.normalizedDifference(['green', 'swir1']).rename('mndwi');
  var bsi = img.expression(
      '((S + R) - (N + B)) / ((S + R) + (N + B))', {
        S: img.select('swir1'), R: img.select('red'),
        N: img.select('nir'),   B: img.select('blue')
      }).rename('bsi');                        // bare soil index
  var bright = img.select(['blue', 'green', 'red', 'nir', 'swir1', 'swir2'])
      .reduce(ee.Reducer.mean()).rename('bright');
  return img.addBands([ndvi, mndwi, bsi, bright]);
}

var current  = addIndices(dryComposite(currentYear));
var baseline = addIndices(dryComposite(baselineYear));

// ---------------------------------------------------------------------
// 3. SNIC SEGMENTATION
// ---------------------------------------------------------------------

// Fixing the output to 30 m makes the result the same at every zoom level.
var proj = ee.Projection('EPSG:4326').atScale(30);

var snicInput = current.select(['red', 'nir', 'swir1', 'swir2', 'ndvi', 'bsi']);

var snic = ee.Algorithms.Image.Segmentation.SNIC({
  image: snicInput,
  size: snicSize,
  compactness: snicCompactness,
  connectivity: 8,
  neighborhoodSize: 64,
  seeds: ee.Algorithms.Image.Segmentation.seedGrid(snicSize)
}).reproject(proj);

var clusters = snic.select('clusters');

// Mean of every feature within each segment, for this year and the baseline
var feats = current.select(['ndvi', 'mndwi', 'bsi', 'bright'])
  .addBands(baseline.select(['ndvi'], ['ndvi_base']));

var seg = feats.addBands(clusters)
  .reduceConnectedComponents(ee.Reducer.mean(), 'clusters', 256)
  .reproject(proj);

// ---------------------------------------------------------------------
// 4. OBJECT-BASED RULES
// ---------------------------------------------------------------------

// Exclude built-up areas using Dynamic World (10 m, near real time),
// for the same dry-season window as the current Landsat composite.
// Built = class 6. Takes the most common label per pixel over the season.
var builtUp = ee.ImageCollection('GOOGLE/DYNAMICWORLD/V1')
  .filterBounds(aoi)
  .filterDate(ee.Date.fromYMD(currentYear, 10, 1),
              ee.Date.fromYMD(currentYear + 1, 4, 1))
  .select('label')
  .mode()
  .eq(6)
  .unmask(0)
  .clip(aoi);

var water    = seg.select('mndwi').gt(MNDWI_WATER);
var bare     = seg.select('ndvi').lt(NDVI_BARE).and(water.not());
var coalDark = bare.and(seg.select('bright').lt(BRIGHT_COAL));
var newClear = seg.select('ndvi_base').subtract(seg.select('ndvi')).gt(NDVI_DROP);

// Mining footprint: bare, not water, not urban
var footprint = bare.and(builtUp.not());

// Active mining: footprint showing exposed coal OR cleared since baseline
var active = footprint.and(coalDark.or(newClear));

// Drop tiny patches
function removeSmall(mask) {
  var size = mask.selfMask().connectedPixelCount(MIN_PIXELS + 1, true);
  return mask.updateMask(size.gte(MIN_PIXELS)).selfMask().reproject(proj);
}
footprint = removeSmall(footprint);
active    = removeSmall(active);

// ---------------------------------------------------------------------
// 5. AREA STATISTICS
// ---------------------------------------------------------------------

function areaKm2(mask) {
  return ee.Number(mask.multiply(ee.Image.pixelArea()).reduceRegion({
    reducer: ee.Reducer.sum(), geometry: aoi, scale: 30, maxPixels: 1e10
  }).values().get(0)).divide(1e6);
}
print(siteName + ' - mining footprint (km2):', areaKm2(footprint));
print(siteName + ' - active mining (km2):',   areaKm2(active));

// ---------------------------------------------------------------------
// 6. MAP
// ---------------------------------------------------------------------

Map.setOptions('SATELLITE');
Map.centerObject(aoi, 12);

Map.addLayer(current, {bands: ['red', 'green', 'blue'], min: 0, max: 0.3},
  'True colour ' + currentYear, false);
Map.addLayer(current, {bands: ['swir2', 'nir', 'red'], min: 0, max: 0.4},
  'False colour (SWIR2-NIR-Red) ' + currentYear);
Map.addLayer(clusters.randomVisualizer(), {}, 'SNIC segments', false);
Map.addLayer(seg.select('ndvi'), {min: -0.1, max: 0.6, palette: ['brown', 'yellow', 'green']},
  'Segment mean NDVI', false);
Map.addLayer(builtUp.selfMask(), {palette: ['purple']}, 'Built-up mask (Dynamic World)', false);
Map.addLayer(footprint, {palette: ['orange']}, 'Mining footprint', true, 0.6);
Map.addLayer(active,    {palette: ['red']},    'Active mining');
Map.addLayer(ee.Image().paint(aoi, 0, 2), {palette: ['white']}, 'AOI');

// ---------------------------------------------------------------------
// 7. EXPORT (run from the Tasks tab)
// ---------------------------------------------------------------------

var activePolys = active.reduceToVectors({
  geometry: aoi, scale: 30, crs: 'EPSG:4326',
  geometryType: 'polygon', eightConnected: true, maxPixels: 1e10
}).map(function (f) {
  return f.set('area_ha', f.geometry().area(1).divide(1e4),
               'site', siteName, 'year', currentYear);
});

Export.table.toDrive({
  collection: activePolys,
  description: 'active_coal_mining_' + siteName + '_' + currentYear,
  fileFormat: 'SHP'
});

// ---------------------------------------------------------------------
// 8. ACCURACY CHECK - STEP A: make random points to label
// ---------------------------------------------------------------------

// One map with three classes: 0 = not mine, 1 = mine (inactive), 2 = active mine
var classMap = ee.Image(0).clip(aoi)
  .where(footprint.unmask(0), 1)
  .where(active.unmask(0), 2)
  .rename('pred').toByte()
  .reproject(proj);

Map.addLayer(classMap, {min: 0, max: 2, palette: ['grey', 'orange', 'red']},
  'Class map (0/1/2)', false);

// Stratified random sample: points spread across all three classes,
// so small classes such as active mines still get enough points.
var samples = classMap.stratifiedSample({
  numPoints: 100,
  classBand: 'pred',
  region: aoi,
  scale: 30,
  seed: 42,
  classValues: [0, 1, 2],
  classPoints: [100, 75, 75],
  geometries: true
}).map(function (f) {
  var c = f.geometry().coordinates();
  return f.set({longitude: c.get(0), latitude: c.get(1)});
});

print('Points per class', samples.aggregate_histogram('pred'));
Map.addLayer(samples, {color: 'cyan'}, 'Points to label', false);

Export.table.toDrive({
  collection: samples,
  description: 'points_to_label_' + siteName + '_' + currentYear,
  fileFormat: 'CSV',
  selectors: ['longitude', 'latitude', 'pred']
});

// 10 m Sentinel-2 composite for the same season, to help with labelling
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(aoi)
  .filterDate(ee.Date.fromYMD(currentYear, 10, 1),
              ee.Date.fromYMD(currentYear + 1, 4, 1))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
  .median().clip(aoi);
Map.addLayer(s2, {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000},
  'Sentinel-2 10 m (reference)', false);

// ---------------------------------------------------------------------
// 9. ACCURACY CHECK - STEP B: compare your labels with the map
// ---------------------------------------------------------------------
// After labelling the CSV (add a 'ref' column with 0, 1 or 2) and
// uploading it as a table asset, replace the path and remove the // marks.

// var labeled = ee.FeatureCollection('projects/YOUR_PROJECT/assets/labeled_points');
// var cm = labeled.errorMatrix('ref', 'pred', [0, 1, 2]);
// print('Confusion matrix (rows = your labels, columns = map)', cm);
// print('Overall accuracy', cm.accuracy());
// print("User's accuracy: how often each map class is right", cm.consumersAccuracy());
// print("Producer's accuracy: how much of each true class was found", cm.producersAccuracy());
// print('Kappa', cm.kappa());
