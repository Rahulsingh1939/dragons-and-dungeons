import { createHero, waveStrip, ribbonDraw, Z } from '../../engine/pixelcore.js';
import {
  RAMP_STEEL as steel, RAMP_CRIMSON as red, RAMP_GOLD as gold, RAMP_EMBER as fire,
  RAMP_FROST as ice, OUTLINE_DARK,
} from '../palette.js';
import { VIEW_H } from '../state.js';

export const HERO_H = 26;

export function createKnight(world) {
  const rig = createHero({
    H: HERO_H, build: 1.24, head: 0.31, skin: steel, top: steel, legs: steel,
    outline: OUTLINE_DARK, name: 'hero', z: Z.HERO, eyes: false, folds: 0,
    ground: (x, y) => world.map.groundBelow(x, y - 2, VIEW_H),
    parts: {
      helm: { ramp: steel, finish: 'metal', layer: 'head' },
      plume: { ramp: red, layer: 'head' },
      plate: { ramp: steel, finish: 'metal', layer: 'front' },
      trimGold: { ramp: gold, layer: 'front' },
    },
    drawHead(fig, J) {
      const u = J.headU, v = J.headV, { helm, plume } = fig.part;
      fig.capsule(u, v + 3, u - 3, v + 6, 1, 1.8, plume);
      fig.capsule(u - 3, v + 6, u - 10, v + 4, 1.8, 0.5, plume);
      fig.poly([u-4,u-4,u-2,u+2,u+4,u+4,u+1], [v-3,v+2,v+4,v+4,v+2,v-3,v-4], 7, helm);
    },
    add(fig, J, layer) {
      if (layer !== 'front') return;
      const { plate, trimGold } = fig.part;
      for (let i = 0; i < 2; i++) fig.ellipse(J.shU[i], J.shV[i], 3, 2.4, plate);
      fig.capsule(J.chestU + 1, J.chestV, 1, J.hipV + 1, 1.3, 0.6, plate);
      fig.capsule(-3, J.hipV, 3, J.hipV, 1, 1, trimGold);
    },
  });
  const xs = new Float32Array(12), ys = new Float32Array(12);
  const wind = new Float32Array(2), neck = new Float64Array(2);
  let phase = 0;
  function updateCape(a, dt) {
    const { R } = rig;
    R.at(R.J.neckU, R.J.neckV, neck);
    world.wind.sample(a.x, a.y, wind);
    const speed = Math.min(1, Math.abs(a.vx - wind[0]) / 155);
    phase = dt ? (phase + dt * (1.3 + speed)) % 1 : 0;
    waveStrip(xs, ys, xs.length, rig.x + neck[0], rig.y + neck[1],
      -a.facing * (0.65 + speed), 1 - 0.53*speed - a.vy/460 + wind[1]/150,
      16 + 7*speed, 1 + 2.5*speed, 1.15, phase, 2);
  }
  function drawCape(b) {
    const fold = { min: 0.82, twist: 1.4, cyc: phase };
    b.style({ z: Z.HERO + 0.005, occ: 0, emis: 0 });
    ribbonDraw(b, xs, ys, xs.length, 7, 12, [OUTLINE_DARK], fold);
    b.style({ z: Z.HERO + 0.004, occ: 0, emis: 12 });
    ribbonDraw(b, xs, ys, xs.length, 5, 10, red, { ...fold, base: 3 });
  }
  return Object.assign(rig, { updateCape, drawCape });
}

// Drive the near arm through its IK target. Project the actual grip after posing.
export function poseKnight(rig, c) {
  const p = rig.R.pose;
  const swing = c.attackTimer > 0 || c.plunging;
  p.hands[0] = swing ? 8 : 5;
  p.hands[1] = swing ? 14 + 3 * Math.sin(c.bladeAngle) : 13;
  if (c.guarding) { p.hands[2] = 7; p.hands[3] = 14; }
  rig.R.build();
}

