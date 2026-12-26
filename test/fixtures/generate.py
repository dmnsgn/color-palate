"""Generate reference values from the libraries the paper most likely used.

Usage: python generate.py
Requires: numpy, scikit-image, scikit-learn, scipy
"""

import json
import pathlib

import numpy as np
from scipy.optimize import linear_sum_assignment
from skimage.color import deltaE_ciede2000, rgb2lab
from sklearn.cluster import KMeans

HERE = pathlib.Path(__file__).parent
rng = np.random.default_rng(1)


def hex_of(rgb):
    return "#%02X%02X%02X" % tuple(int(v) for v in rgb)


def lab_of(bytes_):
    return rgb2lab((np.asarray(bytes_) / 255).reshape(-1, 1, 3)).reshape(-1, 3)


# Lab and deltaE
colors = rng.integers(0, 256, (200, 3))
labs = lab_of(colors)
pairs = labs[np.arange(100)], labs[np.arange(100, 200)]
delta = deltaE_ciede2000(*pairs)

# K-means with fixed seeds, so results only depend on Lloyd iterations
kmeans = []
for space in ("rgb", "lab"):
    for case in range(5):
        centers = rng.integers(20, 236, (5, 3))
        pixels = np.clip(
            centers[rng.integers(0, 5, 400)] + rng.normal(0, 18, (400, 3)), 0, 255
        ).round()
        points = pixels if space == "rgb" else lab_of(pixels)
        init = points[rng.choice(400, 5, replace=False)]
        model = KMeans(
            5, init=init, n_init=1, algorithm="lloyd", tol=0, max_iter=300
        ).fit(points)
        kmeans.append(
            {
                "space": space,
                "pixels": pixels.astype(int).tolist(),
                "init": init.tolist(),
                "centers": model.cluster_centers_.tolist(),
                "sizes": np.bincount(model.labels_, minlength=5).tolist(),
            }
        )

# Assignment-based EMD
emd = []
for case in range(20):
    a, b = rng.integers(0, 256, (2, 5, 3))
    cost = np.linalg.norm((a[:, None] - b[None]) / 255, axis=2)
    rows, columns = linear_sum_assignment(cost)
    emd.append(
        {
            "a": [hex_of(c) for c in a],
            "b": [hex_of(c) for c in b],
            "similarity": 100 * (1 - cost[rows, columns].mean() / np.sqrt(3)),
        }
    )

(HERE / "reference.json").write_text(
    json.dumps(
        {
            "colors": colors.tolist(),
            "labs": labs.tolist(),
            "deltaE": delta.tolist(),
            "kmeans": kmeans,
            "emd": emd,
        }
    )
)
