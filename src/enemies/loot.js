import { BOSS_ARENA, EVENTS, WORLD_W, addFloatingText } from '../state.js';
import {
  RAMP_GOLD as gold, RAMP_CRIMSON as red, RAMP_FROST as blue,
  LIGHT_CRIMSON, LIGHT_FROST,
} from '../palette.js';
import { rig } from './art.js';
import { bounce } from './physics.js';
import { clamp } from './bestiary.js';

export function scatter(drops, enemy, y, orb) {
  const homeY = enemy.kind === 'gargoyle' || !enemy.kind ? BOSS_ARENA.floorY : enemy.homeY;
  const burst = [['coin', -64, -102], ['coin', 64, -102], ['coin', -26, -125], [orb, 26, -165]];
  for (const [kind, vx, vy] of burst) {
    drops.push({ kind, x: enemy.x, y, vx, vy, homeY, age: 0 });
  }
}

export function updateDrops(drops, dt, hero, run, app) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    const dx = hero.x - d.x, dy = hero.y - 9 - d.y;
    const distance = Math.hypot(dx, dy);
    // Let the initial burst clear the corpse before attracting nearby loot.
    if (d.age >= 0.18 && distance <= 42) d.attracted = true;
    if (!d.attracted) {
      d.x = clamp(d.x + d.vx * dt, 4, WORLD_W - 4);
      bounce(d, dt, 0.46);
      d.vx *= Math.exp(-(d.y === d.homeY ? 14 : 1.5) * dt);
      continue;
    }
    if (distance > 7) {
      const pull = 1 - Math.exp(-13 * dt);
      d.x += dx * pull;
      d.y += dy * pull;
      continue;
    }
    drops.splice(i, 1);
    const coin = d.kind === 'coin', health = d.kind === 'health';
    const stat = coin ? 'gold' : health ? 'hp' : 'mana';
    const cap = coin ? Infinity : health ? run.maxHp : run.maxMana;
    const amount = Math.min(cap - run[stat], coin ? 1 : health ? 14 : 20);
    run[stat] += amount;
    const resource = health ? 'HP' : 'MANA';
    const label = coin ? '+1 GOLD' : amount ? '+' + amount + ' ' + resource : resource + ' FULL';
    addFloatingText(run, d.x, hero.y - (coin ? 26 + i % 3 * 9 : 55), label,
      coin ? gold[4] : health ? red[4] : blue[3]);
    app.events.emit(coin ? EVENTS.PICKUP_GOLD : EVENTS.PICKUP_ORB,
      { x: d.x, y: d.y, kind: d.kind, amount });
  }
}

export function drawDrops(r, drops) {
  for (const d of drops) {
    const p = rig(r, d.x, d.y - 4);
    if (d.kind === 'coin') {
      const spin = Math.cos(d.age * 10 + d.vx);
      const width = 1 + 2 * Math.abs(spin);
      p.oval(0, 0, width, 4, gold[2], 90);
      p.oval(0, -1, width * 0.8, 3, gold[3], 155);
      p.line(spin, -3, spin, 1, 1, gold[4], 215);
      if (spin > 0.94) p.glint(1, -2, 2);
    } else {
      const health = d.kind === 'health';
      const ramp = health ? red : blue;
      p.light(0, 0, health ? LIGHT_CRIMSON : LIGHT_FROST, 42, 1.3 + 0.3 * Math.sin(d.age * 7));
      p.oval(0, 0, 4, 4, ramp[2], 115);
      p.oval(0, -1, 3, 3, ramp[3], 185);
      p.oval(-1, -2, 1, 1, blue[4], 240);
    }
  }
}
