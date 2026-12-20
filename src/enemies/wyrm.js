import {
  RAMP_DRAGON_SCALE as D,
  RAMP_DRAGON_BELLY as A,
  RAMP_DRAGON_WING as W,
  RAMP_OBSIDIAN as O,
  RAMP_BONE as B,
  RAMP_EMBER as F,
  OUTLINE_DARK as ink,
  LIGHT_DRAGON_FIRE,
  LIGHT_GOLD,
} from '../palette.js';
import { rig, stunStars } from './art.js';
import { BOSS_ARENA } from '../state.js';
import { skull, slamWarning, slamX } from './dragon.js';

function wing(p, b, near) {
  const { line, poly } = p;
  const flying = b.active && b.state !== 'staggered' && b.y < 198;
  const glide = b.state === 'dive';
  const phase = b.wingPhase + (near ? 0 : 0.26);
  const lift = glide ? 0.32 : flying ? Math.sin(phase) : -0.25;
  const lag = glide || !flying ? 0 : Math.cos(phase);
  const elbow = near ? -12 : 10,
    bend = -19 - lift * 7;
  const x = (near ? -8 : 20) - lag * 5,
    y = -34 - 12 * lift;
  const spread = (near ? 1 : 0.77) * (flying ? 1 : 0.73);
  const ribs = [
    [-42, 12],
    [-40, 27],
    [-30, 36],
    [-18, 39],
  ];
  let lastX = elbow,
    lastY = bend;
  for (let i = 0; i < 4; i++) {
    const [u, v] = ribs[i];
    const endX = x + u * spread - 3 * lift;
    const endY = y + v * (0.78 + 0.22 * lift) + lag * (9 - i * 2);
    // Each bay is two triangles meeting at an inset trailing cusp.
    const midX = (lastX + endX) * 0.4 + x * 0.2,
      midY = (lastY + endY) * 0.4 + y * 0.2;
    poly(W[near ? 1 : 0], [x, y, lastX, lastY, midX, midY]);
    poly(W[near ? 2 : 1], [x, y, midX, midY, endX, endY]);
    line(midX, midY, endX, endY, 1, ink);
    line(x, y, endX, endY, 3, ink);
    line(x, y, endX + 1, endY - 1, 1, near ? D[4] : D[3]);
    lastX = endX;
    lastY = endY;
  }
  poly(W[1], [x, y, lastX, lastY, 2, -4]);
  line(x, y, lastX, lastY, 2, ink);
  line(1, -5, elbow, bend, 7, ink);
  line(elbow, bend, x, y, 6, ink);
  line(1, -5, elbow, bend, 5, D[2]);
  line(elbow, bend, x, y, 4, D[3]);
  line(elbow + 1, bend, x + 1, y, 1, A[3]);
  poly(B[3], [x - 3, y, x + 2, y + 2, x + 4, y - 8]);
}

function tail(p, b) {
  const { line, poly, glint } = p;
  const slamming = b.state === 'slam',
    landed = b.move === 'slam' && b.state === 'recover';
  let x = -12,
    y = 1;
  for (let i = 1; i <= 7; i++) {
    const t = i / 7,
      u = -12 - 5 * t * 7;
    let v = 2 + 5 * t + 10 * t * Math.sin(b.wingPhase * 0.64 - i * 0.65);
    if (slamming) v -= Math.sin((Math.PI * b.timer) / b.duration) * 31 * t;
    if (landed || slamming) {
      const weight = landed ? Math.max(0, 1 - b.timer * 2) : (b.timer / b.duration) ** 12;
      v += (17 * t - v) * weight;
    }
    const w = 13 - 10 * t;
    line(x, y, u, v, w + 2, ink);
    line(x, y, u, v, w, D[2]);
    line(x, y - w / 4, u, v - w / 4, w / 3, D[3]);
    poly(O[4], [u, v - w / 3, u + 4, v - w / 3, u - 3, v - w / 2 - 4]);
    x = u;
    y = v;
  }
  poly(ink, [x + 3, y, x + 2, y - 7, x - 12, y + 1, x, y + 6]);
  poly(O[4], [x + 2, y, x + 1, y - 6, x - 11, y + 1, x, y + 5]);
  poly(O[2], [x, y, x - 11, y + 1, x, y + 5]);
  line(x, y, x - 8, y + 1, 1, F[3], 120);
  if (slamming) glint(x - 4, y);
}

