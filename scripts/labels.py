"""Label placement: for each mine, the point inside its own polygon (and outside every other
mine polygon, where possible) that is farthest from any boundary line ('pole of inaccessibility')."""
import numpy as np
from matplotlib.path import Path


def seg_dist(pts, segs):
    """Minimum distance from each point (N x 2) to a set of segments (M x 4)."""
    a, b = segs[:, :2], segs[:, 2:]
    d = b - a
    L = (d ** 2).sum(1)
    L[L == 0] = 1e-12
    out = np.full(len(pts), np.inf)
    for i in range(0, len(pts), 4000):
        p = pts[i:i + 4000, None, :]
        t = np.clip(((p - a) * d).sum(2) / L, 0, 1)
        proj = a + t[..., None] * d
        out[i:i + 4000] = np.sqrt(((p - proj) ** 2).sum(2)).min(1)
    return out


def label_points(mine_rings, coarse=2.0, fine=0.25):
    """mine_rings: list (per mine) of lists of rings, each an (N x 2) array. Returns [x, y] per mine."""
    segs_all = np.vstack([np.c_[r[:-1], r[1:]] for rings in mine_rings for r in rings])
    paths = [[Path(r) for r in rings] for rings in mine_rings]

    def inside(k, pts):
        m = np.zeros(len(pts), bool)
        for p in paths[k]:
            m ^= p.contains_points(pts)
        return m

    def candidates(k, x0, y0, x1, y1, step):
        gx, gy = np.meshgrid(np.arange(x0, x1, step), np.arange(y0, y1, step))
        pts = np.c_[gx.ravel(), gy.ravel()]
        pts = pts[inside(k, pts)]
        own = len(pts)
        for j in range(len(mine_rings)):          # prefer the part not shared with another mine
            if j != k and len(pts):
                keep = ~inside(j, pts)
                if keep.sum() > 0.2 * own:
                    pts = pts[keep]
        return pts

    out = []
    for k, rings in enumerate(mine_rings):
        allp = np.vstack(rings)
        (x0, y0), (x1, y1) = allp.min(0), allp.max(0)
        pad = 0.5 * max(x1 - x0, y1 - y0)
        near = ((segs_all[:, [0, 2]].max(1) > x0 - pad) & (segs_all[:, [0, 2]].min(1) < x1 + pad) &
                (segs_all[:, [1, 3]].max(1) > y0 - pad) & (segs_all[:, [1, 3]].min(1) < y1 + pad))
        segs = segs_all[near]
        pts = candidates(k, x0, y0, x1, y1, coarse)
        bx, by = pts[np.argmax(seg_dist(pts, segs))]
        pts = candidates(k, bx - coarse, by - coarse, bx + coarse, by + coarse, fine)
        if len(pts):
            bx, by = pts[np.argmax(seg_dist(pts, segs))]
        out.append([float(bx), float(by)])
    return out
