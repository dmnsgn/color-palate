# color-palate

[![npm version](https://img.shields.io/npm/v/color-palate)](https://www.npmjs.com/package/color-palate)
[![stability-stable](https://img.shields.io/badge/stability-stable-green.svg)](https://www.npmjs.com/package/color-palate)
[![npm minzipped size](https://img.shields.io/bundlephobia/minzip/color-palate)](https://bundlephobia.com/package/color-palate)
[![dependencies](https://img.shields.io/librariesio/release/npm/color-palate)](https://github.com/dmnsgn/color-palate/blob/main/package.json)
[![types](https://img.shields.io/npm/types/color-palate)](https://github.com/microsoft/TypeScript)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-fa6673.svg)](https://conventionalcommits.org)
[![styled with prettier](https://img.shields.io/badge/styled_with-Prettier-f8bc45.svg?logo=prettier)](https://github.com/prettier/prettier)
[![linted with eslint](https://img.shields.io/badge/linted_with-ES_Lint-4B32C3.svg?logo=eslint)](https://github.com/eslint/eslint)
[![license](https://img.shields.io/github/license/dmnsgn/color-palate)](https://github.com/dmnsgn/color-palate/blob/main/LICENSE.md)

A sommelier's eye for color. Perception-based dominant color palette extraction using a Human Color Dictionary (HCD).

Dominant color extraction often returns near-duplicates: a forest photo gives five greens. To make that less likely, color-palate starts its search from the HCD: 64 colors that people picked as clearly different from each other. The palette is still averaged from the image's own pixels, not picked from those 64 colors.

JavaScript implementation of Shyndali et al., [From Perception to Pixels: Human-Derived Visually Distinct Colors for Improved Dominant Color Extraction](https://arxiv.org/abs/2610.32473). See [PAPER.md](https://github.com/dmnsgn/color-palate/blob/main/PAPER.md) for sources, assumptions, validation and benchmark.

[![paypal](https://img.shields.io/badge/donate-paypal-informational?logo=paypal)](https://paypal.me/dmnsgn)
[![coinbase](https://img.shields.io/badge/donate-coinbase-informational?logo=coinbase)](https://commerce.coinbase.com/checkout/56cbdf28-e323-48d8-9c98-7019e72c97f3)
[![twitter](https://img.shields.io/twitter/follow/dmnsgn?style=social)](https://twitter.com/dmnsgn)
[![bluesky](https://img.shields.io/badge/-blue?logo=bluesky&label=Follow%20%40dmnsgn.me&style=social)](https://bsky.app/profile/dmnsgn.me)

[![color-palate screenshot](https://raw.githubusercontent.com/dmnsgn/color-palate/main/screenshot.png)](https://dmnsgn.github.io/color-palate/)

## Installation

```bash
npm install color-palate
```

## Features

| Options                                 | Best for                                   |
| --------------------------------------- | ------------------------------------------ |
| Defaults: k-means in Lab with the HCD   | Most images                                |
| `init: "kmeans++"`                      | Small accents                              |
| `dictionary: null, init: "kmeans++"`    | Getting exactly `k` colors, when available |
| `method: "histogram", dictionary: null` | Speed over accuracy                        |
| `space: "rgb"`                          | Matching tools that cluster in RGB         |

- Colors are sorted by share of the image, most frequent first.
- The same image, options and `seed` always give the same palette.
- Palettes can hold fewer than `k` colors, mostly with the dictionary.
- Images are downscaled to 128 pixels on their longest side, which can blend small details. Raise `size` to keep more of them. `size: null` keeps all pixels but is slow: about 1s for a 1 megapixel photo and 18s for 12 megapixels with k-means, instead of under 0.2s.
- Fully transparent pixels are ignored.
- Histograms miss most accents under 5% of the image. With the dictionary, they can return colors that are far from any in the image.

## Usage

```js
import extractColors from "color-palate";

const image = context.getImageData(0, 0, width, height);

extractColors(image);
// ["#165F6F", "#1F7113", ...]

// More colors, with their share of the image
extractColors(image, { k: 9, weights: true });
// [{ color: "#165F6F", weight: 0.357 }, ...]

// Better at finding small accents
extractColors(image, { init: "kmeans++" });

// Fastest
extractColors(image, { method: "histogram", dictionary: null });
```

## API

<!-- api-start -->

<a name="module_colorPalate"></a>

## colorPalate

- [colorPalate](#module_colorPalate)
  - _static_
    - [.STIMULI](#module_colorPalate.STIMULI) : <code>Array.&lt;string&gt;</code>
    - [.HCD](#module_colorPalate.HCD) : <code>Array.&lt;string&gt;</code>
    - [.deltaE00(lab1, lab2)](#module_colorPalate.deltaE00) ⇒ <code>number</code>
    - [.buildDictionary(responses, [options])](#module_colorPalate.buildDictionary) ⇒ <code>Array.&lt;string&gt;</code>
    - [.default(image, [options])](#module_colorPalate.default) ⇒ <code>Array.&lt;string&gt;</code> \| [<code>Array.&lt;WeightedColor&gt;</code>](#module_colorPalate..WeightedColor)
    - [.bestMatch(palette1, palette2)](#module_colorPalate.bestMatch) ⇒ <code>number</code>
    - [.emd(palette1, palette2)](#module_colorPalate.emd) ⇒ <code>number</code>
  - _inner_
    - [~Lab](#module_colorPalate..Lab) : <code>Array.&lt;number&gt;</code>
    - [~ImageLike](#module_colorPalate..ImageLike) : <code>object</code>
    - [~ExtractColorsOptions](#module_colorPalate..ExtractColorsOptions) : <code>object</code>
    - [~WeightedColor](#module_colorPalate..WeightedColor) : <code>object</code>

<a name="module_colorPalate.STIMULI"></a>

### colorPalate.STIMULI : <code>Array.&lt;string&gt;</code>

The 120 stimuli of Shyndali et al. (Fig. 2a), from Muratbekova and Shamoi
(2024): 8 hues, 3 saturations, 5 intensities.

**Kind**: static constant of [<code>colorPalate</code>](#module_colorPalate)
<a name="module_colorPalate.HCD"></a>

### colorPalate.HCD : <code>Array.&lt;string&gt;</code>

The 64 color Human Color Dictionary of Shyndali et al. (Fig. 7a).

**Kind**: static constant of [<code>colorPalate</code>](#module_colorPalate)
<a name="module_colorPalate.deltaE00"></a>

### colorPalate.deltaE00(lab1, lab2) ⇒ <code>number</code>

Compute the CIEDE2000 color difference with kL = kC = kH = 1.

**Kind**: static method of [<code>colorPalate</code>](#module_colorPalate)
**See**: [https://doi.org/10.1002/col.20070](https://doi.org/10.1002/col.20070)

| Param | Type                                         |
| ----- | -------------------------------------------- |
| lab1  | [<code>Lab</code>](#module_colorPalate..Lab) |
| lab2  | [<code>Lab</code>](#module_colorPalate..Lab) |

<a name="module_colorPalate.buildDictionary"></a>

### colorPalate.buildDictionary(responses, [options]) ⇒ <code>Array.&lt;string&gt;</code>

Build a color dictionary from a perceptual experiment with the greedy
co-occurrence selection of Shyndali et al.

**Kind**: static method of [<code>colorPalate</code>](#module_colorPalate)

| Param            | Type                                             | Default              | Description                                                                |
| ---------------- | ------------------------------------------------ | -------------------- | -------------------------------------------------------------------------- |
| responses        | <code>Array.&lt;Array.&lt;boolean&gt;&gt;</code> |                      | One row per participant, one column per color: true when marked as unique. |
| [options]        | <code>object</code>                              |                      |                                                                            |
| [options.size]   | <code>number</code>                              | <code>64</code>      | Dictionary size.                                                           |
| [options.colors] | <code>Array.&lt;string&gt;</code>                | <code>STIMULI</code> | Colors matching the responses columns.                                     |

<a name="module_colorPalate.default"></a>

### colorPalate.default(image, [options]) ⇒ <code>Array.&lt;string&gt;</code> \| [<code>Array.&lt;WeightedColor&gt;</code>](#module_colorPalate..WeightedColor)

Extract dominant colors from an image, most frequent first. Fewer than `k`
colors are returned when the image doesn't hold enough.

**Kind**: static method of [<code>colorPalate</code>](#module_colorPalate)
**Returns**: <code>Array.&lt;string&gt;</code> \| [<code>Array.&lt;WeightedColor&gt;</code>](#module_colorPalate..WeightedColor) - Hex colors, or weighted colors with
`weights`.
**See**: [https://arxiv.org/abs/2610.32473](https://arxiv.org/abs/2610.32473)

| Param     | Type                                                                           |
| --------- | ------------------------------------------------------------------------------ |
| image     | [<code>ImageLike</code>](#module_colorPalate..ImageLike)                       |
| [options] | [<code>ExtractColorsOptions</code>](#module_colorPalate..ExtractColorsOptions) |

<a name="module_colorPalate.bestMatch"></a>

### colorPalate.bestMatch(palette1, palette2) ⇒ <code>number</code>

Compute the Best-Match (Optimal Palette Matching) similarity of two palettes:
the score of their worst color pair under the best permutation. Runs in
O(k!).

**Kind**: static method of [<code>colorPalate</code>](#module_colorPalate)
**Returns**: <code>number</code> - Percentage, higher is more similar.

| Param    | Type                              | Description                |
| -------- | --------------------------------- | -------------------------- |
| palette1 | <code>Array.&lt;string&gt;</code> |                            |
| palette2 | <code>Array.&lt;string&gt;</code> | Same length as `palette1`. |

<a name="module_colorPalate.emd"></a>

### colorPalate.emd(palette1, palette2) ⇒ <code>number</code>

Compute the Earth Mover's Distance similarity of two palettes. Runs in O(k!).

**Kind**: static method of [<code>colorPalate</code>](#module_colorPalate)
**Returns**: <code>number</code> - Percentage, higher is more similar.

| Param    | Type                              | Description                |
| -------- | --------------------------------- | -------------------------- |
| palette1 | <code>Array.&lt;string&gt;</code> |                            |
| palette2 | <code>Array.&lt;string&gt;</code> | Same length as `palette1`. |

<a name="module_colorPalate..Lab"></a>

### colorPalate~Lab : <code>Array.&lt;number&gt;</code>

CIELAB D65 as [L, a, b] in CIE units: 0 <= L <= 100.

**Kind**: inner typedef of [<code>colorPalate</code>](#module_colorPalate)
<a name="module_colorPalate..ImageLike"></a>

### colorPalate~ImageLike : <code>object</code>

**Kind**: inner typedef of [<code>colorPalate</code>](#module_colorPalate)
**Properties**

| Name   | Type                                                      | Description          |
| ------ | --------------------------------------------------------- | -------------------- |
| data   | <code>Uint8Array</code> \| <code>Uint8ClampedArray</code> | RGBA bytes, in sRGB. |
| width  | <code>number</code>                                       |                      |
| height | <code>number</code>                                       |                      |

<a name="module_colorPalate..ExtractColorsOptions"></a>

### colorPalate~ExtractColorsOptions : <code>object</code>

**Kind**: inner typedef of [<code>colorPalate</code>](#module_colorPalate)
**Properties**

| Name            | Type                                                                  | Default                         | Description                                            |
| --------------- | --------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------ |
| [k]             | <code>number</code>                                                   | <code>5</code>                  | Number of colors.                                      |
| [method]        | <code>&quot;kmeans&quot;</code> \| <code>&quot;histogram&quot;</code> | <code>&quot;kmeans&quot;</code> |                                                        |
| [space]         | <code>&quot;lab&quot;</code> \| <code>&quot;rgb&quot;</code>          | <code>&quot;lab&quot;</code>    | Clustering space for k-means.                          |
| [init]          | <code>&quot;random&quot;</code> \| <code>&quot;kmeans++&quot;</code>  | <code>&quot;random&quot;</code> | Centroids initialization for k-means.                  |
| [dictionary]    | <code>Array.&lt;string&gt;</code> \| <code>null</code>                | <code>HCD</code>                | Colors to map to. `null` runs the unmodified baseline. |
| [bins]          | <code>number</code>                                                   | <code>8</code>                  | Histogram bins per channel.                            |
| [size]          | <code>number</code> \| <code>null</code>                              | <code>128</code>                | Longest side to downscale to. `null` keeps all pixels. |
| [maxIterations] | <code>number</code>                                                   | <code>300</code>                | K-means iterations limit.                              |
| [seed]          | <code>number</code>                                                   | <code>1</code>                  | Random seed.                                           |
| [weights]       | <code>boolean</code>                                                  | <code>false</code>              | Return colors with their share of the image.           |

<a name="module_colorPalate..WeightedColor"></a>

### colorPalate~WeightedColor : <code>object</code>

**Kind**: inner typedef of [<code>colorPalate</code>](#module_colorPalate)
**Properties**

| Name   | Type                | Description                                                                                                               |
| ------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| color  | <code>string</code> | Hex color.                                                                                                                |
| weight | <code>number</code> | Share of the non-transparent pixels, between 0 and 1. Sums to less than 1 when a histogram has more than `k` bins filled. |

<!-- api-end -->

## License

MIT. See [license file](https://github.com/dmnsgn/color-palate/blob/main/LICENSE.md).
