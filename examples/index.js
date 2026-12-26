import extractColors from "color-palate";
import { Pane } from "tweakpane";

import { extractMedianCut } from "./median-cut.js";
import { drawStillLife } from "./render.js";

// Best first, after Table 3 of the paper. Both groups have the same order, to
// match each method with its unmodified baseline. K-means++ Lab is an addition,
// for small accents. Median cut is an extra reference, as the most common method
// in JavaScript.
const GROUPS = [
  [
    "color-palate with Human Color Dictionary:",
    [
      ["K-means Lab + HCD", {}],
      ["K-means++ Lab + HCD", { init: "kmeans++" }],
      ["K-means RGB + HCD", { space: "rgb" }],
      ["K-means++ RGB + HCD", { space: "rgb", init: "kmeans++" }],
      ["Histogram + HCD", { method: "histogram" }],
    ],
  ],
  [
    "Compared to:",
    [
      ["K-means Lab", { dictionary: null }],
      ["K-means++ Lab", { dictionary: null, init: "kmeans++" }],
      ["K-means RGB", { dictionary: null, space: "rgb" }],
      ["K-means++ RGB", { dictionary: null, space: "rgb", init: "kmeans++" }],
      ["Histogram", { method: "histogram", dictionary: null }],
      ["Median cut (MMCQ)", { extract: extractMedianCut }],
    ],
  ],
];

// Below the labels' 0.1% precision: k-means weights sum to 1 up to rounding.
const MIN_OTHER = 0.0005;

const CONFIG = {
  k: 9,
};

const canvas = document.querySelector(".Dropzone-canvas");
const context = canvas.getContext("2d", { willReadFrequently: true });
const groups = document.querySelector(".Demo-groups");
const dropzone = document.querySelector(".Dropzone");
const file = Object.assign(document.createElement("input"), {
  type: "file",
  accept: "image/*",
});

// Hex and share sit under their color, truncated when the swatch is too narrow.
function createSwatch(color, weight) {
  const text = `${color ?? "other"}\n${(weight * 100).toFixed(1)}%`;
  const swatch = document.createElement("div");
  swatch.className = "Swatch";
  swatch.title = text.replace("\n", " ");
  // Flex factors summing below 1 would leave the row unfilled.
  swatch.style.flexGrow = weight * 100;
  const fill = document.createElement("div");
  if (color) {
    fill.className = "Swatch-color";
    fill.style.background = color;
  } else {
    fill.className = "Swatch-color Swatch-color--other";
  }
  const label = document.createElement("div");
  label.className = "Swatch-label";
  label.textContent = text;
  swatch.append(fill, label);
  return swatch;
}

function createVariant(image, name, { extract = extractColors, ...options }) {
  const palette = extract(image, { ...options, k: CONFIG.k, weights: true });

  // Histograms leave out pixels beyond their top bins.
  const other = 1 - palette.reduce((total, { weight }) => total + weight, 0);
  const hasOther = other >= MIN_OTHER;

  const row = document.createElement("div");
  row.className = "Variant";
  const label = document.createElement("span");
  label.textContent = name;
  const swatches = document.createElement("div");
  swatches.className = "Variant-palette";
  swatches.append(
    ...palette.map(({ color, weight }) => createSwatch(color, weight)),
  );
  if (hasOther) swatches.append(createSwatch(null, other));
  row.append(label, swatches);
  return row;
}

function render() {
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  groups.replaceChildren(
    ...GROUPS.map(([title, variants]) => {
      const group = document.createElement("section");
      group.className = "Group";
      const heading = document.createElement("h2");
      heading.className = "Group-title";
      heading.textContent = title;
      group.append(
        heading,
        ...variants.map(([name, options]) =>
          createVariant(image, name, options),
        ),
      );
      return group;
    }),
  );
}

function reset() {
  file.value = "";
  drawStillLife(context);
  render();
}

async function load(image) {
  if (!image) return;
  const bitmap = await createImageBitmap(image);
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  context.drawImage(bitmap, 0, 0);
  render();
}

file.addEventListener("change", () => load(file.files[0]));

dropzone.addEventListener("dragover", (event) => event.preventDefault());
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  load(event.dataTransfer.files[0]);
});

const pane = new Pane();
pane.addBinding(CONFIG, "k", { min: 1, max: 16, step: 1 }).on("change", render);
pane.addButton({ title: "Load image" }).on("click", () => file.click());
pane.addButton({ title: "Reset" }).on("click", reset);

reset();
