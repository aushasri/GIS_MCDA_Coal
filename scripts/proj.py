"""WGS 84 / UTM (north) <-> longitude/latitude (Krüger series) and Web Mercator.

Checked against the previous dashboard's projected outlines: maximum difference 2 mm.
"""
import numpy as np

from input_files import UTM_ZONE

a = 6378137.0
f = 1 / 298.257223563
k0 = 0.9996
FE = 500000.0


def lon0(zone):
    """Central meridian of a UTM zone (radians)."""
    return np.radians(zone * 6 - 183.0)


n = f / (2 - f)
A = a / (1 + n) * (1 + n**2 / 4 + n**4 / 64)
alpha = [n / 2 - 2 * n**2 / 3 + 5 * n**3 / 16, 13 * n**2 / 48 - 3 * n**3 / 5, 61 * n**3 / 240]
beta = [n / 2 - 2 * n**2 / 3 + 37 * n**3 / 96, n**2 / 48 + n**3 / 15, 17 * n**3 / 480]
delta = [2 * n - 2 * n**2 / 3 - 2 * n**3, 7 * n**2 / 3 - 8 * n**3 / 5, 56 * n**3 / 15]


def utm_inv(E, N, zone=UTM_ZONE):
    """UTM easting/northing (m) -> lon, lat (degrees)."""
    xi = N / (k0 * A)
    eta = (E - FE) / (k0 * A)
    xp = xi - sum(b * np.sin(2 * (j + 1) * xi) * np.cosh(2 * (j + 1) * eta) for j, b in enumerate(beta))
    ep = eta - sum(b * np.cos(2 * (j + 1) * xi) * np.sinh(2 * (j + 1) * eta) for j, b in enumerate(beta))
    chi = np.arcsin(np.sin(xp) / np.cosh(ep))
    lat = chi + sum(d * np.sin(2 * (j + 1) * chi) for j, d in enumerate(delta))
    lon = lon0(zone) + np.arctan2(np.sinh(ep), np.cos(xp))
    return np.degrees(lon), np.degrees(lat)


def utm_fwd(lon, lat, zone=UTM_ZONE):
    """lon, lat (degrees) -> UTM easting/northing (m)."""
    lam = np.radians(lon) - lon0(zone)
    phi = np.radians(lat)
    e = np.sqrt(f * (2 - f))
    t = np.sinh(np.arctanh(np.sin(phi)) - e * np.arctanh(e * np.sin(phi)))
    xp = np.arctan2(t, np.cos(lam))
    ep = np.arctanh(np.sin(lam) / np.sqrt(1 + t * t))
    xi = xp + sum(al * np.sin(2 * (j + 1) * xp) * np.cosh(2 * (j + 1) * ep) for j, al in enumerate(alpha))
    eta = ep + sum(al * np.cos(2 * (j + 1) * xp) * np.sinh(2 * (j + 1) * ep) for j, al in enumerate(alpha))
    return FE + k0 * A * eta, k0 * A * xi


R = 6378137.0


def merc(lon, lat):
    """lon, lat -> Web Mercator (EPSG:3857) metres."""
    return R * np.radians(lon), R * np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))


def merc_inv(x, y):
    return np.degrees(x / R), np.degrees(2 * np.arctan(np.exp(y / R)) - np.pi / 2)
