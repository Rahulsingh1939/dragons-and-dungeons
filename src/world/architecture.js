import {
  Z,
  shapeFn,
  shapeRect,
  shapePoly,
  formRelief,
  formPlane,
  formRound,
  paintSurface,
  patternOf,
  bakeOcclusion,
  bakeReflection,
} from '../../engine/pixelcore.js';
import {
  RAMP_CRYPT as slate,
  RAMP_ASHLAR as stone,
  RAMP_OBSIDIAN as glass,
  RAMP_IRON as iron,
  RAMP_CRIMSON as red,
  RAMP_GOLD as gold,
  RAMP_WOOD as wood,
  RAMP_MOSS as moss,
  RAMP_EMBER as fire,
  RAMP_WATER as water,
} from '../palette.js';

// Work in layer pixels. At the centre of the camera the two thresholds project
// to 384/586 in the vaults, 552/989 in the arcade and 840/1680 on the floor.
function workshop(layer, z, seed, light = undefined) {
  let n = seed | 0;
  const roll = (max) => (((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296) * max) | 0;
  const paint = (shape, ramp, body, cell, form, extra) =>
    paintSurface(
      layer,
      shape,
      form ?? formRelief({ shape, round: 5, bumps: [[0.045, 5]], seed }),
      { ramp, body, seed, occ: 0, light, wear: 0.12, pattern: cell && patternOf('courses', { cell, seed }), ...extra },
      { z, ztest: false },
    );
  const drum = (x, y, w, h, ramp, body, cell, horizontal = false) =>
    paint(
      shapeRect(x, y, w, h),
      ramp,
      body,
      cell,
      formRound({ of: horizontal ? 'cylinderX' : 'cylinder', box: [x, y, w, h] }),
    );
  const pen = (emis = 0, occ = 0) => layer.brush({ z, ztest: false, occ, emis, mat: light ?? 0 });
  return { paint, drum, pen, roll };
}

// A pair of tangent circular arcs meets at the apex. The same profile
// cuts the ribs of the nave, stone reveals and leaded glass panes.
function arch(cx, top, radius, height, border = 0) {
  const spring = top + Math.round(radius * Math.sqrt(3));
  return shapeFn(cx - radius, top, radius * 2 + 1, height, (x, y) => {
    const d = Math.hypot(Math.abs(x - cx) + radius, Math.max(0, spring - y));
    return +(d <= 2 * radius && (!border || d > 2 * radius - border));
  });
}

function lancet({ paint, pen }, x, y, r, h) {
  paint(arch(x, y, r + 6, h), slate, 2, [13, 7]);
  paint(arch(x, y + 7, r, h - 10), water, 3, null, formPlane({ pitch: 15 }), { emis: 54 });
  const lead = pen();
  for (let j = y + 2 * r + 11; j < y + h - 12; j += 14) {
    for (const side of [-1, 1]) {
      const mid = x + side * Math.floor(r / 2);
      lead.line(x, j, mid, j + 7, slate[3]).line(mid, j + 7, x + side * r, j, slate[3]);
      lead.line(x, j + 14, mid, j + 7, slate[3]).line(mid, j + 7, x + side * r, j + 14, slate[3]);
    }
  }
  const b = pen();
  for (let j = y + 20; j < y + h - 4; j += 14) {
    const w = Math.min(r, (j - y - 7) >> 1);
    b.rect(x - w, j, w * 2, 1, slate[2]);
  }
  b.rect(x - 1, y + 2 * r + 5, 3, h - 2 * r - 6, slate[1]);
  b.disc(x, y + 2 * r, 6, slate[1]);
  pen(105).disc(x, y + 2 * r, 4, water[4]);
  pen()
    .rect(x - 1, y + 2 * r - 5, 2, 11, slate[2])
    .rect(x - 5, y + 2 * r, 11, 1, slate[2]);
  for (const side of [-1, 1])
    paint(arch(x + side * Math.floor(r / 2), y + 2 * r + 6, Math.ceil(r / 2), h - 2 * r - 6, 2), slate, 2);
}

function pillar(kit, x, y, width, ramp, broken = false) {
  const { drum, paint, pen, roll } = kit;
  const l = x - width / 2;
  drum(l, y, width, 225 - y, ramp, 2, [24, 16]);
  for (const dx of [l - 2, x - 3, l + width - 4]) drum(dx, y, 6, 218 - y, ramp, 3, [12, 28]);
  for (const base of [y + 3, 193]) {
    for (const [dy, w, h] of [
      [0, 7, 4],
      [4, 4, 7],
      [11, 6, 3],
      [15, 2, 2],
    ]) {
      drum(l - w, base + dy, width + w * 2, h, ramp, 3);
    }
  }
  if (broken) {
    for (let i = l; i < l + width; i += 6)
      paint(shapePoly([i, y + 3, i + 2, y - roll(21), i + 8, y + 3]), ramp, 3);
  } else {
    for (let i = 0; i < 4; i++) pen().rect(l + roll(width), y + roll(120), 2, roll(19) + 2, ramp[1]);
  }
}

function spire(kit, x, y, w, base, ramp, body) {
  const { paint, roll } = kit;
  const tip = x + roll(w) - w / 2;
  const shoulder = y + (base - y) * 0.31;
  paint(
    shapePoly([x - w, base, tip - w * 0.42, shoulder, tip, y, tip + w * 0.28, shoulder, x + w, base]),
    ramp,
    body,
  );
  paint(
    shapePoly([tip, y, tip + w * 0.28, shoulder, x + w, base, x - 2, base]),
    ramp,
    body + 1,
    null,
    formPlane({ yaw: -42 }),
  );
}

function hoard(kit, left, right, base, height, detail) {
  const { paint, pen, roll } = kit;
  const rim = (x) =>
    base -
    Math.floor(
      height * Math.sin((Math.PI * (x - left)) / (right - left)) ** 2 +
        5 * Math.sin(x * 0.12) +
        2 * Math.sin(x * 0.48),
    );
  // When x 2180 first enters view (camera x 1700), it projects to 1364 (mid) or 888 (far).
  const dais = detail ? 1364 : 888;
  const gleams = (x, y) => y < 176 + 3 * Math.sin(x * 0.12) + Math.max(0, x - dais);
  const mound = (lit) =>
    shapeFn(left, base - height - 8, right - left, height + 24, (x, y) =>
      +(y >= rim(x) && gleams(x, y) === lit));
  paint(mound(false), glass, detail ? 2 : 1, [8, 4]);
  paint(mound(true), gold, detail ? 2 : 1, [8, 4]);
  if (!detail) return;
  for (let x = left; x < right; x += 2) {
    const y = rim(x);
    for (let j = y; j < base; j += 5 + roll(9)) {
      const lit = gleams(x, j);
      const flash = !roll(5);
      const width = 2 + roll(4);
      const tone = roll(j < y + 12 ? 3 : 2);
      pen(lit && flash ? 46 : 0).rect(x, j, width, 1, lit ? gold[2 + tone] : wood[1 + (tone % 2)]);
    }
    if (!roll(12)) {
      for (let j = 0; j < roll(6) + 1; j++) {
        const top = y - j * 2;
        pen().rect(x, top, 6, 1, gleams(x, top) ? gold[3] : wood[2]);
      }
    }
  }
}

function vaults({ layers, seed }) {
  const F = layers.far;
  const kit = workshop(F, 0.84, seed);
  const { paint, drum, roll, pen } = kit;
  paint(shapeRect(0, 0, 420, 230), slate, 2, [28, 14]);
  for (let x = 48; x < 400; x += 96) {
    paint(arch(x, 19, 49, 209, 12), slate, 3, [18, 10]);
    paint(arch(x, 25, 45, 190, 3), stone, 3);
    drum(x - 54, 96, 12, 135, slate, 3, [14, 14]);
    if (x === 48 || x === 240) lancet(kit, x, 48 + roll(15), 14, 127);
    for (let i = -32; i <= 32; i += 16) paint(arch(x + i, 180, 8, 48, 3), slate, 2);
  }
  // Successive teeth leave thin slivers of volcanic sky between the ridges.
  for (let x = 400; x < F.w; x += 41) {
    spire(kit, x, 82 + roll(78), 32, 238, x > 600 ? red : stone, 1);
  }
  for (let x = 370; x < F.w; x += 16 + roll(25)) {
    spire(kit, x, roll(80) + 30, 18 + roll(25), -20, glass, 2);
    spire(kit, x, roll(105) + (x < 600 ? 112 : 44), 20 + roll(34), 247, glass, 2);
  }
  for (const [x, y, w] of [
    [407, 55, 7],
    [448, 84, 15],
    [473, 82, 3],
    [551, 32, 11],
    [582, 88, 5],
  ]) {
    const sheet = shapeFn(x, y, w, 225 - y, (i, j) => +(i > x + Math.sin(j * 0.18)));
    paint(sheet, fire, 2, null, formRound({ of: 'cylinder', box: [x, y, w, 220 - y] }), { emis: 88 });
    for (let i = 0; i < w; i += 3) {
      const start = y + roll(24);
      pen(105).rect(x + i, start, 1, 75 + roll(48), fire[3]);
    }
    spire(kit, x, y + 12, w + 12, -15, glass, 2);
  }
  for (let x = 560; x < F.w; x += 87) hoard(kit, x, x + 136, 222, 30 + roll(44), false);
}

function forge(kit) {
  const { pen, drum, paint, roll } = kit;
  for (const [x, y, w] of [
    [531, 42, 42],
    [688, 72, 54],
    [848, 21, 38],
    [961, 100, 48],
  ]) {
    drum(x - 14, y + 43, 108, 16, iron, 2, null, true);
    for (let i = x; i < x + 94; i += 28) drum(i, y + 41, 5, 20, iron, 3);
    drum(x, y, w, 233 - y, glass, 3, [20, 10]);
    for (const dy of [0, 10, 75, 82]) {
      drum(x - 4, y + dy, w + 8, 6, iron, 2);
      for (let i = x; i < x + w; i += 8) pen().rect(i, y + dy + 2, 2, 2, iron[4]);
    }
    paint(arch(x + w / 2, 148, 14, 62), fire, 2, [12, 6], null, { emis: 74 });
    for (let i = -10; i <= 10; i += 5) drum(x + w / 2 + i, 158, 3, 54, iron, 1);
    for (let i = 0; i < 3; i++) pen(75).rect(x + 6 + i * 8, y + 24, 3, 10 + roll(14), fire[2]);
  }
  for (const [x, y] of [
    [604, 74],
    [646, 119],
    [800, 51],
    [921, 98],
  ]) {
    const b = pen();
    for (let j = 0; j < y; j += 6) b.rect(x - 1, j, 3, 5, iron[1]).rect(x, j + 3, 1, 4, iron[3]);
    for (let i = -12; i <= 12; i += 6) {
      b.line(x, y, x + i, y + 10, iron[1]);
      drum(x + i, y + 10, 3, 32, iron, 2);
    }
    for (const j of [8, 14, 38, 42]) drum(x - 14, y + j, 31, 3, iron, 2, null, true);
    b.rect(x - 3, y + 26, 8, 9, iron[1]).disc(x + 1, y + 23, 4, stone[3]);
  }
}

function arcade({ layers, seed }) {
  const kit = workshop(layers.mid, Z.BG1, seed);
  // Deep reveal at the eastern end masks the distant falls at spawn.
  kit.paint(shapePoly([409, 0, 523, 0, 506, 114, 495, 224, 413, 224]), slate, 2, [24, 12]);
  for (const x of [104, 312, 520]) {
    kit.paint(arch(x, -20, 104, 154, 16), slate, 2, [22, 12]);
    kit.paint(arch(x, -3, 95, 150, 4), stone, 3);
  }
  for (const x of [16, 207, 416]) pillar(kit, x, 93, 28, slate);
  for (const [x, y] of [
    [73, 163],
    [267, 139],
    [489, 175],
  ])
    pillar(kit, x, y, 18, slate, true);
  lancet(kit, 143, 40, 22, 132);
  lancet(kit, 357, 52, 18, 124);
  forge(kit);
  // Split velvet standards between the basalt talons, with a gilded
  // winged diamond motif repeated on the altar.
  for (const x of [1136, 1340]) {
    kit.paint(
      shapePoly([x - 23, 0, x + 23, 0, x + 20, 109, x + 9, 97, x, 118, x - 10, 98, x - 21, 104]),
      red,
      2,
      null,
      formRound({ of: 'cylinder', box: [x - 23, 0, 46, 118] }),
    );
    for (const d of [-1, 1]) {
      const b = kit.pen(33);
      b.line(x + d * 19, 0, x + d * 17, 95, gold[2]);
      b.line(x, 49, x + d * 6, 62, gold[3]).line(x + d * 6, 62, x, 83, gold[3]);
      for (let j = 0; j < 3; j++) {
        b.line(x + d * 5, 61 + j * 6, x + d * (15 - j * 2), 48 + j * 9, gold[3], 2);
      }
    }
  }
  for (const x of [1034, 1238, 1442]) {
    pillar(kit, x, 45, 36, glass);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = 64 + i * 13;
        kit.paint(
          shapePoly([
            x,
            y,
            x + side * 39,
            y - 23,
            x + side * 48,
            y - 46,
            x + side * 49,
            y - 14,
            x + side * 18,
            y + 17,
          ]),
          glass,
          3,
          [18, 12],
        );
        kit.pen(45).line(x + side * 20, y + 9, x + side * 44, y - 15, gold[3]);
      }
    }
    spire(kit, x, 5, 21, 70, glass, 2);
  }
  for (let x = 930; x < 1480; x += 112) hoard(kit, x, x + 194, 225, 31 + kit.roll(40), true);
}

