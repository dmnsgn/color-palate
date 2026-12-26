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

Auto-generated API content.

<!-- api-end -->

## License

MIT. See [license file](https://github.com/dmnsgn/color-palate/blob/main/LICENSE.md).
