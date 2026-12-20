import { WORLD_W } from '../state.js';
import {
  RAMP_BONE as B,
  RAMP_STEEL as S,
  RAMP_GOBLIN as G,
  RAMP_CRIMSON as C,
  RAMP_EMBER as F,
  RAMP_OBSIDIAN as O,
  RAMP_GOLD as A,
  OUTLINE_DARK as ink,
  LIGHT_TORCH,
  LIGHT_LAVA,
} from '../palette.js';
import { rig, overlay, stunStars } from './art.js';
import { bounce } from './physics.js';
import { overlaps } from './projectiles.js';

const stats = {
  skeleton: { w: 14, h: 26, hp: 50, gold: 18, range: 42, windup: 0.45, speed: 37 },
  goblin: { w: 15, h: 19, hp: 38, gold: 22, range: 143, windup: 0.55, speed: 58 },
  gargoyle: { w: 20, h: 18, hp: 62, gold: 30, range: 145, windup: 0.6, speed: 40 },
  sentinel: { w: 24, h: 34, hp: 95, gold: 45, range: 100, windup: 0.85, speed: 20 },
};

export function populate(enemies) {
  function place(id, kind, x, y, left, right) {
    const spec = stats[kind];
    enemies.push({
      id,
      kind,
      x,
      y,
      left,
      right,
      homeY: y,
      ...spec,
      maxHp: spec.hp,
      state: kind === 'gargoyle' ? 'hover' : 'patrol',
      timer: 0,
      age: x / 37,
      dir: -1,
      step: 0,
      hitId: -1,
      flash: 0,
      vx: 0,
      vy: 0,
    });
  }
  place('skel1', 'skeleton', 240, 224, 132, 274);
  place('gob1', 'goblin', 394, 224, 370, 449);
  place('skel2', 'skeleton', 575, 224, 548, 629);
  place('gob2', 'goblin', 680, 168, 650, 710);
  place('skel3', 'skeleton', 770, 224, 730, 810);
  place('gob3', 'goblin', 917, 224, 861, 947);
  place('garg1', 'gargoyle', 1085, 142, 970, 1200);
  place('garg2', 'gargoyle', 1310, 126, 1180, 1450);
  place('sent1', 'sentinel', 1440, 224, 1400, 1470);
}

