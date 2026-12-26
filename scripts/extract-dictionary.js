// Recover HCD and STIMULI from the paper's figures: the median of each swatch.
import { bytesToHex } from "../src/color.js";
import { figurePath, readFigure, readRawFigure } from "./figure.js";

const median = (values) => {
  values.sort((a, b) => a - b);
  const middle = values.length >> 1;
  return values.length % 2
    ? values[middle]
    : (values[middle - 1] + values[middle]) / 2;
};

function frameBounds({ data, width, height }) {
  const isFrame = (x, y) => {
    const i = (y * width + x) * 3;
    return data[i] + data[i + 1] + data[i + 2] < 120;
  };
  const lines = (length, across, isLine) =>
    Array.from({ length }, (_, i) => i).filter((i) => {
      let count = 0;
      for (let j = 0; j < across; j++) count += isLine(i, j);
      return count / across > 0.5;
    });
  const ys = lines(height, width, (y, x) => isFrame(x, y));
  const xs = lines(width, height, (x, y) => isFrame(x, y));
  return [ys[0], ys.at(-1), xs[0], xs.at(-1)];
}

async function swatches(path, rows, columns) {
  const [y0, y1, x0, x1] = frameBounds(await readRawFigure(path));
  const { data, width } = await readFigure(path);
  // Center half of each swatch, away from the grid lines.
  const half = (x1 - x0) / columns / 4;

  const colors = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const y = y0 + ((row + 0.5) * (y1 - y0)) / rows;
      const x = x0 + ((column + 0.5) * (x1 - x0)) / columns;
      const channels = [[], [], []];
      for (let py = Math.trunc(y - half); py < Math.trunc(y + half); py++) {
        for (let px = Math.trunc(x - half); px < Math.trunc(x + half); px++) {
          const i = (py * width + px) * 3;
          for (let c = 0; c < 3; c++) channels[c].push(data[i + c]);
        }
      }
      colors.push(bytesToHex(...channels.map((c) => Math.trunc(median(c)))));
    }
  }
  return colors;
}

const hcd = await swatches(figurePath("exp_des_hp_a.png"), 8, 8);
const stimuli = await swatches(figurePath("exp_des_dataset_a.png"), 10, 12);
console.log("HCD", JSON.stringify(hcd));
console.log("STIMULI", JSON.stringify(stimuli));