export const brackets = [
  [91, 174],
  [253, 158],
  [427, 182],
  [614, 162],
  [789, 177],
  [1121, 179],
  [1440, 166],
  [1764, 156],
  [1988, 169],
  [2240, 162],
];

function buttresses({ layers, seed }) {
  // Keep overlapping torch pools below clipping on the non-casting wall stone.
  const kit = workshop(layers.surface, Z.WALL, seed, { receive: 0.75 });
  for (const [x, y] of brackets) {
    const ramp = x < 840 ? stone : glass;
    const l = x - 23;
    kit.drum(l, 0, 22, 225, ramp, 2, [22, 19]);
    for (const dx of [0, 15]) kit.drum(l + dx, 0, 6, 224, ramp, 3, [8, 33]);
    for (const j of [22, 32, y - 26, y - 21, 206, 216]) kit.drum(l - 4, j, 30, 6, ramp, 3);
    if (x < 840) {
      for (let i = 0; i < 12; i++) kit.pen().rect(l + kit.roll(22), 38, 2, kit.roll(38), moss[1 + kit.roll(2)]);
    }
  }
  // Toothed lintel and channels for the raised gate.
  kit.drum(815, 0, 32, 150, glass, 3, [22, 12]);
  for (const y of [118, 127, 143, 149]) kit.drum(809, y, 44, 5, iron, 3);
}