export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function act(e, dt, hero, h, fx, breakGuard) {
  // Displaced foes can walk back to their patrol without teleporting to its edge.
  const left = Math.max(e.w / 2, Math.min(e.left, e.x));
  const right = Math.min(WORLD_W - e.w / 2, Math.max(e.right, e.x));
  e.timer += dt;
  e.age += dt;
  const dx = h.x + h.w / 2 - e.x,
    dist = Math.abs(dx),
    dy = h.y + h.h / 2 - e.y;
  const fly = e.kind === 'gargoyle',
    gob = e.kind === 'goblin';
  const start = (state) => {
    e.state = state;
    e.timer = 0;
  };
  const walk = (speed) => {
    e.x += speed * dt;
    e.step += Math.abs(speed) * dt * 0.36;
  };
  if (!fly) bounce(e, dt, 0.23);
  if (e.state === 'stunned') {
    if (e.timer >= 0.95) start('patrol');
  } else if (!fly && e.y < e.homeY && !(gob && e.state === 'recover')) {
    // A launch interrupts attacks until the enemy lands.
    if (e.state !== 'patrol') start('patrol');
  } else if (e.state === 'guard') {
    if (e.timer >= 0.65) start('patrol');
  } else if (e.state === 'windup') {
    if (e.timer >= e.windup) {
      if (fly) {
        const speed = 136 / (Math.hypot(dx, dy + 9) || 1);
        fx.fire(e, 'bolt', e.x, e.y - 9, dx * speed, (dy + 9) * speed, 11);
        e.fromX = e.x;
        e.fromY = e.y;
        e.toX = clamp(e.x + dx + e.dir * 45, e.left, e.right);
        e.low = clamp(h.y + 20, 165, 222);
        start('dive');
      } else if (gob) {
        const flight = 0.78;
        fx.fire(
          e,
          'bomb',
          e.x - e.dir * 9,
          e.y - 21,
          (dx + e.dir * 9) / flight,
          (dy + 21) / flight - 155 * flight,
          13,
          310,
        );
        e.vy = -118;
        start('recover');
      } else if (e.kind === 'sentinel') {
        fx.waves(e, e.x, e.y, 18);
        start('recover');
      } else {
        start('cleave');
        e.struck = false;
      }
    }
  } else if (e.state === 'cleave') {
    walk(e.dir * 95);
    const blade = { x: e.x + (e.dir > 0 ? 0 : -27), y: e.y - 23, w: 27, h: 22 };
    if (!e.struck && overlaps(h, blade)) {
      if (hero.takeDamage(15, e.x) === 'parry') breakGuard(e);
      e.struck = true;
    }
    if (e.timer >= 0.2) start('recover');
  } else if (e.state === 'dive') {
    const t = Math.min(e.timer / 1.35, 1);
    // Integrate the dive so a hit does not snap back to the original path.
    const previous = (e.timer - dt) / 1.35;
    e.x += (e.toX - e.fromX) * (t - previous);
    e.y = e.fromY + (e.low - e.fromY) * Math.sin(t * Math.PI);
    if (!e.struck && overlaps(h, { x: e.x - 9, y: e.y - 15, w: 18, h: 15 })) {
      hero.takeDamage(14, e.x);
      e.struck = true;
    }
    if (t === 1) start('recover');
  } else if (e.state === 'recover') {
    if (gob && e.timer < 0.44) {
      walk(-e.dir * 48);
    } else if (e.kind === 'skeleton' && e.timer >= 0.4) {
      e.dir = dx < 0 ? -1 : 1;
      start('guard');
    } else if (e.timer > (gob ? 1.65 : 1.05)) start(fly ? 'hover' : 'patrol');
  } else {
    const alert = dist < 172 && Math.abs(dy) < 103;
    if (alert) {
      e.dir = dx < 0 ? -1 : 1;
      if (dist < e.range && (fly || gob || Math.abs(dy) < 32)) {
        e.struck = false;
        start('windup');
      } else walk(e.dir * e.speed);
    } else {
      if (e.x <= e.left || e.x >= e.right) e.dir = e.x <= e.left ? 1 : -1;
      walk(e.dir * e.speed * 0.38);
    }
  }
  if (fly && e.state !== 'dive') e.y += (e.homeY + 9 * Math.sin(e.age * 3) - e.y) * Math.min(1, dt * 7);
  const next = e.x + e.vx * dt;
  e.x = clamp(next, left, right);
  e.vx = e.x === next ? e.vx * Math.exp(-11 * dt) : 0;
}

function legs(p, e, color, width) {
  for (const side of [-1, 1]) {
    const stride = side * Math.sin(e.step);
    const x = side * e.w * 0.2 + stride * 3,
      y = -1 - Math.max(0, side * Math.cos(e.step)) * 3;
    const knee = side * e.w * 0.19 + stride * 2 + 2;
    p.line(side * 2, -e.h * 0.42, knee, -6, width, color);
    p.line(knee, -6, x, y, width, S[2]);
    p.line(x - 1, y, x + 2, y, width, S[3]);
  }
}

