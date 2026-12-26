import fmix from "fmix";
import lerp from "lerp";
import smootherstep from "smootherstep";

const WIDTH = 640;
const HEIGHT = 960;
const TABLE_Y = 712;
const PLANK_WIDTH = 136;
const SUN = { x: 525, y: 400, radius: 150 };
const VANISHING_POINT = { x: WIDTH / 2, y: 420 };
const BOTTLE_POSITION = { x: 178, y: 812 };
const GLASS_POSITION = { x: 455, y: 930, scale: 0.96 };
const GRAPES_POSITION = { x: 196, y: 858 };
const BOTTLE_RADIUS = 92;
const STEM_RADIUS = 10;
const FOOT_RADIUS = 110;
const PAPER = "#f8f0dc";
const LINE_WIDTH = 6;
// 60 lines per inch, seen as a panel about 2 inches wide.
const SCREEN_PITCH = 5.6;

// Screens 30 degrees apart form rosettes instead of moire. Offsets are the
// registration errors of each plate, in pixels.
const INKS = {
  Y: { color: "#ffe600", angle: 75, offset: [0, 0] },
  R: { color: "#e5257f", angle: 45, offset: [1.5, -1] },
  B: { color: "#009fd6", angle: 105, offset: [-1, 1] },
};
const BLACK = "#1a1418";
const FONT_FAMILY = `Baskerville, "Times New Roman", serif`;

// Hashed rather than random, so that palettes are reproducible.
const getNoise = (i) => (fmix(i) >>> 0) / 4_294_967_296;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

const getPolar = ([x, y], degrees, radiusX, radiusY = radiusX) => [
  x + radiusX * Math.cos(toRadians(degrees)),
  y + radiusY * Math.sin(toRadians(degrees)),
];

const project = (origin, [x, y], toY) => [
  lerp(origin.x, x, (toY - origin.y) / (y - origin.y)),
  toY,
];

const getCurve = (getPoint, steps = 10) =>
  Array.from({ length: steps + 1 }, (_, i) => getPoint(i / steps));

// Clockwise from the right, in degrees.
const getArc = (center, radiusX, radiusY, from, to) =>
  getCurve((t) => getPolar(center, lerp(from, to, t), radiusX, radiusY));

// Catmull-Rom
function createPath(curves, { closed = true } = {}) {
  const path = new Path2D();
  curves.forEach((points, index) => {
    path[index ? "lineTo" : "moveTo"](...points[0]);
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, y1] = points[i];
      const [x2, y2] = points[i + 1];
      const [x0, y0] = points[i - 1] ?? points[i];
      const [x3, y3] = points[i + 2] ?? points[i + 1];
      path.bezierCurveTo(
        x1 + (x2 - x0) / 6,
        y1 + (y2 - y0) / 6,
        x2 - (x3 - x1) / 6,
        y2 - (y3 - y1) / 6,
        x2,
        y2,
      );
    }
  });
  if (closed) path.closePath();
  return path;
}

const createProfile = (curves, options) =>
  createPath(
    [
      ...curves,
      ...curves
        .map((points) => points.map(([x, y]) => [-x, y]).reverse())
        .reverse(),
    ],
    options,
  );

function createLines(lines) {
  const path = new Path2D();
  for (const points of lines) {
    path.addPath(createPath([points], { closed: false }));
  }
  return path;
}

function createRectangle(x, y, width, height) {
  const path = new Path2D();
  path.rect(x, y, width, height);
  return path;
}

function createEllipse(x, y, radiusX, radiusY = radiusX, degrees = 0) {
  const path = new Path2D();
  path.ellipse(x, y, radiusX, radiusY, toRadians(degrees), 0, 2 * Math.PI);
  return path;
}

// Fans out from the sun, past the front edge of the table.
function createCastShadow({ x, y }, radius) {
  const edge = [
    [x - radius, y],
    [x + radius, y],
  ];
  const path = createEllipse(x, y, radius, radius * 0.14);
  path.addPath(
    createPath([
      edge,
      edge.map((point) => project(SUN, point, HEIGHT)).reverse(),
    ]),
  );
  return path;
}

const place = (layers, { x, y, scale = 1 }) =>
  layers.map(({ path, ...layer }) => {
    const matrix = new DOMMatrix([scale, 0, 0, scale, x, y]);
    const shape = new Path2D();
    if (path) shape.addPath(path, matrix);
    return { ...layer, matrix, shape };
  });

const getPlankX = (plank) => VANISHING_POINT.x + plank * PLANK_WIDTH;

