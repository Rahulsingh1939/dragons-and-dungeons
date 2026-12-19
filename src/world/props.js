import { Z, createLamp, createHanger, createWaterSurface } from '../../engine/pixelcore.js';
import { EVENTS } from '../state.js';
import {
  RAMP_IRON as iron,
  RAMP_EMBER as fire,
  RAMP_GOLD as gold,
  RAMP_WOOD as wood,
  RAMP_WATER as water,
  RAMP_FROST as rune,
  RAMP_ASHLAR as stone,
  LIGHT_TORCH,
  LIGHT_LAVA,
  LIGHT_GOLD,
  LIGHT_FROST,
} from '../palette.js';
import { brackets } from './architecture.js';

const base = { z: Z.PROP, occ: 0, emis: 0, shade: 'flat', outline: null };
const closedGate = { ...base, occ: 255 };
const glow = { ...base, emis: 116 };
const spark = { ...base, emis: 180 };

function brazier(b, x, y) {
  b.style(base);
  for (const side of [-1, 1]) {
    b.line(x, y, x + side * 9, y + 13, 1, iron[3]);
    b.line(x + side * 9, y + 13, x + side * 4, y + 19, 2, iron[2]);
  }
  b.rect(x - 9, y + 12, 19, 3, iron[2]);
  b.rect(x - 6, y + 15, 13, 3, iron[1]);
  b.rect(x - 4, y + 18, 9, 2, gold[2]);
  b.style(glow);
  b.rect(x - 7, y + 11, 15, 2, fire[3]);
  b.rect(x - 4, y + 8, 9, 4, fire[4]);
  b.rect(x - 1, y + 5, 3, 6, fire[5]);
}

function chest(b, c, t) {
  const { x, y, lid } = c;
  const top = y - 13 - Math.round(lid * 5);
  b.style(base);
  b.rect(x - 11, top, 22, 7, iron[1]);
  for (let i = -9; i < 9; i += 4) b.rect(x + i, top + 1, 3, 6, wood[3]);
  b.rect(x - 9, top - 1, 18, 2, gold[3]);
  b.rect(x - 11, y - 9, 22, 9, iron[0]);
  for (let i = 0; i < 2; i++) b.rect(x - 10, y - 7 + i * 3, 20, 2, wood[2 + i]);
  for (const dx of [-8, 6]) {
    b.rect(x + dx, top, 3, 7, iron[3]);
    b.rect(x + dx, y - 8, 3, 8, iron[3]);
    b.rect(x + dx + 1, y - 4, 1, 1, gold[4]);
  }
  b.rect(x - 11, y - 2, 22, 1, gold[2]);
  b.style(c.opened ? base : glow);
  b.rect(x - 11, top + 5, 22, 1, gold[3]);
  b.rect(x - 2, top + 4, 5, 4, gold[4]);
  b.rect(x, top + 5, 1, 2, iron[0]);
  if (!c.opened) {
    const phase = (t + x) % 2;
    const dx = phase < 1 ? -7 : 6;
    const dy = Math.round((phase % 1) * 9);
    b.style(spark);
    b.rect(x + dx - 1, y - 17 - dy, 3, 1, fire[5]);
    b.rect(x + dx, y - 18 - dy, 1, 3, fire[5]);
  }
}

function gate(b, { portcullis: p, lever: l }) {
  b.style(base);
  b.rect(l.x - 9, l.y - 4, 19, 4, iron[3]);
  b.rect(l.x - 6, l.y - 7, 13, 4, iron[2]);
  const tip = l.x + (l.pulled ? 7 : -7);
  b.line(l.x, l.y - 6, tip, l.y - 18, 3, iron[4]);
  b.circle(l.x, l.y - 6, 3, gold[3]);
  b.style(glow);
  b.circle(tip, l.y - 18, 3, l.pulled ? gold[4] : rune[3]);
  const x = p.x + 7;
  const bottom = p.y + Math.round(p.h * (1 - p.openAmount));
  if (bottom <= p.y) return;
  b.style(p.openAmount === 0 ? closedGate : base);
  for (let dx = -9; dx <= 9; dx += 6) {
    b.rect(x + dx - 1, p.y, 3, bottom - p.y, iron[1]);
    b.rect(x + dx - 1, p.y, 1, bottom - p.y, iron[4]);
    if (bottom > p.y + 6) b.rect(x + dx - 2, bottom - 6, 5, 3, iron[2]);
  }
  for (let j = bottom - 12; j > p.y; j -= 23) {
    b.rect(x - 12, j, 25, 4, iron[2]);
    for (let k = -9; k <= 9; k += 6) b.rect(x + k, j + 1, 2, 1, gold[4]);
  }
  const y = bottom - 34;
  if (y < p.y + 12) return;
  b.circle(x, y, 12, iron[1]);
  b.circle(x, y, 10, gold[2]);
  b.circle(x, y, 9, iron[0]);
  b.style(spark);
  const c = l.pulled ? gold[4] : rune[3];
  for (const d of [-1, 1]) {
    b.line(x, y - 7, x + d * 4, y - 2, 1, c);
    b.line(x + d * 4, y - 2, x, y + 2, 1, c);
  }
  b.rect(x, y - 5, 1, 12, c);
}

