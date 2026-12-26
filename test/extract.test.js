import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { figurePath, readFigure } from "../scripts/figure.js";
import { hexToLab } from "../src/color.js";
import extractColors, { HCD } from "../index.js";

const reference = JSON.parse(
  readFileSync(new URL("./fixtures/reference.json", import.meta.url)),
);

function imageOf(pixels) {
  const data = new Uint8ClampedArray(pixels.length * 4).fill(255);
  pixels.forEach(([r, g, b], i) => data.set([r, g, b], i * 4));
  return { data, width: pixels.length, height: 1 };
}

const solid = (color, count = 100) => imageOf(Array(count).fill(color));

test("histogram baseline returns bin centers by descending count", () => {
  const pixels = [
    ...Array(6).fill([255, 0, 0]),
    ...Array(4).fill([0, 255, 0]),
    ...Array(2).fill([0, 0, 255]),
  ];
  assert.deepEqual(
    extractColors(imageOf(pixels), {
      method: "histogram",
      dictionary: null,
      size: null,
      k: 2,
    }),
    ["#F01010", "#10F010"],
  );
});

test("histogram with a dictionary bins dictionary colors", () => {
  assert.deepEqual(
    extractColors(solid([250, 74, 30]), {
      method: "histogram",
      dictionary: ["#FE4A19", "#0000FF"],
    }),
    ["#F05010"],
  );
});

const figure = figurePath("berries_example_1.png");

// Leaves out the palettes drawn around the photo.
async function readFig10() {
  const { data, width } = await readFigure(figure);
  const [left, top, cropWidth, cropHeight] = [76, 42, 568, 874];
  const image = new Uint8ClampedArray(cropWidth * cropHeight * 4).fill(255);
  for (let y = 0; y < cropHeight; y++) {
    for (let x = 0; x < cropWidth; x++) {
      const i = ((top + y) * width + left + x) * 3;
      image.set(data.subarray(i, i + 3), (y * cropWidth + x) * 4);
    }
  }
  return { data: image, width: cropWidth, height: cropHeight };
}

test(
  "reproduces the palettes of the paper's Fig. 10",
  { skip: !existsSync(figure) && "paper figures missing" },
  async () => {
    const image = await readFig10();
    assert.deepEqual(
      extractColors(image, { method: "histogram", dictionary: null }).sort(),
      ["#303030", "#505050", "#505070", "#507070", "#707090"],
    );
    assert.deepEqual(extractColors(image, { method: "histogram" }).sort(), [
      "#303050",
      "#305050",
      "#7070B0",
      "#903010",
      "#D07050",
    ]);
  },
);

test("returns k distinct colors for every variant", () => {
  const pixels = reference.kmeans[0].pixels;
  for (const dictionary of [HCD, null]) {
    for (const space of ["lab", "rgb"]) {
      for (const init of ["random", "kmeans++"]) {
        const options = { space, init, dictionary };
        const palette = extractColors(imageOf(pixels), options);
        assert.equal(new Set(palette).size, 5, JSON.stringify({ space, init }));
        assert.deepEqual(extractColors(imageOf(pixels), options), palette);
      }
    }
  }
});

test("the seed changes random initialization", () => {
  const image = imageOf(reference.kmeans[1].pixels);
  const palettes = [1, 2, 3, 4, 5].map((seed) =>
    extractColors(image, { seed, dictionary: null }).join(),
  );
  assert.ok(new Set(palettes).size > 1);
});

test("terminates on a solid image with a dictionary", () => {
  for (const init of ["random", "kmeans++"]) {
    assert.deepEqual(extractColors(solid([10, 200, 30]), { init }), [
      "#0AC81E",
    ]);
  }
});

test("returns the image colors when it holds fewer than k", () => {
  const pixels = [
    ...Array(50).fill([255, 0, 0]),
    ...Array(50).fill([0, 0, 255]),
  ];
  for (const dictionary of [HCD, null]) {
    assert.deepEqual(
      extractColors(imageOf(pixels), { dictionary, space: "rgb" }).sort(),
      ["#0000FF", "#FF0000"],
    );
  }
});

