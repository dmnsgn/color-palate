/**
 * @module colorPalate
 * @ignore
 */

// prettier-ignore
/**
 * The 120 stimuli of Shyndali et al. (Fig. 2a), from Muratbekova and Shamoi
 * (2024): 8 hues, 3 saturations, 5 intensities.
 *
 * @type {string[]}
 */
export const STIMULI = [
  "#392725", "#583F3A", "#A3766B", "#EFAB9D", "#FFDBC6",
  "#49231A", "#72362A", "#D3654C", "#FF956F", "#FFBB8D",
  "#641908", "#9B290D", "#FE4A19", "#FF6D25", "#FF892F",

  "#362B25", "#54423A", "#9D7D6C", "#E5B69C", "#FFE6C6",
  "#432819", "#693F29", "#C3754B", "#FFAC70", "#FFDA8D",
  "#592408", "#8A390D", "#FF6A1A", "#FF9A25", "#FFC42F",

  "#302F25", "#4E4A39", "#90896C", "#D4C99D", "#FFFEC6",
  "#39331A", "#575029", "#A4944C", "#F0D970", "#FFFF8D",
  "#443908", "#6A590E", "#C5A61A", "#FFF327", "#FFFF31",

  "#273A25", "#3D5A3A", "#71A76B", "#A6F69D", "#D1FFC7",
  "#1F4D19", "#2F7729", "#5BDE4C", "#84FF70", "#A7FF8D",
  "#106C08", "#1DA60E", "#36FF19", "#4CFF25", "#62FF2E",

  "#253030", "#3B4B4C", "#6A8B8E", "#9DCAD0", "#C8FFFF",
  "#1A3438", "#295256", "#4D99A1", "#6FE0E9", "#8DFFFF",
  "#073C41", "#0A5D65", "#18AEBE", "#24FFFF", "#2FFFFF",

  "#262838", "#3A3F58", "#6B75A2", "#9CABEF", "#C6DBFF",
  "#1A2249", "#283671", "#4C65D3", "#6F94FF", "#8EBBFF",
  "#081864", "#0C299B", "#194AFF", "#246EFF", "#3089FF",

  "#302631", "#4A394D", "#896B8F", "#C99DD4", "#FFC7FF",
  "#331A3A", "#4F2958", "#934CA4", "#D96FF0", "#FF8DFF",
  "#390844", "#590C6A", "#A719C5", "#F326FF", "#FE2EFF",

  "#34252B", "#533A43", "#9A6B7F", "#E19DBA", "#FFC7EB",
  "#411A2A", "#652942", "#BB4C7C", "#FE71B5", "#FF8DE4",
  "#540828", "#830E40", "#F51976", "#FF25AD", "#FE2EDB",
];

/**
 * The 64 color Human Color Dictionary of Shyndali et al. (Fig. 7a).
 *
 * @type {string[]}
 */
// #9B290D comes from Table 2, which also prints #FF6D25 where Fig. 7a has
// #FE4A19.
// prettier-ignore
export const HCD = [
  "#EFAB9D", "#D3654C", "#9B290D", "#A3766B", "#FE4A19", "#FF956F", "#FFDBC6", "#9D7D6C",
  "#C3754B", "#E5B69C", "#8A390D", "#FFBB8D", "#FFAC70", "#FF9A25", "#FFE6C6", "#FFDA8D",
  "#FFC42F", "#90896C", "#D4C99D", "#6A590E", "#A4944C", "#C5A61A", "#F0D970", "#FFF327",
  "#FFFEC6", "#FFFF31", "#FFFF8D", "#A7FF8D", "#D1FFC7", "#71A76B", "#1DA60E", "#5BDE4C",
  "#273A25", "#3D5A3A", "#C8FFFF", "#3B4B4C", "#6A8B8E", "#6FE0E9", "#18AEBE", "#4D99A1",
  "#9DCAD0", "#0A5D65", "#3089FF", "#C6DBFF", "#6F94FF", "#194AFF", "#6B75A2", "#0C299B",
  "#4C65D3", "#9CABEF", "#283671", "#3A3F58", "#896B8F", "#C99DD4", "#590C6A", "#934CA4",
  "#A719C5", "#FF25AD", "#FE71B5", "#830E40", "#BB4C7C", "#E19DBA", "#9A6B7F", "#F51976",
];

/**
 * Build a color dictionary from a perceptual experiment with the greedy
 * co-occurrence selection of Shyndali et al.
 *
 * @param {boolean[][]} responses One row per participant, one column per color:
 *   true when marked as unique.
 * @param {object} [options]
 * @param {number} [options.size=64] Dictionary size.
 * @param {string[]} [options.colors=STIMULI] Colors matching the responses
 *   columns.
 * @returns {string[]}
 */
export function buildDictionary(
  responses,
  { size = 64, colors = STIMULI } = {},
) {
  const count = colors.length;
  // The diagonal holds how many participants marked each color as unique.
  const cooccurrence = Array.from(
    { length: count },
    () => new Uint32Array(count),
  );
  for (const response of responses) {
    for (let i = 0; i < count; i++) {
      if (!response[i]) continue;
      for (let j = 0; j < count; j++) {
        if (response[j]) cooccurrence[i][j]++;
      }
    }
  }

  const remaining = new Set(colors.keys());
  const selectFrom = (row) => {
    let selected = -1;
    for (let i = 0; i < count; i++) {
      if (!remaining.has(i)) continue;
      if (selected === -1 || row(i) > row(selected)) selected = i;
    }
    return selected;
  };

  const selection = [];
  for (let i = 0; i < Math.min(size, count); i++) {
    const previous = selection.at(-1);
    const selected = selectFrom((j) => cooccurrence[previous ?? j][j]);
    selection.push(selected);
    remaining.delete(selected);
  }
  return selection.map((i) => colors[i]);
}