function masonry({ layers, surface: s, seed }) {
  const P = layers.surface;
  const { paint, pen, roll } = workshop(P, Z.SURFACE, seed);
  for (const [left, right, ramp] of [
    [0, 840, stone],
    [840, 1680, glass],
    [1680, 2400, glass],
  ]) {
    const body = shapeFn(left, 0, right - left, s.h, (x, y) => s.solid[y * s.w + x]);
    paint(
      body,
      ramp,
      3,
      left === 1680 ? [38, 15] : [24, 10],
      formRelief({ surface: s, round: 5, bumps: [[0.04, 6]], seed }),
      { occ: 255, wear: 0.35 },
    );
  }
  for (const { x, y, len, kind } of s.tops) {
    if (y < 16 || y > 230 || kind > 2) continue;
    const ramp = x < 840 ? stone : glass;
    if (kind === 2) {
      paint(shapeRect(x, y, len, 8), ramp, 3, [16, 8], null, { occ: 255 });
      for (const dx of [6, len - 22])
        paint(shapePoly([x + dx, y + 8, x + dx + 16, y + 8, x + dx + 8, y + 16]), ramp, 3);
    }
    for (let start = x; start < x + len; ) {
      const w = Math.min(x + len - start, 16 + roll(19));
      const cap = start < 840 ? slate : start < 1680 ? stone : iron;
      paint(shapeRect(start, y, w, 3), cap, 4, null, formPlane({ pitch: 60 }), {
        occ: 255,
        light: { gloss: 0.55 },
      });
      pen(0, 255).rect(start, y, 1, 4, ramp[1]);
      if (start < 840 && roll(3)) {
        for (let j = 0; j < w / 2; j += 2)
          pen(0, 255).rect(start + j, y + 2, 2, 1 + roll(6), moss[2 + roll(2)]);
      }
      if (start >= 1680) pen(38, 255).rect(start + 1, y + 3, w - 1, 1, gold[3]);
      start += w;
    }
  }
  // Cluster coins at the outer edges of the arena, leaving the floor
  // silhouette continuous and the centre clear for the boss.
  for (const x of [1760, 1810, 1946, 2238, 2320]) {
    for (let j = 0; j < 10; j++) {
      const u = x + roll(39);
      for (let k = 0; k <= roll(4); k++) {
        pen().rect(u, 222 - k * 2, 5, 2, u > 2180 ? gold[1] : wood[1]);
        pen(u > 2180 ? 35 : 0).rect(u, 222 - k * 2, 4, 1, u > 2180 ? gold[3] : wood[2]);
      }
    }
  }
  for (let x = 15; x < 2395; x += 24 + roll(41)) {
    if ((x > 957 && x < 1080) || (x > 1237 && x < 1384)) continue;
    let u = x;
    const hot = x >= 840;
    for (let y = 228; y < 270; y += 7) {
      const v = u + roll(13) - 6;
      pen(0, 255).line(u + 1, y, v + 1, y + 7, glass[0]);
      pen(hot ? 110 : 0, 255).line(u, y, v, y + 7, hot ? fire[1 + roll(3)] : slate[1]);
      if (!roll(3)) pen(hot ? 65 : 0, 255).line(u, y, u + 8, y + 3, hot ? fire[2] : slate[1]);
      u = v;
    }
  }
  // Chip the edge of each open channel into a row of dark basalt teeth.
  for (const [start, end] of [
    [960, 1080],
    [1240, 1384],
  ]) {
    for (let x = start; x < end; x += 7) {
      paint(shapePoly([x, 255, x + roll(6), 241 + roll(10), x + 10, 255]), glass, 3);
    }
  }
  // A thin reflective apron carries the static stone reflection below
  // the live waterline, whose mirror pass also catches the moving actors.
  paint(shapeRect(350, 224, 140, 9), water, 2, null, formPlane({ pitch: 60 }), {
    occ: 255,
    light: { reflect: 0.5, gloss: 0.65, receive: 0.5 },
  });
  bakeReflection(P, P, { line: 214, x: 350, y: 224, w: 140, h: 9, stretch: 5, onMat: true, seed });
  bakeOcclusion(P);
}

function frame({ layers, seed }) {
  const kit = workshop(layers.fore, Z.FORE, seed);
  for (let x = 0; x < layers.fore.w; x += 42 + kit.roll(95)) {
    for (let i = 0; i < 5; i++) {
      spire(kit, x + i * 9, 12 + kit.roll(27), 7 + kit.roll(9), -6, glass, 0);
      spire(kit, x + i * 13, 249 + kit.roll(19), 14, 281, glass, 0);
    }
  }
}

export const stages = [vaults, arcade, buttresses, masonry, frame].map((paint) => ({
  name: paint.name,
  paint,
}));