test("k-means keeps k colors when seeds collide", () => {
  // Rare colors: identical seeds are likely, leaving duplicate clusters empty.
  const pixels = [
    ...Array(97).fill([250, 10, 10]),
    [10, 250, 10],
    [10, 10, 250],
    [250, 250, 10],
  ];
  for (let seed = 1; seed <= 20; seed++) {
    const palette = extractColors(imageOf(pixels), {
      dictionary: null,
      space: "rgb",
      k: 4,
      size: null,
      seed,
    });
    assert.deepEqual([...palette].sort(), [
      "#0A0AFA",
      "#0AFA0A",
      "#FA0A0A",
      "#FAFA0A",
    ]);
    assert.equal(palette[0], "#FA0A0A");
  }
});

test("ignores transparent pixels, handles empty images", () => {
  const data = Uint8ClampedArray.from([255, 0, 0, 255, 0, 255, 0, 0]);
  assert.deepEqual(
    extractColors({ data, width: 2, height: 1 }, { dictionary: null, k: 2 }),
    ["#FF0000"],
  );
  assert.deepEqual(
    extractColors({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
    [],
  );
});

test("size downscales with a box filter", () => {
  const pixels = Array.from({ length: 256 }, (_, i) => [i % 2 ? 255 : 0, 0, 0]);
  const [color] = extractColors(imageOf(pixels), {
    dictionary: null,
    size: 1,
    k: 1,
  });
  assert.equal(color, "#800000");
});

test("weights are the share of pixels, most frequent first", () => {
  const pixels = [
    ...Array(75).fill([255, 0, 0]),
    ...Array(25).fill([0, 0, 255]),
  ];
  const options = { dictionary: null, space: "rgb", size: null, weights: true };
  assert.deepEqual(extractColors(imageOf(pixels), { ...options, k: 2 }), [
    { color: "#FF0000", weight: 0.75 },
    { color: "#0000FF", weight: 0.25 },
  ]);
  assert.deepEqual(
    extractColors(imageOf(pixels), { ...options, method: "histogram" }),
    [
      { color: "#F01010", weight: 0.75 },
      { color: "#1010F0", weight: 0.25 },
    ],
  );
});

test("weights sum to 1 with k-means for every variant", () => {
  const image = imageOf(reference.kmeans[0].pixels);
  for (const dictionary of [HCD, null]) {
    for (const space of ["lab", "rgb"]) {
      for (const init of ["random", "kmeans++"]) {
        const options = { space, init, dictionary };
        const palette = extractColors(image, { ...options, weights: true });
        const sum = palette.reduce((total, { weight }) => total + weight, 0);
        assert.ok(Math.abs(sum - 1) < 1e-9);
        assert.deepEqual(
          palette.map(({ color }) => color),
          extractColors(image, options),
        );
      }
    }
  }
});

test("histogram weights exclude pixels outside of the top bins", () => {
  const pixels = [
    ...Array(50).fill([255, 0, 0]),
    ...Array(30).fill([0, 255, 0]),
    ...Array(20).fill([0, 0, 255]),
  ];
  assert.deepEqual(
    extractColors(imageOf(pixels), {
      method: "histogram",
      dictionary: null,
      size: null,
      weights: true,
      k: 2,
    }).map(({ weight }) => weight),
    [0.5, 0.3],
  );
});

test("weights ignore transparent pixels", () => {
  const data = Uint8ClampedArray.from([255, 0, 0, 255, 0, 255, 0, 0]);
  assert.deepEqual(
    extractColors(
      { data, width: 2, height: 1 },
      { dictionary: null, weights: true },
    ),
    [{ color: "#FF0000", weight: 1 }],
  );
});

test("Lab centroids convert back to sRGB", () => {
  const [color] = extractColors(solid([12, 34, 56]), {
    k: 1,
    dictionary: null,
  });
  assert.equal(color, "#0C2238");
  assert.ok(hexToLab(color).every(Number.isFinite));
});
