/**
 * @module colorPalate
 * @ignore
 */

import { fromHex, fromLabD65, toHex, toLabD65 } from "pex-color";

const DEG = Math.PI / 180;
const POW7_25 = 25 ** 7;

/** @typedef {number[]} Lab CIELAB D65 as [L, a, b] in CIE units: 0 <= L <= 100. */

/**
 * Convert sRGB bytes to CIELAB D65.
 *
 * @private
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @param {Lab} [out]
 * @returns {Lab}
 */
export function bytesToLab(r, g, b, out = []) {
  // D65 to match scikit-image: pex-color defaults to D50, which changes
  // dictionary mappings. Its Lab is also scaled by 1/100.
  toLabD65([r / 255, g / 255, b / 255, 1], out);
  out[0] *= 100;
  out[1] *= 100;
  out[2] *= 100;
  return out;
}

/**
 * Convert CIELAB D65 to a hex color, clipping to the sRGB gamut.
 *
 * @private
 * @param {Lab} lab
 * @returns {string}
 */
export function labToHex([L, a, b]) {
  return toHex(fromLabD65([], L / 100, a / 100, b / 100, 1), false);
}

/**
 * Convert sRGB bytes to a hex color.
 *
 * @private
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @returns {string}
 */
export function bytesToHex(r, g, b) {
  return toHex([r / 255, g / 255, b / 255], false);
}

/**
 * Convert a hex color to sRGB bytes.
 *
 * @private
 * @param {string} hex
 * @returns {number[]}
 */
export function hexToBytes(hex) {
  const [r, g, b] = fromHex([], hex);
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/**
 * Convert a hex color to CIELAB D65.
 *
 * @private
 * @param {string} hex
 * @returns {Lab}
 */
export function hexToLab(hex) {
  const [r, g, b] = hexToBytes(hex);
  return bytesToLab(r, g, b);
}

const hue = (b, a) => {
  const h = Math.atan2(b, a) / DEG;
  return h < 0 ? h + 360 : h;
};

// eslint-disable-next-line unicorn/prefer-modern-math-apis -- Math.hypot is slower, and this is a hot path.
const chroma = (a, b) => Math.sqrt(a * a + b * b);
const pow7 = (x) => {
  const x2 = x * x;
  return x2 * x2 * x2 * x;
};

// Chromas are arguments so createNearest can precompute them.
function difference(L1, a1, b1, C1, L2, a2, b2, C2) {
  const CAvg7 = pow7((C1 + C2) / 2);
  const G = 0.5 * (1 - Math.sqrt(CAvg7 / (CAvg7 + POW7_25)));

  const ap1 = (1 + G) * a1;
  const ap2 = (1 + G) * a2;
  const Cp1 = chroma(ap1, b1);
  const Cp2 = chroma(ap2, b2);
  const hp1 = hue(b1, ap1);
  const hp2 = hue(b2, ap2);
  // Hue is undefined for achromatic colors: Sharma et al. eq. 10 and 14.
  const isChromatic = Cp1 * Cp2 !== 0;

  let dhp = isChromatic ? hp2 - hp1 : 0;
  if (dhp > 180) dhp -= 360;
  else if (dhp < -180) dhp += 360;

  const dL = L2 - L1;
  const dC = Cp2 - Cp1;
  const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin((dhp / 2) * DEG);

  const LAvg = (L1 + L2) / 2;
  const CpAvg = (Cp1 + Cp2) / 2;
  let hAvg = hp1 + hp2;
  if (isChromatic) {
    if (Math.abs(hp1 - hp2) > 180) hAvg += hAvg < 360 ? 360 : -360;
    hAvg /= 2;
  }

  const T =
    1 -
    0.17 * Math.cos((hAvg - 30) * DEG) +
    0.24 * Math.cos(2 * hAvg * DEG) +
    0.32 * Math.cos((3 * hAvg + 6) * DEG) -
    0.2 * Math.cos((4 * hAvg - 63) * DEG);
  const dTheta = 30 * Math.exp(-(((hAvg - 275) / 25) ** 2));
  const CpAvg7 = pow7(CpAvg);
  const RC = 2 * Math.sqrt(CpAvg7 / (CpAvg7 + POW7_25));
  const LOffset = (LAvg - 50) ** 2;
  const SL = 1 + (0.015 * LOffset) / Math.sqrt(20 + LOffset);
  const SC = 1 + 0.045 * CpAvg;
  const SH = 1 + 0.015 * CpAvg * T;
  const RT = -Math.sin(2 * dTheta * DEG) * RC;

  const termL = dL / SL;
  const termC = dC / SC;
  const termH = dH / SH;

  return Math.sqrt(termL ** 2 + termC ** 2 + termH ** 2 + RT * termC * termH);
}

/**
 * Compute the CIEDE2000 color difference with kL = kC = kH = 1.
 *
 * @param {Lab} lab1
 * @param {Lab} lab2
 * @returns {number}
 * @see {@link https://doi.org/10.1002/col.20070}
 */
export function deltaE00([L1, a1, b1], [L2, a2, b2]) {
  return difference(L1, a1, b1, chroma(a1, b1), L2, a2, b2, chroma(a2, b2));
}

/**
 * Create a lookup of the dictionary index closest to sRGB bytes.
 *
 * @private
 * @param {string[]} dictionary
 * @returns {function(number, number, number): number}
 */
export function createNearest(dictionary) {
  const entries = dictionary.map((hex) => {
    const [L, a, b] = hexToLab(hex);
    return [L, a, b, chroma(a, b)];
  });
  const cache = new Map();
  const lab = [];

  return (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    let nearest = cache.get(key);
    if (nearest === undefined) {
      const [L, A, B] = bytesToLab(r, g, b, lab);
      const C = chroma(A, B);
      let min = Infinity;
      for (let i = 0; i < entries.length; i++) {
        const [L2, a2, b2, C2] = entries[i];
        const distance = difference(L, A, B, C, L2, a2, b2, C2);
        if (distance < min) {
          min = distance;
          nearest = i;
        }
      }
      cache.set(key, nearest);
    }
    return nearest;
  };
}