function skeleton(p, e, raise, bob) {
  const { poly, oval, line, glint } = p;
  const hem = -10 + 2 * Math.sin(e.age * 4);
  poly(C[2], [-3, -20, 2, -14, hem, -3]);
  poly(C[1], [-3, -19, -2, -7, hem + 5, -1]);
  legs(p, e, B[3], 2);
  oval(0, -15 + bob, 4, 6, ink);
  line(0, -11, 0, -20 + bob, 3, B[2]);
  for (let i = 0; i < 3; i++) line(-3, -18 + i * 2 + bob, 3, -17 + i * 2 + bob, 1, B[4]);
  const y = -23 + bob;
  oval(1, y, 5, 4.5, B[4]);
  line(0, y + 4, 4, y + 4, 2, B[3]);
  for (const x of [0, 4]) {
    oval(x, y, 1.7, 1.7, ink);
    line(x - 1, y, x, y, 1, F[4], 170);
    line(x - 1, y + 3, x - 1, y + 4, 1, B[1]);
  }
  poly(S[2], [-6, y - 2, -3, y - 6, 3, y - 6, 6, y - 2]);
  line(-5, y - 2, 6, y - 2, 1, A[3]);
  const swing = e.state === 'cleave',
    u = swing ? 24 : 12 - 10 * raise,
    v = swing ? -11 : -24 - 10 * raise;
  line(3, -18, 8, -14 - 6 * raise, 3, B[3]);
  line(swing ? -4 : 6, swing ? -13 : -4, u, v, 2, A[2]);
  poly(S[3], [u - 3, v - 3, u + 4, v - 5, u + 2, v + 3, u - 2, v + 2]);
  line(u + 4, v - 5, u + 2, v + 3, 1, S[4]);
  if (raise) glint(u + 3, v - 3, 3 + raise * 3);
  if (e.state === 'stunned') {
    stunStars(p, 0, -43, 9, e.age);
    return;
  }
  if (e.state === 'guard') {
    poly(S[4], [3, -23, 15, -23, 14, -10, 9, -4, 4, -10]);
    poly(S[1], [4, -22, 14, -22, 13, -11, 9, -6, 5, -11]);
    poly(S[2], [9, -22, 14, -22, 13, -11, 9, -6]);
    line(9, -21, 9, -9, 2, A[3]);
    line(5, -17, 13, -17, 1, A[4]);
    const shine = Math.sin(e.timer * Math.PI / 0.65);
    line(11, -23, 15, -23, 1, S[4], 180 * shine);
    if (shine > 0.7) glint(14, -22, 3 * shine);
    return;
  }
  oval(-4, -13, 5.5, 7, S[3]);
  oval(-4, -13, 4.5, 6, S[1]);
  line(-4, -17, -4, -9, 2, A[3]);
  line(-7, -14, -1, -14, 1, A[4]);
}

function goblin(p, e, raise, bob) {
  const { poly, oval, line, glint, light } = p;
  legs(p, e, G[2], 3);
  oval(-2, -10 + bob, 6, 6, G[2]);
  poly(C[2], [-7, -9, 4, -9, 0, -2, -5, -5]);
  line(-7, -9, 4, -9, 2, A[2]);
  const y = -16 + bob;
  poly(G[3], [-1, y - 2, -11, y - 6, -6, y + 1, 0, y + 2]);
  poly(G[1], [-8, y - 4, -2, y - 1, -4, y + 1]);
  oval(2, y, 7, 6, ink);
  oval(2, y, 6, 5, G[3]);
  poly(G[2], [4, y - 2, 10, y + 2, 3, y + 3]);
  line(1, y - 1, 5, y, 2, ink);
  oval(4, y, 1, 1, F[4], 115);
  poly(B[4], [5, y + 4, 7, y + 1, 7, y + 4]);
  line(-5, -12, -9, -11 - raise * 9, 3, G[3]);
  if (raise) {
    oval(-9, -12 - raise * 9, 3, 3, O[3]);
    glint(-9, -15 - raise * 9, 3 + raise * 3);
  }
  line(3, -11, 10, -10 + bob, 3, G[2]);
  line(9, -7 + bob, 13, y - 2, 2, A[2]);
  oval(13, y - 2, 3, 2, S[2]);
  for (let i = 0; i < 3; i++) {
    const x = 12 + i;
    poly(
      F[2 + i],
      [x - 2, y - 3, x + 2, y - 3, x + Math.sin(e.age * 16 + i) * 3, y - 10 + 2 * i + Math.sin(e.age * 23)],
      150,
    );
  }
  light(13, y - 6, LIGHT_TORCH, 87, 1.15 + 0.04 * Math.sin(e.age * 12));
}