function shrine(b, { x, y, used }, t) {
  b.style(base);
  b.rect(x - 9, y - 15, 18, 15, stone[2]);
  for (let i = -7; i <= 7; i += 4) b.rect(x + i, y - 14, 2, 12, stone[4]);
  for (const dy of [-18, -4]) {
    b.rect(x - 13, y + dy, 26, 4, stone[3]);
    b.rect(x - 12, y + dy, 24, 1, gold[3]);
  }
  const cy = y - 33 + Math.round(2 * Math.sin(3 * t));
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    b.line(
      x + 11 * Math.cos(a),
      cy + 11 * Math.sin(a),
      x + 14 * Math.cos(a),
      cy + 14 * Math.sin(a),
      1,
      gold[3],
    );
  }
  b.style(used ? base : spark);
  for (let j = -8; j <= 8; j++) {
    const w = 5 - Math.floor(Math.abs(j) * 0.6);
    b.rect(x - w, cy + j, w, 1, used ? iron[3] : fire[3]);
    b.rect(x, cy + j, w, 1, used ? iron[2] : fire[4]);
  }
  b.rect(x - 1, cy - 4, 2, 8, used ? iron[4] : fire[5]);
}

function magma(b, zone, t) {
  const { x, y, w, h } = zone;
  // The solid lip of each bridge masks the raised surface beneath it.
  b.style({ ...base, emis: 91 });
  b.rect(x, y, w, h, fire[2]);
  for (let i = 0; i < w; i += 4) {
    const crest = Math.round(Math.sin(i * 0.16 + t * 3) + Math.sin(i * 0.41 - t * 2));
    b.rect(x + i, y + crest, 4, 4, fire[4]);
    b.rect(x + i, y + crest + 4, 4, 4 + crest, fire[3]);
    for (let j = 0; j < 3; j++) {
      const dy = 12 + 9 * j + Math.round(2 * Math.sin(i * 0.23 + j + t));
      b.rect(x + i, y + dy, 4, 4, fire[(i / 4 + j) % 5 ? 1 : 2]);
    }
  }
  for (let i = 0; i < 6; i++) {
    const phase = (t * 0.76 + i * 0.37) % 1;
    const u = x + 6 + ((i * 47) % (w - 12));
    if (phase > 0.7) b.circle(u, y + 2 - Math.round(12 * (phase - 0.7)), 2, fire[4]);
  }
}

// Reflect the two panes separately, leaving a dark break for the mullion.
function shimmer(fx, pool, zone, cx, t) {
  if (cx < zone.x - 20 || cx > zone.x + zone.w + 20) return;
  fx.style({ blend: 'add', lit: false, gain: 1, z: 0, air: false });
  for (let row = 0; row < 5; row++) {
    const phase = t * 3 + row * 2.4;
    const drift = Math.round(3 * Math.sin(phase));
    for (const side of [-1, 1]) {
      const pulse = 0.5 + 0.5 * Math.cos(phase + side);
      const x = cx + drift + side * (9 - row);
      const y = Math.round(pool.heightAt(x)) + 1 + row * 2;
      const half = 1 + Math.round((5 - row) * pulse);
      const left = Math.max(zone.x, x - half);
      const right = Math.min(zone.x + zone.w, x + half + 1);
      if (right > left && y < zone.y + zone.h)
        fx.rect(left, y, right - left, 1, water[4], 0.35 + 0.6 * pulse);
    }
  }
}

function air(fx, t, cam, zones) {
  fx.style({ blend: 'add', lit: false, gain: 1, z: Z.ACTOR, air: true });
  for (let i = Math.floor(cam.x / 13) - 1; i < (cam.x + 500) / 13; i++) {
    const x = i * 13 + Math.round(7 * Math.sin(t + i * 1.3));
    const y = 20 + Math.floor((i * 137 + 500 + t * (x < 840 ? 5 : 14)) % 201);
    fx.rect(x, y, 1, 1, x < 840 ? water[4] : fire[3], 0.52);
  }
  for (const { x, y, w } of zones) {
    for (let i = 0; i < 19; i++) {
      const age = (t * (0.4 + (i % 4) * 0.08) + i * 0.618) % 1;
      fx.rect(
        x + ((i * 37) % w) + Math.round(7 * Math.sin(age * 5 + i)),
        y - Math.round(age * 76),
        1,
        i % 3 ? 2 : 1,
        fire[4],
        1 - age,
      );
    }
  }
  fx.style({ air: false, blend: 'alpha', lit: true, gain: 1, z: 0 });
}