const PLANKS = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];

const KNOT = project(VANISHING_POINT, [getPlankX(1), TABLE_Y], 789);
const KNOT_ANGLE =
  (Math.atan2(KNOT[1] - VANISHING_POINT.y, KNOT[0] - VANISHING_POINT.x) * 180) /
  Math.PI;

function getGrain(plank, seed) {
  const start = [getPlankX(plank + 0.12 * (getNoise(seed) - 0.5)), TABLE_Y];
  const end = lerp(TABLE_Y + 60, HEIGHT, getNoise(seed + 100));
  return getCurve((t) => {
    const [x, y] = project(VANISHING_POINT, start, lerp(TABLE_Y, end, t));
    const [dx, dy] = [x - KNOT[0], y - KNOT[1]];
    const swell = 14 * Math.exp(-((dx / 60) ** 2) - (dy / 35) ** 2);
    return [x + Math.sign(dx) * swell, y];
  });
}

// Layers are back to front. `tint` is a colorist's code: each ink is solid
// alone, 25% with a 2 and 50% with a 3. Without one, the shape is transparent.
// `line` weighs the outline by importance. `shadow` is how far the lit side is
// moved to uncover the black. `highlight` is the width of a stroke left unprinted.
// `spread` quietens the dots.
const BACKGROUND = [
  { path: createRectangle(0, 0, WIDTH, HEIGHT), tint: "Y2R3B" },
  { path: createEllipse(SUN.x, SUN.y, SUN.radius), tint: "YR2", line: 0.6 },
  {
    path: createPath([
      getCurve((t) => [WIDTH * t, lerp(560, 435, smootherstep(0, 1, t))]),
      [[WIDTH, TABLE_Y]],
      [[0, TABLE_Y]],
    ]),
    tint: "YR2B",
    line: 0.6,
  },
  {
    path: createRectangle(0, TABLE_Y, WIDTH, HEIGHT - TABLE_Y),
    tint: "YR3B3",
    spread: 0.6,
    line: 0.8,
  },
  {
    path: createLines(
      PLANKS.map((plank) => {
        const back = [getPlankX(plank), TABLE_Y];
        return [back, project(VANISHING_POINT, back, HEIGHT)];
      }),
    ),
    line: 0.5,
  },
  {
    path: createLines(
      PLANKS.flatMap((plank, i) => [
        getGrain(plank + 0.27, 2 * i),
        getGrain(plank + 0.73, 2 * i + 1),
      ]),
    ),
    line: 0.25,
  },
  ...[32, 23, 14].map((radius, i) => ({
    path: createEllipse(...KNOT, radius, radius * 0.5, KNOT_ANGLE),
    tint: i === 2 ? "YRB" : undefined,
    line: 0.45,
  })),
  { path: createCastShadow(BOTTLE_POSITION, BOTTLE_RADIUS), tint: "YRB" },
  {
    path: createCastShadow(
      { ...GRAPES_POSITION, y: GRAPES_POSITION.y + 27 },
      118,
    ),
    tint: "YRB",
  },
  // The foot of the glass is too thin to cast more than its own outline
  {
    path: createEllipse(
      GLASS_POSITION.x - 2,
      GLASS_POSITION.y - 3,
      1.04 * GLASS_POSITION.scale * FOOT_RADIUS,
      16,
    ),
    tint: "YRB",
  },
  { path: createCastShadow(GLASS_POSITION, STEM_RADIUS), tint: "YRB" },
];

// Objects have their origin at the center of their base.
const NECK_RADIUS = 30;
const LABEL_SAG = 10;

const getShoulder = (inset = 0) =>
  getCurve((t) => [
    lerp(NECK_RADIUS, BOTTLE_RADIUS, smootherstep(0, 1, t)) - inset,
    lerp(-560, -300, t),
  ]);

const getLabelCurve = (y, margin) =>
  getArc([0, y], BOTTLE_RADIUS, LABEL_SAG, 180 - margin, margin);

const createLabel = (top, bottom, margin = 0) =>
  createPath([
    getLabelCurve(top, margin),
    getLabelCurve(bottom, margin).reverse(),
  ]);

