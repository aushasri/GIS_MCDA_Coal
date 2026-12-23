"""Check the active interpreter, native libraries and data formats."""
from importlib import import_module, metadata
from pathlib import Path
from tempfile import TemporaryDirectory
import sys


def check(vector=True):
    print("Python", sys.version.split()[0], sys.executable)
    specs = Path(__file__).with_name("requirements.txt").read_text().splitlines()
    issues = []
    for spec in specs if vector else specs[:5]:
        name, expected = spec.split("==")
        module = {"opencv-python-headless": "cv2", "PyMuPDF": "pymupdf"}.get(name, name)
        try:
            import_module(module)
            actual = metadata.version(name)
            print(name, actual, "" if actual == expected else f"(setup specifies {expected})")
        except Exception as exc:
            issues.append(f"{name}: {exc}")
    variants = []
    for package in ("opencv-python", "opencv-contrib-python", "opencv-contrib-python-headless"):
        try:
            metadata.version(package)
            variants.append(package)
        except metadata.PackageNotFoundError:
            pass
    if variants:
        issues.append("Other OpenCV distributions detected: " + ", ".join(variants))
    if issues:
        raise SystemExit("\n".join(issues) + "\nUse a clean environment as described in README.txt.")
    try:
        smoke_test(vector)
    except Exception as exc:
        raise SystemExit(f"Setup test failed: {exc}\nSee README.txt.") from exc
    print("Setup tests passed.")


def smoke_test(vector):
    import cv2
    import numpy as np
    import pymupdf
    import rasterio
    from rasterio.transform import from_origin
    from rasterio.warp import reproject
    from pyproj import Transformer

    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        with pymupdf.open() as doc:
            page = doc.new_page(width=32, height=32)
            png = page.get_pixmap().tobytes("png")
            img = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)
        if img is None or img.shape != (32, 32, 3):
            raise RuntimeError("PDF image decoding failed")
        x, y = Transformer.from_crs(4326, 32644, always_xy=True).transform(82.5, 24, errcheck=True)
        grid = from_origin(x, y, 5, 5)
        a = np.arange(1024, dtype=np.uint8).reshape(32, 32)
        b = np.zeros_like(a)
        crs = "EPSG:32644"
        reproject(a, b, src_transform=grid, dst_transform=grid, src_crs=crs, dst_crs=crs)
        with rasterio.open(root/"test.tif", "w", driver="GTiff", count=1, width=32,
                           height=32, dtype="uint8", transform=grid, crs=crs, compress="lzw") as ds:
            ds.write(b, 1)
            ds.write_mask(a > 0)
        with rasterio.open(root/"test.tif") as ds:
            if ds.crs.to_epsg() != 32644 or not np.array_equal(a, ds.read(1)):
                raise RuntimeError("GeoTIFF round trip failed")
        if vector:
            import geopandas as gpd
            from shapely.geometry import box
            from shapely.validation import make_valid
            geom = make_valid(box(x, y, x + 10, y + 10))
            shp = root/"test.shp"
            gpd.GeoDataFrame({"Mine": ["Test"]}, geometry=[geom], crs=crs).to_file(shp, engine="pyogrio")
            data = gpd.read_file(shp, engine="pyogrio")
            if len(data) != 1 or data.crs.to_epsg() != 32644 or not data.geometry.iloc[0].equals(geom):
                raise RuntimeError("Shapefile round trip failed")


if __name__ == "__main__":
    check()
