import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { KMeans } from "k-clustering";

import { bytesToLab } from "../src/color.js";

const reference = JSON.parse(
  readFileSync(new URL("./fixtures/reference.json", import.meta.url)),
);

test("KMeans matches scikit-learn from the same seeds, in both spaces", () => {
  assert.equal(reference.kmeans.length, 10);
  for (const { space, pixels, init, centers, sizes } of reference.kmeans) {
    const points = Float64Array.from(
      pixels.flatMap((pixel) =>
        space === "rgb" ? pixel : bytesToLab(...pixel).slice(0, 3),
      ),
    );
    const model = new KMeans({ k: 5, tolerance: 0 }).fit(points, {
      centroids: init.flat(),
    });

    assert.deepEqual([...model.sizes], sizes);
    centers.flat().forEach((value, i) => {
      // Lab points differ from scikit-image's by conversion rounding.
      assert.ok(Math.abs(model.centroids[i] - value) < 0.02, `${space} ${i}`);
    });
  }
});
