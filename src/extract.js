/**
 * @module colorPalate
 * @ignore
 */

import fmix from "fmix";
import { init as initialization, KMeans } from "k-clustering";

import {
  bytesToHex,
  bytesToLab,
  createNearest,
  hexToBytes,
  hexToLab,
  labToHex,
} from "./color.js";
import { HCD } from "./dictionary.js";

const { kMeansPlusPlus, randomPoints } = initialization;

// Math.random can't be seeded, and palettes must be reproducible.
function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    // The golden ratio step decorrelates the hashes of consecutive states.
    state = (state + 0x9e_37_79_b9) >>> 0;
    return fmix(state) / 4_294_967_296;
  };
}

/**
 * Read the RGB bytes of an image without its fully transparent pixels,
 * downscaled with a box filter.
 *
 * @private
 * @param {ImageLike} image
 * @param {number | null} [size] Longest side to downscale to. Keeps all pixels
 *   when omitted.
 * @returns {Uint8Array}
 */
export function readPixels({ data, width, height }, size) {
  const scale = size ? Math.min(1, size / Math.max(width, height)) : 1;
  const outWidth = Math.max(1, Math.round(width * scale));
  const outHeight = Math.max(1, Math.round(height * scale));
  const cells = new Float64Array(outWidth * outHeight * 4);

  for (let y = 0; y < height; y++) {
    const cellY = Math.floor((y * outHeight) / height);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] === 0) continue;
      const cell = (cellY * outWidth + Math.floor((x * outWidth) / width)) * 4;
      cells[cell] += data[i];
      cells[cell + 1] += data[i + 1];
      cells[cell + 2] += data[i + 2];
      cells[cell + 3]++;
    }
  }

  const pixels = [];
  for (let i = 0; i < cells.length; i += 4) {
    const count = cells[i + 3];
    if (!count) continue;
    pixels.push(
      Math.round(cells[i] / count),
      Math.round(cells[i + 1] / count),
      Math.round(cells[i + 2] / count),
    );
  }
  return Uint8Array.from(pixels);
}

function toPoints(pixels, space) {
  if (space === "rgb") return Float64Array.from(pixels);
  const points = new Float64Array(pixels.length);
  const lab = [];
  for (let i = 0; i < pixels.length; i += 3) {
    bytesToLab(pixels[i], pixels[i + 1], pixels[i + 2], lab);
    points.set(lab.slice(0, 3), i);
  }
  return points;
}

function mapSeeds(seeds, pixels, count, k, nearest, random) {
  const nearestTo = (i) =>
    nearest(pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]);
  const distinct = new Set(seeds.map(nearestTo));

  // Draw without replacement: pixels can reach fewer than k dictionary
  // entries, where the paper's redraw never ends.
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i >= 0 && distinct.size < k; i--) {
    const j = Math.floor(random() * (i + 1));
    const picked = order[j];
    order[j] = order[i];
    order[i] = picked;
    distinct.add(nearestTo(picked));
  }
  return [...distinct];
}

function extractKmeans(
  pixels,
  { k, space, init, dictionary, nearest, maxIterations, random },
) {
  const points = toPoints(pixels, space);
  const count = pixels.length / 3;
  const seedCount = Math.min(k, count);
  const seeds = [
    ...(init === "kmeans++"
      ? // Single candidate per seed, as in the paper.
        kMeansPlusPlus(points, seedCount, { random, localTrials: 1 })
      : randomPoints(points, seedCount, { random })),
  ];

  const toCentroid = space === "rgb" ? hexToBytes : hexToLab;
  const seedCentroids = Float64Array.from(
    dictionary
      ? mapSeeds(seeds, pixels, count, seedCount, nearest, random).flatMap(
          (index) => toCentroid(dictionary[index]).slice(0, 3),
        )
      : seeds.flatMap((i) => [...points.subarray(i * 3, i * 3 + 3)]),
  );

  // The default tolerance stops before labels settle.
  const { centroids, sizes } = new KMeans({
    k: seedCentroids.length / 3,
    maxIterations,
    tolerance: 0,
  }).fit(points, { centroids: seedCentroids });
  const toHex = (c) => {
    const centroid = centroids.subarray(c * 3, c * 3 + 3);
    return space === "rgb" ? bytesToHex(...centroid) : labToHex(centroid);
  };
  return [...sizes.keys()]
    .filter((c) => sizes[c] > 0)
    .sort((a, b) => sizes[b] - sizes[a])
    .map((c) => ({ color: toHex(c), weight: sizes[c] / count }));
}

