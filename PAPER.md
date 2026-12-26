# Paper

color-palate implements Shyndali et al., [From Perception to Pixels: Human-Derived Visually Distinct Colors for Improved Dominant Color Extraction](https://arxiv.org/abs/2610.32473). No code or data was published with the paper: this is an independent implementation.

## Implementation

| Paper                                    | Implementation        |
| ---------------------------------------- | --------------------- |
| Greedy dictionary selection (5.1.1)      | `buildDictionary`     |
| 64 color dictionary (Fig. 7a)            | `HCD`                 |
| 120 stimuli (Fig. 2a)                    | `STIMULI`             |
| K-means, seeds mapped to the HCD (3.5)   | `method: "kmeans"`    |
| Histogram on the mapped image (3.3, 3.5) | `method: "histogram"` |
| CIEDE2000 (3.4)                          | `deltaE00`            |
| Best-Match / OPM (eq. 4, 5)              | `bestMatch`           |
| EMD (5.1.3)                              | `emd`                 |

Sources: [Sharma et al. (2005)](https://doi.org/10.1002/col.20070) for CIEDE2000, Arthur and Vassilvitskii (2007) for k-means++, [Weller and Westneat (2019)](https://doi.org/10.7717/peerj.6398) for EMD, [Muratbekova and Shamoi (2024)](https://arxiv.org/abs/2311.18518) for the stimuli.

### Recovered data

The paper only publishes its colors as figures, in macOS screenshots tagged with a display profile. `HCD` and `STIMULI` are read through that ICC profile by `scripts/extract-dictionary.js`.

- One Table 2 color is off by two levels (ΔE00 0.67) and uses the printed value. Other swatches can carry a similar error.
- Table 2 prints `#FF6D25` where Fig. 7a has `#FE4A19`. Fig. 7a is kept, as it matches Fig. 10b.

### Assumptions and differences

The paper doesn't specify these:

- `emd` ground distance: uniform weights, RGB Euclidean distance normalized by √3, after Weller and Westneat (2019). Absolute values may not compare to Table 3.
- Resize target: `size` defaults to 128. Fig. 10b is reproduced at every size tested, Fig. 10a at most of them: its fifth and sixth colors are nearly tied.
- CIELAB white point: D65, as in scikit-image. Table 2 discriminates against D50.
- Empty clusters move to the farthest pixel, as in scikit-learn.
- Weights: Fig. 13 shows proportions without defining them. `weights` is the share of pixels of each cluster or bin, measured after the `size` downscale.

Unlike the paper's loop, which wouldn't terminate, dictionary seeding ends with fewer than `k` colors when pixels reach fewer than `k` dictionary entries.

## Reproducing the paper

```js
import extractColors from "color-palate";

// Best configuration: k-means in Lab, random seeds mapped to the HCD
extractColors(image);

// Histogram mapped to the HCD
extractColors(image, { method: "histogram" });

// Unmodified baselines
extractColors(image, { dictionary: null, space: "rgb", init: "kmeans++" });
extractColors(image, { method: "histogram", dictionary: null });
```

## Validation

- `deltaE00`: all 34 pairs of Sharma et al. (2005), to 4 decimals, and scikit-image.
- `kmeans`: k-clustering `KMeans` against scikit-learn Lloyd iterations from identical seeds, in RGB and Lab.
- `emd`: SciPy linear assignment.
- Dictionary mapping: Table 2 trace. 4 of 5 mappings match. `#520805` is a 0.05 ΔE00 near-tie going the other way, in scikit-image too.
- Histogram: both palettes of Fig. 10, from the paper's image.

As figures aren't redistributed, the histogram test and `scripts/extract-dictionary.js` need `berries_example_1.png`, `exp_des_hp_a.png` and `exp_des_dataset_a.png` from the [arXiv source](https://arxiv.org/e-print/2610.32473) in `test/fixtures/figures/`.

The 4,562 image dataset of Table 3 isn't public, so its scores are not reproduced.

## Benchmark

Compare the methods on a folder of images (JPEG, PNG, WebP, AVIF or TIFF):

```bash
node scripts/benchmark.js path/to/folder 5 # k
```

It measures the palettes, not which ones people prefer. Accents are saturated squares added to the images.

On 28 photos and 19 graphics from Apple's wallpapers, at `k` 5 and 9:

- With k-means, the options barely change how closely the palette covers the image. They change which small colors are found, how distinct the colors are and how much the palette depends on `seed`.
- The dictionary helps most with random seeds: k-means++ already spreads them.