export function populate(state, events) {
  const { life, lights, waterZones, lavaZones } = state;
  let t = 0,
    wet = false;
  const zone = waterZones[0];
  const arcade = state.stack.planes.find((plane) => plane.name === 'mid');
  const pool = life.add(
    createWaterSurface({
      ...zone,
      depth: 8,
      amp: 3,
      swell: 0.6,
      colors: [water[4], water[2], water[3]],
      mirror: { depth: 14, alpha: 0.65, stretch: 2.5 },
      splash: true,
    }),
  );
  function light(name, x, y, color, radius, intensity, options = {}) {
    lights.push({ name, x, y, color, radius, intensity, kind: 'point' });
    return life.add(createLamp({ name, x, y, color, radius, intensity, ...options }));
  }
  // Soften the torch core and avoid stacking indirect light over its direct pool.
  for (const [x, y] of brackets) {
    light('torch_' + x, x, y, LIGHT_TORCH, 103, 0.75, {
      soft: true,
      gi: 0,
      model: 'flame',
      colors: fire,
      fixture: { preset: 'bracket', colors: [iron[1], iron[3], iron[4]], emissive: 115 },
    });
  }
  for (const [x, len] of [
    [173, 183],
    [389, 92],
    [580, 193],
    [902, 170],
    [1206, 181],
    [1610, 133],
    [1890, 135],
    [2304, 193],
  ]) {
    life.add(
      createHanger({
        x,
        y: 14,
        len,
        preset: 'hook',
        chain: 'chain',
        th: 2,
        amp: 4,
        period: 4 + (x % 3),
        bump: true,
        colors: iron,
      }),
    );
  }
  for (const x of [989, 1340, 1580]) {
    const y = x === 1340 ? 113 : 133;
    const lamp = { name: 'brazier_' + x, color: LIGHT_TORCH, radius: 116, intensity: 1.25, model: 'flame' };
    life.add(
      createHanger({
        x,
        y: 14,
        len: y - 24,
        chain: 'chain',
        amp: 5,
        colors: iron,
        bob: { w: 20, h: 20, draw: brazier },
        light: lamp,
      }),
    );
    lights.push({ ...lamp, x, y, kind: 'point' });
  }
  for (const l of lavaZones) {
    for (const dx of [12, l.w - 12])
      light('lava_' + (l.x + dx), l.x + dx, l.y - 3, LIGHT_LAVA, 95, 1.9, { soft: true });
  }
  for (const x of [1820, 2070, 2330]) light('cleft_' + x, x, 220, LIGHT_LAVA, 91, 0.92, { soft: true });
  const seal = light('rune', 831, 190, LIGHT_FROST, 57, 0.65, { soft: true, model: 'pulse' });
  const crystal = light('sunfire', 1535, 151, LIGHT_GOLD, 120, 1.55, { model: 'pulse', important: true });
  return {
    reset() {
      t = 0;
      wet = false;
      seal.ignite(true);
      crystal.ignite(true);
      for (const c of state.chests) c.lid = 0;
    },
    update(dt, box, vy) {
      t += dt;
      if (state.lever.pulled && seal.lit) seal.douse(true);
      if (state.altar.used && crystal.lit) crystal.douse(true);
      for (const c of state.chests) if (c.opened) c.lid = Math.min(1, c.lid + dt * 5);
      if (!box) return;
      const touching =
        box.x + box.w > zone.x && box.x < zone.x + zone.w && box.y + box.h >= zone.y && box.y < zone.y + zone.h;
      if (touching && !wet) {
        const x = Math.max(zone.x, Math.min(zone.x + zone.w - 1, box.x + box.w / 2));
        pool.splash(x, Math.max(68, vy || 0));
        events.emit(EVENTS.WATER_SPLASH, { x, y: zone.y });
      }
      wet = touching;
    },
    draw(b) {
      for (const zone of lavaZones) magma(b, zone, t);
      for (const c of state.chests) chest(b, c, t);
      gate(b, state);
      shrine(b, state.altar, t);
      b.style(base);
    },
    fx(r) {
      const scroll = Math.floor(r.camera.x) - Math.floor(r.camera.x * arcade.parallax);
      for (const x of [143, 357]) shimmer(r.fx, pool, zone, x + scroll, t);
      air(r.fx, t, r.camera, lavaZones);
    },
  };
}
