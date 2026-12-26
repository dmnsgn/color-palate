import quantize from "@lokesh.dhakar/quantize";

import { bytesToHex } from "../src/color.js";
import { readPixels } from "../src/extract.js";

export function extractMedianCut(image, { k }) {
  const bytes = readPixels(image, 128);
  const pixels = Array.from({ length: bytes.length / 3 }, (_, i) => [
    ...bytes.subarray(i * 3, i * 3 + 3),
  ]);
  const colorMap = quantize(pixels, k);
  if (!colorMap) return [];

  const counts = new Map();
  for (const pixel of pixels) {
    // Not `map`, which throws on an undeclared variable in strict mode. Images
    // of k colors or fewer are returned as they are, without `nearest`.
    const color = bytesToHex(...(colorMap.nearest?.(pixel) ?? pixel));
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  return [...counts]
    .map(([color, count]) => ({ color, weight: count / pixels.length }))
    .sort((a, b) => b.weight - a.weight);
}