export function drawKnight(r, rig, c, run) {
  rig.drawCape(r.batch);
  // Back the posed armor with ink so bright scenery cannot break its contour.
  const list = rig.R.fig.G.list;
  const rootX = Math.round(rig.x), rootY = Math.round(rig.y);
  r.batch.style({ z: Z.HERO + 0.002, occ: 0, emis: 0 });
  for (let i = 0; i < list.n; i++) {
    r.batch.rect(rootX + list.rx[i] - 1, rootY + list.ry[i] - 1,
      list.rw[i] + 2, list.rh[i] + 2, OUTLINE_DARK);
  }
  rig.draw(r);
  const { R } = rig, { J } = R, d = c.facing;
  const pt = new Float64Array(2);
  const b = r.batch;
  b.style({ z: Z.HERO - 0.008, occ: 0, emis: 0 });
  R.at(J.headU, J.headV, pt);
  const x = Math.round(rig.x + pt[0]), y = Math.round(rig.y + pt[1]);
  b.rect(x + (d > 0 ? -1 : -5), y - 1, 7, 3, OUTLINE_DARK);
  b.rect(x + d * 2, y + 2, 1, 2, steel[1]);
  // Keep the steel glints inside the rig's one-pixel silhouette.
  b.style({ z: Z.HERO - 0.009, occ: 0, emis: 140 });
  b.rect(x - 2, y - 3, 4, 1, steel[4]);
  b.rect(x + (d > 0 ? 0 : -3), y - 2, 4, 1, steel[4]);
  for (let i = 0; i < 2; i++) {
    R.at(J.shU[i], J.shV[i], pt);
    b.rect(Math.round(rig.x + pt[0]) - 1, Math.round(rig.y + pt[1]) - 1, 3, 1, steel[4]);
  }
  R.at(J.chestU, J.chestV, pt);
  b.rect(Math.round(rig.x + pt[0]) + d, Math.round(rig.y + pt[1]), 1, 3, steel[4]);
  b.style({ z: Z.HERO - 0.009, occ: 0, emis: 205 });
  b.rect(x + (d > 0 ? 0 : -5), y, 5, 1, fire[3]);
  b.rect(x + (d > 0 ? 2 : -4), y, 2, 1, fire[5]);

  R.at(J.handU[0], J.handV[0], pt);
  const hx = Math.round(rig.x + pt[0]), hy = Math.round(rig.y + pt[1]);
  const a = c.bladeAngle, cos = Math.cos(a), sin = Math.sin(a);
  function stroke(u, v, size, color) {
    b.rect(Math.round(hx + d * (u*cos - v*sin)), Math.round(hy - u*sin - v*cos), size, size, color);
  }
  const pyro = run.classId === 'pyromancer';
  const hot = c.plunging || run.relics.includes('SUNFIRE SIGIL') || (c.comboStep === 3 && c.attackTimer);
  b.style({ z: Z.HERO - 0.01, occ: 0, emis: 0 });
  for (let i = -4; i <= 4; i++) stroke(i, 0, 2, steel[1]);
  stroke(-4, 0, 2, gold[3]);
  for (let i = -4; i <= 4; i++) stroke(3 + Math.abs(i)*0.25, i, 2, gold[3]);
  stroke(3, 0, 2, red[3]);
  b.style({ z: Z.HERO - 0.011, occ: 0, emis: 44 });
  for (let i = 5; i <= 21; i++) stroke(i, 0, i < 19 ? 3 : 2, hot ? fire[3] : steel[2]);
  b.style({ z: Z.HERO - 0.012, occ: 0, emis: 180 });
  for (let i = 5; i <= 22; i++) stroke(i, 1, i < 19 ? 2 : 1, hot ? fire[5] : ice[4]);
  for (let i = 6; i < 16; i += 3) stroke(i, 0, 1, pyro ? fire[4] : ice[3]);
  return { x: hx + d*16*cos, y: hy - 16*sin };
}