function legs(p, b, near) {
  const { line, poly, oval, glint } = p;
  const extended = b.state === 'dive' || b.y >= 198;
  const lift = extended ? 0 : 4 + 2 * Math.cos(b.wingPhase);
  for (const side of [-1, 1]) {
    const x = side * 10 + (near ? -2 : 4);
    const knee = x - side * 4,
      foot = x + (extended ? 3 : -5),
      y = 19 - lift;
    oval(x, 4, 5, 6, D[near ? 3 : 1]);
    line(x, 4, knee, 12, 6, D[near ? 2 : 1]);
    line(knee, 12, foot, y - 1, 6, ink);
    line(knee, 12, foot, y - 1, 4, D[near ? 3 : 2]);
    line(foot, y - 1, foot + 4, y - 1, 3, O[4]);
    for (let i = 0; i < 2; i++) {
      const u = foot + i * 3;
      poly(B[near ? 4 : 2], [u, y - 2, u + 3, y - 2, u + 5, y + 2]);
    }
    if (near && b.state === 'swoop') glint(foot + 4, y);
  }
}

function neck(p, b, h) {
  const { line, poly, oval } = p;
  let x = 9,
    y = -3;
  for (let i = 1; i <= 5; i++) {
    const t = i / 5,
      w = 8 - t * 3.5;
    const u = 9 + (h.u - 9) * t + 2 * Math.sin(t * 6.28);
    const v = -3 + (h.v + 3) * t + Math.sin(t * 3.14) * Math.sin(b.wingPhase) * 2;
    poly(O[4], [u - w, v, u - 1, v - w / 2, u - w - 4, v - w - 4]);
    line(x, y, u, v, w * 2 + 2, ink);
    line(x, y, u, v, w * 2, D[2]);
    oval(u, v, w, w, D[3]);
    line(u + w * 0.55, v + 1, u + 1, v + w * 0.75, 4, ink);
    line(u + w * 0.55, v + 1, u + 1, v + w * 0.75, 2, A[3], 28);
    poly(D[1], [u - w, v - 2, u - 1, v - 2, u - w * 0.6, v + 2]);
    x = u;
    y = v;
  }
}

function head(r, b, h) {
  const { line, oval, poly, light, glint } = rig(r, h.x, h.y, b.facing, b.flash);
  const gape = 2 + b.charge * 7;
  const chin = 12 - b.charge * 3;
  poly(B[3], [-1, -3, 3, -5, -9, -14]);
  oval(0, 0, 9, 7, ink);
  oval(0, 0, 8, 6, D[3]);
  poly(B[4], [-6, -1, -1, -5, -17, -10]);
  poly(A[2], [-6, -1, -1, -5, -12, -7]);
  poly(O[3], [-4, 0, -12, 1, -5, 4]);
  poly(ink, [1, 1, 13, 1, chin, gape + 3, 1, 4]);
  line(2, 3, chin, gape + 3, 3, D[3]);
  line(3, 3, chin, gape + 2, 1, A[3]);
  if (b.charge > 0) {
    oval(7, 3 + gape / 3, 5, gape / 2, F[3], 165);
    oval(8, 3 + gape / 3, 3, gape / 3, F[5], 215);
    if (b.charge > 0.6) glint(12, 5, 5);
  }
  poly(D[3], [1, -4, 13, -2, 15, 2, 1, 2]);
  poly(D[4], [-5, -4, 5, -6, 9, -3, 0, -1]);
  line(-1, -2, 5, 0, 3, ink);
  line(1, -2, 4, -1, 1.5, F[4], 165);
  oval(3, -1, 1, 1, F[5], 200);
  line(11, -1, 13, -1, 1, ink);
  for (const x of [5, 10, 13]) poly(B[4], [x - 2, 2, x + 1, 2, x, 5]);
  if (b.state === 'breath') {
    const heat = b.charge;
    oval(12, 5, 5 + heat * 4, 3 + heat * 4, F[3], 190);
    oval(12, 5, 3 + heat * 3, 2 + heat * 3, F[5], 255);
    glint(12, 5, 6 + heat * 6);
    for (let i = 0; i < 10; i++) {
      const t = (heat * 1.6 + i * 0.31) % 1;
      const x = 12 + Math.sin(i * 7 + t * 3) * (5 + 9 * t);
      line(x, 4 - t * 28, x, 6 - t * 28, 1, F[t < 0.6 ? 5 : 3], 210);
    }
    light(12, 5, LIGHT_DRAGON_FIRE, 64 + heat * 60, 1 + heat);
  }
  light(10, 4, LIGHT_GOLD, 38 + b.charge * 74, 0.2 + b.charge * 0.85);
}