function extractHistogram(pixels, { k, dictionary, nearest, bins }) {
  const binWidth = 256 / bins;
  const counts = new Uint32Array(bins ** 3);
  const toBin = (value) => Math.floor(value / binWidth);
  const count = pixels.length / 3;

  for (let i = 0; i < pixels.length; i += 3) {
    let [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    if (dictionary) [r, g, b] = hexToBytes(dictionary[nearest(r, g, b)]);
    counts[(toBin(r) * bins + toBin(g)) * bins + toBin(b)]++;
  }

  // Bin centers rather than dictionary colors, as in eq. 2 and Fig. 10b.
  const toCenter = (bin) => (bin + 0.5) * binWidth;
  return [...counts.keys()]
    .filter((bin) => counts[bin] > 0)
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, k)
    .map((bin) => ({
      color: bytesToHex(
        toCenter(Math.floor(bin / bins ** 2)),
        toCenter(Math.floor(bin / bins) % bins),
        toCenter(bin % bins),
      ),
      weight: counts[bin] / count,
    }));
}

/**
 * @typedef {object} ImageLike
 * @property {Uint8Array | Uint8ClampedArray} data RGBA bytes, in sRGB.
 * @property {number} width
 * @property {number} height
 */

/**
 * @typedef {object} ExtractColorsOptions
 * @property {number} [k=5] Number of colors.
 * @property {"kmeans" | "histogram"} [method="kmeans"]
 * @property {"lab" | "rgb"} [space="lab"] Clustering space for k-means.
 * @property {"random" | "kmeans++"} [init="random"] Centroids initialization
 *   for k-means.
 * @property {string[] | null} [dictionary=HCD] Colors to map to. `null` runs
 *   the unmodified baseline.
 * @property {number} [bins=8] Histogram bins per channel.
 * @property {number | null} [size=128] Longest side to downscale to. `null`
 *   keeps all pixels.
 * @property {number} [maxIterations=300] K-means iterations limit.
 * @property {number} [seed=1] Random seed.
 * @property {boolean} [weights=false] Return colors with their share of the
 *   image.
 */

/**
 * @typedef {object} WeightedColor
 * @property {string} color Hex color.
 * @property {number} weight Share of the non-transparent pixels, between 0 and
 *
 *   1. Sums to less than 1 when a histogram has more than `k` bins filled.
 */

/**
 * Extract dominant colors from an image, most frequent first. Fewer than `k`
 * colors are returned when the image doesn't hold enough.
 *
 * @param {ImageLike} image
 * @param {ExtractColorsOptions} [options]
 * @returns {string[] | WeightedColor[]} Hex colors, or weighted colors with
 *   `weights`.
 * @alias module:colorPalate.default
 * @see {@link https://arxiv.org/abs/2610.32473}
 */
export function extractColors(
  image,
  {
    k = 5,
    method = "kmeans",
    space = "lab",
    init = "random",
    dictionary = HCD,
    bins = 8,
    size = 128,
    maxIterations = 300,
    seed = 1,
    weights = false,
  } = {},
) {
  const pixels = readPixels(image, size);
  if (!pixels.length) return [];

  const nearest = dictionary ? createNearest(dictionary) : null;
  const palette =
    method === "histogram"
      ? extractHistogram(pixels, { k, dictionary, nearest, bins })
      : extractKmeans(pixels, {
          k,
          space,
          init,
          dictionary,
          nearest,
          maxIterations,
          random: createRandom(seed),
        });
  return weights ? palette : palette.map(({ color }) => color);
}
