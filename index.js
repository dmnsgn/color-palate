/** @module colorPalate */

export { extractColors as default } from "./src/extract.js";

export { deltaE00 } from "./src/color.js";
export { buildDictionary, HCD, STIMULI } from "./src/dictionary.js";
export { bestMatch, emd } from "./src/metrics.js";