const BOTTLE = [
  {
    path: createProfile([
      [[NECK_RADIUS, -725]],
      getShoulder(),
      getArc([0, -8], BOTTLE_RADIUS, 16, 0, 90),
    ]),
    tint: "YR2B",
    line: 1,
    shadow: [46, 0],
  },
  {
    path: createProfile([
      getArc([0, -735], NECK_RADIUS + 4, 5, -90, 0),
      [[NECK_RADIUS + 4, -708]],
      [[NECK_RADIUS + 1, -708]],
      getArc([0, -606], NECK_RADIUS + 1, 5, 0, 90),
    ]),
    tint: "YR",
    line: 1,
    shadow: [18, 0],
  },
  { path: createLabel(-292, -112), tint: "Y2", line: 0.7 },
  { path: createLabel(-283, -121, 25), line: 0.25 },
  { text: "PALATE", width: 142, y: -200 },
  {
    path: createLines([getLabelCurve(-185, 40)]),
    line: 0.25,
  },
  { text: "2026", width: 46, y: -151 },
  { path: createLines([getShoulder(24)]), highlight: 9 },
];

const BOWL_RADIUS = 144;
const WINE_Y = -448;

const getBowlTop = (from, to, inset = 0) =>
  getArc([0, WINE_Y], BOWL_RADIUS - inset, 296 - inset, from, to);
// Exponent of the Lamé curve (superellipse) from the wine level to the stem: 1
// is an ellipse, more is less round.
const BOWL_TAPER = 4.5;
const getBowlBottom = (from, to, inset = 0) =>
  getCurve((t) => {
    const angle = toRadians(lerp(from, to, t));
    return [
      lerp(
        STEM_RADIUS,
        BOWL_RADIUS - inset,
        Math.max(0, Math.cos(angle)) ** BOWL_TAPER,
      ),
      WINE_Y + (197 - inset) * Math.sin(angle),
    ];
  });

const RIM_ANGLE = 46;
const [[RIM_RADIUS, RIM_Y]] = getBowlTop(-RIM_ANGLE, 0);

const WINE_ANGLE = 52;
const [[WINE_BASE_RADIUS, WINE_BASE_Y]] = getBowlBottom(WINE_ANGLE, 90);

const FOOT = [
  getArc([STEM_RADIUS + 35, -50], -35, 20, 0, 90),
  getArc([0, -15], FOOT_RADIUS, 15, -66, 90),
];

const GLASS = [
  {
    path: createProfile([getBowlBottom(WINE_ANGLE, 90), ...FOOT]),
    tint: "B2",
    shadow: [4, -4],
  },
  {
    path: createProfile([
      getBowlBottom(0, WINE_ANGLE),
      getArc([0, WINE_BASE_Y], WINE_BASE_RADIUS, 10, 0, 90),
    ]),
    tint: "Y3RB2",
    line: 0.6,
    shadow: [22, -17],
  },
  { path: createEllipse(0, WINE_Y, BOWL_RADIUS, 20), tint: "Y3R", line: 0.6 },
  {
    path: createProfile(
      [getBowlTop(-RIM_ANGLE, 0), getBowlBottom(0, 90), ...FOOT],
      { closed: false },
    ),
    line: 1.2,
  },
  { path: createEllipse(0, RIM_Y, RIM_RADIUS, 16), line: 0.9 },
  {
    path: createLines([
      getBowlTop(-27, -7, 24),
      getBowlTop(-170, -156, 24),
      getBowlBottom(12, 38, 24),
    ]),
    highlight: 8,
  },
];