function gargoyle(p, e, raise) {
  const { line, oval, poly, glint } = p;
  for (const s of [1, -1]) {
    const flap = e.state === 'dive' ? 0.22 : Math.sin(e.age * 17 + s * 0.3);
    const y = -18 - 8 * flap,
      x = s * 9;
    for (let i = 0; i < 3; i++) {
      const u = s * (20 - i * 6),
        v = y + 6 + i * 3;
      poly(C[1], [x, y, u, v, u - s * 6, v + 3]);
      line(x, y, u, v, 1.5, O[4]);
    }
    line(0, -10, x, y, 3, O[3]);
    poly(B[3], [x - 1, y, x + 1, y, x + s * 2, y - 4]);
    line(s * 3, -7, s * 6, -1, 2, O[4]);
  }
  oval(-2, -9, 8, 6, O[3]);
  oval(5, -13, 6, 5, O[4]);
  for (const x of [1, 8]) {
    poly(O[3], [x - 2, -15, x + 2, -15, x - 4, -22]);
    line(x, -13, x + 2, -13, 1, F[4], 185);
  }
  line(5, -9, 10, -9 + raise * 3, 2, C[3], 120);
  if (raise) glint(10, -10, 3 + raise * 4);
}

function sentinel(p, e, raise, bob) {
  const { line, oval, poly, glint, light } = p;
  legs(p, e, O[3], 6);
  oval(0, -20 + bob, 12, 12, O[3]);
  poly(O[2], [-10, -26, 9, -26, 6, -13, -6, -13]);
  oval(1, -31 + bob, 6, 5, O[4]);
  line(-2, -30 + bob, 6, -30 + bob, 2, F[4], 145);
  for (const s of [-1, 1]) {
    const x = s * 13,
      y = e.state === 'recover' && e.timer < 0.45 ? -5 : -13 - 26 * raise + bob;
    line(s * 8, -23, x, -19 - 10 * raise, 7, O[4]);
    line(x, -19 - 10 * raise, x, y, 6, O[2]);
    poly(O[3], [x - 6, y - 4, x + 4, y - 6, x + 6, y + 3, x + 3, y + 5, x - 5, y + 4]);
    line(x - 4, y - 3, x + 4, y - 4, 2, S[3]);
    line(x - 3, y, x + 2, y + 2, 1, F[3], 135);
    if (raise) glint(x, y - 5, 3 + raise * 4);
    line(0, -19, s * 6, -22, 2, F[2], 145);
    line(s * 6, -22, s * 8, -27, 1, F[3], 145);
  }
  poly(F[3], [0, -26, 5, -21, 0, -14, -5, -21], 150);
  oval(0, -21, 2, 3, F[5], 170);
  light(0, -21, LIGHT_LAVA, 62, 0.8 + raise);
}

const painters = { skeleton, goblin, gargoyle, sentinel };

export function drawEnemy(r, e) {
  const p = rig(r, e.x, e.y, e.dir, e.flash);
  const raise = e.state === 'windup' ? Math.min(1, e.timer / e.windup + 0.15) : 0;
  painters[e.kind](p, e, raise, Math.round(Math.sin(e.age * 4)));
  if (e.hp < e.maxHp) {
    const x = Math.round(e.x) - 9,
      y = Math.round(e.y) - e.h - 10 - (raise ? 14 : 0);
    r.fx.style(overlay);
    r.fx.rect(x - 1, y - 1, 20, 4, ink, 1);
    r.fx.rect(x, y, Math.ceil((18 * e.hp) / e.maxHp), 2, C[4], 1);
  }
}
