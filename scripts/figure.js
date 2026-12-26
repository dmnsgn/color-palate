import { fileURLToPath } from "node:url";

import sharp from "sharp";

// Not redistributed: see PAPER.md.
export const figurePath = (name) =>
  fileURLToPath(new URL(`../test/fixtures/figures/${name}`, import.meta.url));

const toPixels = async (image) => {
  const { data, info } = await image
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

// macOS screenshots tagged with the authors' display profile: not sRGB.
export const readFigure = (path) => toPixels(sharp(path).toColourspace("srgb"));

export const readRawFigure = (path) =>
  toPixels(sharp(path, { ignoreIcc: true }));