// Sunflower spiral, then pushed apart as packed berries would be. Goes from the
// outside in, so that berries at the center bulge to the front.
function createBerries({ count, width, height, radius, taper = 0.45 }) {
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const berries = Array.from({ length: count }, (_, i) => {
    const index = count - 1 - i;
    const distance = Math.sqrt((index + 0.5) / count);
    const x = distance * Math.cos(index * goldenAngle);
    const y = distance * Math.sin(index * goldenAngle) * (1 - taper * x);
    return {
      x: (x * width) / 2,
      y: (y * height) / 2,
      radius: radius * (0.95 + 0.15 * getNoise(i)),
    };
  });

  const gap = 1.5 * radius;
  for (let iteration = 0; iteration < 20; iteration++) {
    for (const a of berries) {
      for (const b of berries) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (a === b || distance >= gap) continue;
        const push = (gap - distance) / distance / 4;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
  return berries;
}

const LEAF_BASE = [-90, -90];
const LEAF_TIPS = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((tooth) => ({
  angle: -80 + tooth * 27,
  length: 92 - 2 * tooth ** 2 - (tooth % 2 ? 10 : 0),
}));

function createLeaf() {
  const getTip = ({ angle, length }) => getPolar(LEAF_BASE, angle, length);
  return createPath([
    ...LEAF_TIPS.slice(1).map((tip, i) => {
      const previous = LEAF_TIPS[i];
      const angle = (previous.angle + tip.angle) / 2;
      const notch = 0.4 * (previous.length + tip.length);
      return [getTip(previous), getPolar(LEAF_BASE, angle, notch), getTip(tip)];
    }),
    [getTip(LEAF_TIPS.at(-1)), LEAF_BASE, getTip(LEAF_TIPS[0])],
  ]);
}

const GRAPES = [
  {
    path: createPath([
      getArc([-160, -50], 58, 75, 0, -70),
      getArc([-160, -50], 74, 87, -70, 0),
    ]),
    tint: "YR3B3",
    line: 0.7,
  },
  { path: createLeaf(), tint: "YB3", line: 0.8, shadow: [4, -4] },
  {
    path: createLines(
      LEAF_TIPS.filter((_, i) => i % 2 === 0).map(({ angle, length }) => [
        LEAF_BASE,
        getPolar(LEAF_BASE, angle, 0.75 * length),
      ]),
    ),
    line: 0.35,
  },
  ...createBerries({ count: 26, width: 270, height: 130, radius: 27 }).flatMap(
    ({ x, y, radius }) => [
      {
        path: createEllipse(x, y, radius),
        tint: "RB3",
        line: 0.7,
        shadow: [9, -9],
      },
      {
        path: createLines([
          getArc([x, y], 0.57 * radius, 0.57 * radius, -15, -67),
        ]),
        highlight: 5,
      },
    ],
  ),
];

const FRAME = [{ path: createRectangle(0, 0, WIDTH, HEIGHT), line: 1 }];

const LAYERS = [
  ...place(BACKGROUND, { x: 0, y: 0 }),
  ...place(BOTTLE, BOTTLE_POSITION),
  ...place(GLASS, GLASS_POSITION),
  ...place(GRAPES, GRAPES_POSITION),
  ...place(FRAME, { x: 0, y: 0 }),
];

const createPlate = () => new OffscreenCanvas(WIDTH, HEIGHT).getContext("2d");

// Ink dots at 25%, holes in solid ink at 50%. `spread` is how much of the ink
// bleeds evenly into the paper, which quietens the dots.
function createScreen(context, { color, angle }, level, spread = 0) {
  if (!level) return color;
  const screen = createPlate();
  screen.fillStyle = color;
  if (level === "3") {
    screen.fillRect(0, 0, WIDTH, HEIGHT);
    screen.globalCompositeOperation = "destination-out";
  }
  const coverage = level === "3" ? 0.5 : 0.25;
  const radius = SCREEN_PITCH * Math.sqrt(coverage / Math.PI);
  const extent = Math.ceil(Math.hypot(WIDTH, HEIGHT) / 2 / SCREEN_PITCH);
  screen.translate(WIDTH / 2, HEIGHT / 2);
  screen.rotate((angle * Math.PI) / 180);
  screen.beginPath();
  for (let row = -extent; row <= extent; row++) {
    for (let column = -extent; column <= extent; column++) {
      const x = column * SCREEN_PITCH;
      const y = row * SCREEN_PITCH;
      screen.moveTo(x + radius, y);
      screen.arc(x, y, radius, 0, 2 * Math.PI);
    }
  }
  screen.fill();

  const print = createPlate();
  print.fillStyle = color;
  // Keeps the same amount of ink overall once the dots are added.
  print.globalAlpha = (coverage * spread) / (1 - coverage * (1 - spread));
  print.fillRect(0, 0, WIDTH, HEIGHT);
  print.globalAlpha = 1 - spread;
  print.drawImage(screen.canvas, 0, 0);
  return context.createPattern(print.canvas, "no-repeat");
}

function drawShadow(context, shape, [x, y]) {
  const steps = 16;
  const slant = 0.2;
  const spacing = Math.min(7, Math.max(3.5, Math.hypot(x, y) * 0.16));
  const size = 2 * Math.hypot(WIDTH, HEIGHT);
  context.fillStyle = BLACK;
  for (let step = 0; step < steps; step++) {
    const progress = step / steps;
    // Even-odd with a larger rectangle keeps the outside of the moved shape.
    const outside = new Path2D();
    outside.rect(-WIDTH, -HEIGHT, 3 * WIDTH, 3 * HEIGHT);
    outside.addPath(
      shape,
      new DOMMatrix([1, 0, 0, 1, x * (1 + progress), y * (1 + progress)]),
    );

    context.save();
    context.clip(shape);
    context.clip(outside, "evenodd");
    if (step) {
      context.rotate(Math.atan2(y, x) + slant * Math.sign(x));
      const count = Math.ceil(size / spacing);
      for (let i = 0; i < count; i++) {
        const reach = 0.45 + 0.55 * getNoise(i);
        const thickness = 0.8 * spacing * (1 - progress / reach);
        if (thickness <= 0) continue;
        const bar = -size / 2 + (i + 0.4 * getNoise(i + count)) * spacing;
        context.fillRect(-size / 2, bar - thickness / 2, size, thickness);
      }
    } else {
      context.fillRect(0, 0, WIDTH, HEIGHT);
    }
    context.restore();
  }
}

function strokeHighlight(plate, shape, width) {
  plate.strokeStyle = "#ffffff";
  plate.lineCap = "round";
  plate.lineWidth = width;
  plate.stroke(shape);
}

// Shapes knock out what is behind them on every plate.
function createColorPlate(code, ink) {
  const plate = createPlate();
  const screens = {};
  plate.fillStyle = "#ffffff";
  plate.fillRect(0, 0, WIDTH, HEIGHT);
  for (const { shape, tint, spread, highlight } of LAYERS) {
    if (highlight) strokeHighlight(plate, shape, highlight);
    if (!tint) continue;
    plate.fillStyle = "#ffffff";
    plate.fill(shape);
    const match = tint.match(new RegExp(String.raw`${code}(\d?)`));
    if (!match) continue;
    const [, level] = match;
    plate.fillStyle = screens[[level, spread]] ??= createScreen(
      plate,
      ink,
      level,
      spread,
    );
    plate.fill(shape);
  }
  return plate;
}

function drawText(plate, { text, width, y, matrix }) {
  const setSize = (size) => {
    plate.font = `bold ${size}px ${FONT_FAMILY}`;
    plate.letterSpacing = `${size * 0.06}px`;
  };
  const length = 2 * BOTTLE_RADIUS * Math.asin(width / 2 / BOTTLE_RADIUS);
  plate.save();
  plate.fillStyle = BLACK;
  setSize(100);
  setSize((100 * length) / plate.measureText(text).width);
  let position = -length / 2;
  for (const letter of text) {
    const advance = plate.measureText(letter).width;
    const angle = (position + advance / 2) / BOTTLE_RADIUS;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    plate.setTransform(matrix);
    plate.transform(
      cos,
      (-LABEL_SAG / BOTTLE_RADIUS) * sin,
      0,
      1,
      BOTTLE_RADIUS * sin,
      y + LABEL_SAG * cos,
    );
    plate.fillText(letter, -advance / 2, 0);
    position += advance;
  }
  plate.restore();
}

function createBlackPlate() {
  const plate = createPlate();
  plate.lineJoin = "round";
  plate.lineCap = "round";
  plate.fillStyle = "#ffffff";
  plate.fillRect(0, 0, WIDTH, HEIGHT);
  for (const layer of LAYERS) {
    const { shape, tint, line, shadow, highlight } = layer;
    if (highlight) strokeHighlight(plate, shape, highlight);
    if (tint) {
      plate.fillStyle = "#ffffff";
      plate.fill(shape);
    }
    if (layer.text) drawText(plate, layer);
    if (shadow) drawShadow(plate, shape, shadow);
    if (line) {
      plate.strokeStyle = BLACK;
      plate.lineWidth = LINE_WIDTH * line;
      plate.stroke(shape);
    }
  }
  return plate;
}

function drawInkGaps(context) {
  const image = context.getImageData(0, 0, WIDTH, HEIGHT);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const gap = 0.4 * getNoise(i) ** 4;
    data[i] += (255 - data[i]) * gap;
    data[i + 1] += (255 - data[i + 1]) * gap;
    data[i + 2] += (255 - data[i + 2]) * gap;
  }
  context.putImageData(image, 0, 0);
}

export function drawStillLife(context) {
  context.canvas.width = WIDTH;
  context.canvas.height = HEIGHT;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, WIDTH, HEIGHT);

  // Inks are semi-transparent: overlaps mix.
  context.globalCompositeOperation = "multiply";
  for (const [code, ink] of Object.entries(INKS)) {
    context.drawImage(createColorPlate(code, ink).canvas, ...ink.offset);
  }
  context.drawImage(createBlackPlate().canvas, 0, 0);
  drawInkGaps(context);

  context.fillStyle = PAPER;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.globalCompositeOperation = "source-over";
}