function slamMarker(r, b) {
  const remaining = b.duration - b.timer;
  if (remaining > slamWarning) return;
  const { line, light, glint } = rig(r, slamX(b), BOSS_ARENA.floorY - 1);
  const t = 1 - remaining / slamWarning;
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 6);
  for (const dir of [-1, 1]) {
    let y = 0;
    for (let i = 0; i < 6; i++) {
      const x = dir * i * 7;
      const next = i % 2 ? 2 : -2;
      line(x, y, x + dir * 7, next, 3, F[2], 145);
      line(x, y, x + dir * 7, next, 1, F[pulse > 0.5 ? 5 : 4], 240);
      y = next;
    }
  }
  const radius = 30 - 22 * t;
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, c = (i + 1) * Math.PI / 12;
    line(radius * Math.cos(a), 6 * Math.sin(a), radius * Math.cos(c), 6 * Math.sin(c), 1, F[5], 235);
  }
  glint(0, -2, 5 + pulse * 4);
  light(0, -4, LIGHT_DRAGON_FIRE, 80, 1 + pulse);
}

export function drawDragon(r, b) {
  const p = rig(r, b.x, b.y, b.facing, b.flash);
  const { oval, line, poly, light } = p;
  const pulse = (1 + Math.sin(b.wingPhase * 1.4)) / 2;
  const heat = Math.round(160 + (b.phase - 1) * 25 + 15 * pulse);
  wing(p, b, false);
  tail(p, b);
  legs(p, b, false);
  wing(p, b, true);
  oval(-1, 0, 20, 12.5, ink);
  oval(-3, -2, 17, 10, D[3]);
  const h = skull(b);
  neck(p, b, h);
  for (let i = 0; i < 4; i++) {
    const x = -17 + 5 * i;
    poly(i % 2 ? O[3] : D[2], [x, -6, x + 8, -10, x + 6, 1, x + 1, 4]);
    line(x, -6, x + 1, 4, 1, ink);
    line(x + 1, 4, x + 6, 1, 1, ink);
    line(x, -6, x + 8, -10, 1, D[4]);
    line(x + 3, 6, x + 6, 9, 2, A[3], heat / 3);
    if (b.phase === 3) {
      line(x, -5, x + 4, -2, 1, F[4], heat);
      line(x + 4, -2, x + 1, 3, 1, F[3], heat);
    }
  }
  legs(p, b, true);
  oval(6, 1, 9, 11, ink);
  for (let i = -2; i <= 2; i++) {
    const w = 8 - Math.abs(i) * 2;
    line(6 - w, i * 3, 6, i * 3 + 3, 2, A[3], heat);
    line(6 + w, i * 3, 6, i * 3 + 3, 2, F[3], heat);
  }
  oval(6, 1, 3 + pulse, 5, F[4], heat);
  oval(6, 1, 2, 3, F[5], heat);
  light(6, 1, LIGHT_DRAGON_FIRE, 145, 0.55 + pulse * 0.22 + b.phase * 0.08);
  head(r, b, h);
  if (b.state === 'staggered') stunStars(p, h.u, h.v - 19, 14, b.timer);
  if (b.state === 'slam') slamMarker(r, b);
}
