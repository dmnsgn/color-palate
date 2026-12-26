import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { bytesToLab, createNearest, deltaE00, hexToLab } from "../src/color.js";
import { HCD, STIMULI } from "../src/dictionary.js";

const reference = JSON.parse(
  readFileSync(new URL("./fixtures/reference.json", import.meta.url)),
);

test("deltaE00 matches the Sharma et al. (2005) test data", () => {
  const rows = readFileSync(
    new URL("./fixtures/ciede2000-sharma.tsv", import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n")
    .map((line) => line.trim().split(/\s+/).map(Number));
  assert.equal(rows.length, 34);

  for (const [L1, a1, b1, L2, a2, b2, expected] of rows) {
    const delta = deltaE00([L1, a1, b1], [L2, a2, b2]);
    assert.equal(delta.toFixed(4), expected.toFixed(4));
    assert.equal(
      deltaE00([L2, a2, b2], [L1, a1, b1]).toFixed(4),
      expected.toFixed(4),
    );
  }
});

test("deltaE00 is zero for identical colors, including achromatic ones", () => {
  assert.equal(deltaE00([50, 0, 0], [50, 0, 0]), 0);
  assert.equal(deltaE00([50, 20, -30], [50, 20, -30]), 0);
});

// scikit-image rounds the sRGB matrix to 6 digits, pex-color doesn't.
const LIBRARY_TOLERANCE = 0.02;

test("bytesToLab matches scikit-image rgb2lab", () => {
  reference.colors.forEach(([r, g, b], i) => {
    const lab = bytesToLab(r, g, b);
    for (const axis of [0, 1, 2]) {
      const difference = Math.abs(lab[axis] - reference.labs[i][axis]);
      assert.ok(difference < LIBRARY_TOLERANCE, `${r},${g},${b}`);
    }
  });
});

test("deltaE00 on converted colors matches scikit-image", () => {
  reference.deltaE.forEach((expected, i) => {
    const [r1, g1, b1] = reference.colors[i];
    const [r2, g2, b2] = reference.colors[i + 100];
    const delta = deltaE00(bytesToLab(r1, g1, b1), bytesToLab(r2, g2, b2));
    assert.ok(Math.abs(delta - expected) < LIBRARY_TOLERANCE);
  });
});

test("HCD is a 64 color subset of the 120 stimuli", () => {
  assert.equal(STIMULI.length, 120);
  assert.equal(new Set(STIMULI).size, 120);
  assert.equal(new Set(HCD).size, 64);
  assert.ok(HCD.every((color) => STIMULI.includes(color)));
});

test("mapping reproduces the paper's Table 2 trace", () => {
  const nearest = createNearest(HCD);
  const map = (hex) => {
    const value = parseInt(hex.slice(1), 16);
    return HCD[nearest(value >> 16, (value >> 8) & 255, value & 255)];
  };
  assert.deepEqual(["#7D0A01", "#4B0B05", "#300201", "#5F0602"].map(map), [
    "#9B290D",
    "#830E40",
    "#830E40",
    "#9B290D",
  ]);

  // Table 2 maps #520805 to #9B290D, but with sRGB D65 Lab #830E40 is closer by
  // 0.05, in scikit-image too: only the paper's Lab rounding can explain it.
  const lab = hexToLab("#520805");
  const margin =
    deltaE00(lab, hexToLab("#9B290D")) - deltaE00(lab, hexToLab("#830E40"));
  assert.ok(margin > 0 && margin < 0.1);
});

test("hexToLab keeps the Lab channels in CIE units", () => {
  const [L, a, b] = hexToLab("#FFFFFF");
  assert.ok(
    Math.abs(L - 100) < 0.01 && Math.abs(a) < 0.01 && Math.abs(b) < 0.01,
  );
});
