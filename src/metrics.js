/**
 * @module colorPalate
 * @ignore
 */

import { deltaE00, hexToBytes, hexToLab } from "./color.js";

const RGB_DIAGONAL = Math.sqrt(3);

function* permutations(items, length = items.length) {
  // Heap's algorithm: the same array is yielded each time, reordered in place.
  if (length <= 1) {
    yield items;
    return;
  }
  for (let i = 0; i < length; i++) {
    yield* permutations(items, length - 1);
    const swap = length % 2 ? 0 : i;
    const last = items[length - 1];
    items[length - 1] = items[swap];
    items[swap] = last;
  }
}

function bestAssignment(palette1, palette2, similarity, aggregate) {
  if (palette1.length !== palette2.length) {
    throw new Error("Palettes must have the same length.");
  }
  const scores = palette1.map((color1) =>
    palette2.map((color2) => similarity(color1, color2)),
  );

  // Palettes are small enough to enumerate, and Hungarian solvers would only
  // cover EMD: Best-Match is a bottleneck assignment.
  let best = -Infinity;
  for (const permutation of permutations([...palette2.keys()])) {
    const pairs = permutation.map((j, i) => scores[i][j]);
    best = Math.max(best, aggregate(pairs));
  }
  return best;
}

/**
 * Compute the Best-Match (Optimal Palette Matching) similarity of two palettes:
 * the score of their worst color pair under the best permutation. Runs in
 * O(k!).
 *
 * @param {string[]} palette1
 * @param {string[]} palette2 Same length as `palette1`.
 * @returns {number} Percentage, higher is more similar.
 */
export function bestMatch(palette1, palette2) {
  return bestAssignment(
    palette1.map(hexToLab),
    palette2.map(hexToLab),
    (lab1, lab2) => 100 * Math.max(0, 1 - deltaE00(lab1, lab2) / 100),
    (pairs) => Math.min(...pairs),
  );
}

/**
 * Compute the Earth Mover's Distance similarity of two palettes. Runs in O(k!).
 *
 * @param {string[]} palette1
 * @param {string[]} palette2 Same length as `palette1`.
 * @returns {number} Percentage, higher is more similar.
 */
export function emd(palette1, palette2) {
  // The paper doesn't define its ground distance. Following its citation of
  // Weller and Westneat (2019): uniform weights, RGB distance over the unit
  // cube diagonal. With uniform weights, EMD is the minimum assignment cost.
  return bestAssignment(
    palette1.map(hexToBytes),
    palette2.map(hexToBytes),
    (color1, color2) => {
      const distance = Math.hypot(
        (color1[0] - color2[0]) / 255,
        (color1[1] - color2[1]) / 255,
        (color1[2] - color2[2]) / 255,
      );
      return 100 * (1 - distance / RGB_DIAGONAL);
    },
    (pairs) => pairs.reduce((sum, pair) => sum + pair, 0) / pairs.length,
  );
}
