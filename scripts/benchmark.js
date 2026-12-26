// Compare the methods on a folder of images: node scripts/benchmark.js <folder> [k=5]
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { isMainThread, parentPort, Worker } from "node:worker_threads";

import sharp from "sharp";
import { valueFormatTableAsText } from "value-format-table";

import { extractMedianCut } from "../examples/median-cut.js";
import { bytesToLab, deltaE00, hexToLab } from "../src/color.js";
import { extractColors, readPixels } from "../src/extract.js";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
// Half of the cores, to keep the computer usable and timings stable.
const WORKER_COUNT = Math.max(1, availableParallelism() >> 1);
const SAMPLE_COUNT = 500;
const ACCENT_SHARES = [0.01, 0.02, 0.05];
// ΔE00 under which an accent counts as found.
const ACCENT_THRESHOLD = 10;
// Saturated colors outside of the HCD, which would otherwise match exactly.
const ACCENTS = [
  [225, 40, 60],
  [240, 140, 30],
  [235, 215, 50],
  [60, 185, 75],
  [30, 190, 190],
  [45, 90, 215],
  [150, 60, 200],
  [235, 80, 170],
];

const BASELINES = {
  "K-means Lab": {},
  "K-means++ Lab": { init: "kmeans++" },
  "K-means RGB": { space: "rgb" },
  "K-means++ RGB": { space: "rgb", init: "kmeans++" },
  Histogram: { method: "histogram" },
};
const METHODS = {
  ...Object.fromEntries(
    Object.entries(BASELINES).flatMap(([name, options]) => [
      [`${name} + HCD`, options],
      [name, { ...options, dictionary: null }],
    ]),
  ),
  "Median cut (MMCQ)": { extract: extractMedianCut },
};

const getMean = (values) =>
  values.reduce((total, value) => total + value, 0) / values.length;

const getDistance = (color, colors) =>
  Math.min(...colors.map((other) => deltaE00(color, other)));

