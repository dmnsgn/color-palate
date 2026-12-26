import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { deltaE00, hexToLab } from "../src/color.js";
import { bestMatch, buildDictionary, emd } from "../index.js";

const reference = JSON.parse(
  readFileSync(new URL("./fixtures/reference.json", import.meta.url)),
);

const palette = ["#070606", "#959273", "#CCD8B2", "#FBFBF8", "#6A8680"];

test("metrics are 100 for a permuted identical palette", () => {
  const shuffled = [...palette].reverse();
  assert.equal(bestMatch(palette, shuffled), 100);
  assert.equal(emd(palette, shuffled), 100);
});

test("bestMatch is the worst pair of the best permutation", () => {
  const [a, b, c] = ["#FF0000", "#00FF00", "#808080"].map(hexToLab);
  const score = (lab1, lab2) => 100 - deltaE00(lab1, lab2);
  const expected = Math.max(
    Math.min(score(a, c), score(b, a)),
    Math.min(score(a, a), score(b, c)),
  );
  assert.equal(
    bestMatch(["#FF0000", "#00FF00"], ["#808080", "#FF0000"]),
    expected,
  );
  assert.ok(Math.abs(bestMatch(["#000000"], ["#FFFFFF"])) < 1e-9);
});

test("bestMatch exhausts permutations", () => {
  const swapped = [palette[1], palette[0], ...palette.slice(2)];
  assert.equal(bestMatch(palette.slice(0, 2), swapped.slice(0, 2)), 100);
});

test("emd matches a scipy linear assignment", () => {
  for (const { a, b, similarity } of reference.emd) {
    assert.ok(Math.abs(emd(a, b) - similarity) < 1e-9);
  }
  assert.equal(emd(["#000000"], ["#FFFFFF"]), 0);
});

test("metrics reject palettes of different lengths", () => {
  assert.throws(() => bestMatch(palette, palette.slice(1)));
  assert.throws(() => emd(palette, palette.slice(1)));
});

test("buildDictionary follows the paper's greedy selection", () => {
  const colors = ["#000001", "#000002", "#000003", "#000004"];
  const responses = [
    [true, true, false, false],
    [true, true, false, true],
    [true, false, true, true],
    [false, false, true, true],
  ];
  // Marked most: 0 (3 times). Then its best co-occurrence: 1 (2 times), tied
  // with none. Then 1's remaining best: 3. Then what remains.
  assert.deepEqual(buildDictionary(responses, { colors, size: 4 }), [
    colors[0],
    colors[1],
    colors[3],
    colors[2],
  ]);
  assert.equal(buildDictionary(responses, { colors, size: 2 }).length, 2);
});
