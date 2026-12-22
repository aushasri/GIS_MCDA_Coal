"""Minimal readers for the shapefile, DBF tables and GeoTIFFs in New_Specific_Mines.

Only numpy, Pillow, tifffile and matplotlib are needed (no GDAL). Pillow decodes the
LZW-compressed TIFFs; tifffile reads the georeferencing tags.
"""
import os, re, struct, zlib, base64
import numpy as np
import tifffile
from PIL import Image

from input_files import UTM_ZONE
from proj import utm_fwd, utm_inv

HERE = os.path.dirname(os.path.abspath(__file__))      # scripts/
ROOT = os.path.dirname(HERE)                            # repository root
DATA_DIR = os.environ.get("NCL_DATA_DIR", os.path.join(ROOT, "data"))
BUILD_DIR = os.path.join(ROOT, "build")
os.makedirs(BUILD_DIR, exist_ok=True)


def path(name):
    return os.path.join(DATA_DIR, name)


def read_dbf(fn):
    """Read a dBASE table into (fields, records)."""
    b = open(fn, "rb").read()
    n = struct.unpack("<I", b[4:8])[0]
    hl, rl = struct.unpack("<HH", b[8:12])
    fields, p = [], 32
    while b[p] != 0x0D:
        name = b[p:p + 11].split(b"\0")[0].decode()
        fields.append((name, chr(b[p + 11]), b[p + 16], b[p + 17]))
        p += 32
    recs = []
    for i in range(n):
        o = hl + i * rl + 1
        r = {}
        for name, t, ln, _ in fields:
            v = b[o:o + ln].decode("utf-8", "replace").strip()
            o += ln
            if t in "NF":
                try:
                    v = float(v)
                except ValueError:
                    v = None
            r[name] = v
        recs.append(r)
    return fields, recs


def shp_zone(fn):
    """UTM zone of a shapefile, from the central meridian in its .prj file."""
    prj = open(os.path.splitext(fn)[0] + ".prj", encoding="utf-8").read()
    m = re.search(r'Central_Meridian",\s*(-?[\d.]+)', prj, re.I)
    assert "UTM" in prj.upper() and "1984" in prj and m, f"{fn}: expected a WGS 1984 UTM projection"
    return int(round((float(m.group(1)) + 183) / 6))


def read_shp(fn):
    """Read polygon shapes in the analysis zone; returns a list of features, each a list of rings (N x 2 arrays)."""
    shapes, zone = _read_shp(fn), shp_zone(fn)
    if zone == UTM_ZONE:
        return shapes
    return [[np.column_stack(utm_fwd(*utm_inv(r[:, 0], r[:, 1], zone))) for r in s] for s in shapes]


def _read_shp(fn):
    b = open(fn, "rb").read()
    p, shapes = 100, []
    while p < len(b):
        _, clen = struct.unpack(">ii", b[p:p + 8])
        p += 8
        c = b[p:p + clen * 2]
        p += clen * 2
        if struct.unpack("<i", c[:4])[0] == 0:
            shapes.append([])
            continue
        nparts, npts = struct.unpack("<ii", c[36:44])
        parts = list(struct.unpack("<%di" % nparts, c[44:44 + 4 * nparts])) + [npts]
        pts = np.frombuffer(c[44 + 4 * nparts:44 + 4 * nparts + 16 * npts], dtype="<f8").reshape(-1, 2)
        shapes.append([pts[parts[k]:parts[k + 1]] for k in range(nparts)])
    return shapes


def ring_area(r):
    """Signed shoelace area (shapefile outer rings are clockwise, so negative)."""
    x, y = r[:, 0], r[:, 1]
    return 0.5 * np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])


def _nibbles(b, rows, rowbytes, width):
    b = np.frombuffer(b, dtype=np.uint8)[:rows * rowbytes].reshape(rows, rowbytes)
    out = np.empty((rows, rowbytes * 2), np.uint8)
    out[:, 0::2] = b >> 4
    out[:, 1::2] = b & 15
    return out[:, :width]


def _unpack4(t, p):
    """Read an uncompressed 4-bit, single-band TIFF page (strips or tiles)."""
    h, w = p.shape
    fh = t.filehandle

    def chunk(off, n):
        fh.seek(off)
        return fh.read(n)

    if p.is_tiled:
        tw, tl = p.tilewidth, p.tilelength
        nx = -(-w // tw)
        out = np.zeros((-(-h // tl) * tl, nx * tw), np.uint8)
        for i, (off, n) in enumerate(zip(p.dataoffsets, p.databytecounts)):
            ty, tx = divmod(i, nx)
            out[ty * tl:(ty + 1) * tl, tx * tw:(tx + 1) * tw] = _nibbles(chunk(off, n), tl, (tw + 1) // 2, tw)
        return out[:h, :w]
    raw = b"".join(chunk(o, n) for o, n in zip(p.dataoffsets, p.databytecounts))
    return _nibbles(raw, h, (w + 1) // 2, w)


def read_tif(fn):
    """Return (array, (x0, dx, y0, dy), nodata) for a single-band GeoTIFF."""
    with tifffile.TiffFile(path(fn)) as t:
        p = t.pages[0]
        if p.bitspersample == 4 and p.compression == 1:
            a = _unpack4(t, p)       # uncompressed 4-bit: unpack the nibbles directly
        else:
            a = np.array(Image.open(path(fn)))   # Pillow decodes LZW
            if p.bitspersample == 4:  # Pillow expands 4-bit samples to 0-255 (x17)
                assert np.all(a % 17 == 0)
                a = (a // 17).astype(np.uint8)
        assert a.shape == p.shape
        sc = p.tags[33550].value      # ModelPixelScale
        tp = p.tags[33922].value      # ModelTiepoint
        nod = p.tags.get(42113)       # GDAL_NODATA
        nod = nod.value if nod else None
    return a, (tp[3], sc[0], tp[4], -sc[1]), nod


def pack(a):
    """zlib-compress an array and base64-encode it for embedding in JSON."""
    return base64.b64encode(zlib.compress(np.ascontiguousarray(a).tobytes(), 9)).decode()


def unpack(s, dtype):
    return np.frombuffer(zlib.decompress(base64.b64decode(s)), dtype=dtype)