// Extraction downscales further: decoding small keeps large photos fast.
async function readImage(path) {
  const { data, info } = await sharp(path)
    .rotate()
    .resize(256, 256, { fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function getSamples(image) {
  const pixels = readPixels(image, 128);
  const count = pixels.length / 3;
  return Array.from({ length: Math.min(SAMPLE_COUNT, count) }, (_, i) => {
    const index = Math.floor((i * count) / Math.min(SAMPLE_COUNT, count)) * 3;
    return bytesToLab(...pixels.subarray(index, index + 3));
  });
}

// Centered square covering a share of the image.
function addAccent({ data, width, height }, accent, share) {
  const accented = Uint8ClampedArray.from(data);
  const scale = Math.sqrt(share);
  const [w, h] = [Math.round(width * scale), Math.round(height * scale)];
  const [left, top] = [(width - w) >> 1, (height - h) >> 1];
  for (let y = top; y < top + h; y++) {
    for (let x = left; x < left + w; x++) {
      accented.set([...accent, 255], (y * width + x) * 4);
    }
  }
  return { data: accented, width, height };
}

function getPalette(image, { extract = extractColors, ...options }, k, seed) {
  return extract(image, { ...options, k, seed, weights: true }).map(
    ({ color }) => hexToLab(color),
  );
}

// Closest pair of colors.
const getSeparation = (palette) =>
  Math.min(
    ...palette
      .slice(1)
      .map((color, i) => getDistance(color, palette.slice(0, i + 1))),
  );

const getDifference = (palette1, palette2) =>
  getMean([
    ...palette1.map((color) => getDistance(color, palette2)),
    ...palette2.map((color) => getDistance(color, palette1)),
  ]);

function measure({ image, samples, accent, accented }, options, k) {
  const isSeeded = !options.extract && options.method !== "histogram";
  const seeds = isSeeded ? SEEDS : SEEDS.slice(0, 1);
  const start = performance.now();
  const palettes = seeds.map((seed) => getPalette(image, options, k, seed));
  const time = (performance.now() - start) / seeds.length;

  const found = accented.map((accentedImage) =>
    getMean(
      seeds.map((seed) => {
        const palette = getPalette(accentedImage, options, k, seed);
        return getDistance(accent, palette) < ACCENT_THRESHOLD ? 100 : 0;
      }),
    ),
  );

  return {
    colors: getMean(palettes.map((palette) => palette.length)),
    coverage: getMean(
      palettes.map((palette) =>
        getMean(samples.map((sample) => getDistance(sample, palette))),
      ),
    ),
    separation: getMean(palettes.map(getSeparation)),
    // Farthest palette color from any pixel.
    invented: getMean(
      palettes.map((palette) =>
        Math.max(...palette.map((color) => getDistance(color, samples))),
      ),
    ),
    "seed change": isSeeded
      ? getMean(
          palettes
            .slice(1)
            .map((palette, i) => getDifference(palette, palettes[i])),
        )
      : 0,
    ms: time,
    ...Object.fromEntries(
      ACCENT_SHARES.map((share, i) => [`${share * 100}% accent`, found[i]]),
    ),
  };
}

async function loadCase(path) {
  const image = await readImage(path);
  const samples = getSamples(image);
  const [accent] = ACCENTS.map((bytes) => ({
    bytes,
    distance: getDistance(bytesToLab(...bytes), samples),
  })).sort((a, b) => b.distance - a.distance);
  return {
    image,
    samples,
    accent: bytesToLab(...accent.bytes),
    accented: ACCENT_SHARES.map((share) =>
      addAccent(image, accent.bytes, share),
    ),
  };
}

async function measureFile({ path, k }) {
  const item = await loadCase(path);
  return Object.values(METHODS).map((options) => measure(item, options, k));
}

// Each worker takes the next file when it is done with one.
async function measureFiles(files, folder, k) {
  const queue = [...files];
  const results = [];
  const runWorker = async () => {
    const worker = new Worker(new URL(import.meta.url));
    while (queue.length) {
      const name = queue.shift();
      worker.postMessage({ path: join(folder, name), k });
      const [{ result, error }] = await once(worker, "message");
      if (error) console.warn(`Skipped ${name}: ${error}`);
      else results.push(result);
    }
    await worker.terminate();
  };
  await Promise.all(
    Array.from({ length: Math.min(WORKER_COUNT, files.length) }, runWorker),
  );
  return results;
}

async function main() {
  const [folder, kArgument = "5"] = process.argv.slice(2);
  const k = Number(kArgument);
  if (!folder || !Number.isInteger(k) || k < 2) {
    console.error("Usage: node scripts/benchmark.js <folder> [k=5], k from 2");
    process.exitCode = 1;
    return;
  }

  const entries = await readdir(folder, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
    .map((entry) => entry.name);
  const results = await measureFiles(files, folder, k);
  if (!results.length) {
    console.error(`No readable image in ${folder}`);
    process.exitCode = 1;
    return;
  }

  const rows = Object.keys(METHODS).map((method, i) => ({
    method,
    ...Object.fromEntries(
      Object.keys(results[0][i]).map((key) => [
        key,
        getMean(results.map((result) => result[i][key])).toFixed(1),
      ]),
    ),
  }));

  console.log(`${results.length} images, k = ${k}, ${SEEDS.length} seeds`);
  console.log("coverage, invented, seed change: ΔE00, lower is better");
  console.log("separation: ΔE00, higher is better. accents: % found");
  console.log(
    valueFormatTableAsText(rows, {
      columns: Object.keys(rows[0]).map((key) => ({
        align: key === "method" ? "left" : "right",
      })),
    }),
  );
}

if (isMainThread) {
  await main();
} else {
  parentPort.on("message", async (task) => {
    try {
      parentPort.postMessage({ result: await measureFile(task) });
    } catch (error) {
      parentPort.postMessage({ error: error.message });
    }
  });
}
