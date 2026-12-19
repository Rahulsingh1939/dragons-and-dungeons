import { BOSS_ARENA } from '../state.js';
import { LIGHT_DRAGON_FIRE, RAMP_EMBER as F, RAMP_OBSIDIAN as O, RAMP_GOLD as G } from '../palette.js';
import { rig, overlay } from './art.js';

export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function shotBox(p) {
  const radius = p.kind === 'meteor' ? 6 : 4;
  return { x: p.x - radius, y: p.y - radius, w: radius * 2, h: radius * 2 };
}

export function createOrdnance(world, projectiles) {
  const embers = [];
  const patches = [];
  function burst(x, y, count = 10, golden = false) {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4,
        speed = 26 + ((i * 31) % 78);
      embers.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (golden ? 85 : 34),
        golden,
        coin: golden && i % 5 === 0,
        life: (golden ? 0.5 : 0.25) + (i % 6) * 0.06,
      });
    }
  }

  function fire(owner, kind, x, y, vx, vy, damage, gravity = 0, delay = 0) {
    projectiles.push({ owner, kind, x, y, vx, vy, damage, gravity, delay, life: 3, age: 0 });
  }

  function waves(owner, x, y, damage) {
    burst(x, y, 18);
    for (const dir of [-1, 1]) fire(owner, 'wave', x, y - 5, dir * 152, 0, damage);
  }

  function supported(p) {
    const g = world.grid;
    if (!g?.kinds) return true;
    return g.kinds[Math.floor((p.y + 6) / g.tile) * g.w + Math.floor(p.x / g.tile)] === 1;
  }

  const waiting = (p) => p.delay > 0 && p.age <= p.delay + 1e-9;

  // The first floor strike ignites one trail in the direction of the sweep.
  function scorch(p) {
    const { minX, maxX, floorY } = BOSS_ARENA;
    if (p.owner?.scorched || p.x < minX || p.x > maxX) return;
    if (p.owner) p.owner.scorched = true;
    const spacing = 24, span = 4 * spacing;
    const start = p.x - (p.owner?.sweepDir < 0 ? span : 0);
    const left = Math.max(minX + 10, Math.min(maxX - 10 - span, start));
    for (let i = 0; i < 5; i++) patches.push({ x: left + i * spacing, y: floorY, life: 1.8 });
  }

  function update(dt, hero, box, boss) {
    for (let i = patches.length - 1; i >= 0; i--) {
      const patch = patches[i];
      if ((patch.life -= dt) <= 1e-9) patches.splice(i, 1);
    }
    if (hero.ctl.anim.grounded && !hero.combat.dashTimer) {
      const fire = patches.find(p => overlaps(box, { x: p.x - 10, y: p.y - 3, w: 20, h: 4 }));
      if (fire) hero.takeDamage(4, fire.x);
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const s = embers[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 188 * dt;
      if ((s.life -= dt) <= 0) embers.splice(i, 1);
    }
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.age = (p.age ?? 0) + dt;
      if (waiting(p)) continue;
      p.x += p.vx * dt;
      p.vy += (p.gravity ?? 0) * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      const wave = p.kind === 'wave';
      const hit = overlaps(box, shotBox(p));
      if (hit) {
        const result = hero.takeDamage(p.damage, p.x);
        if (result === 'parry' && !wave && p.kind !== 'spike') {
          const target = boss.active ? boss : p.owner;
          const blast = {
            x: p.x,
            y: p.y,
            vx: -p.vx,
            vy: -p.vy,
            kind: 'fire',
            friendly: true,
            damage: boss.active ? 48 : 36,
            life: 2,
            target,
          };
          steer(blast);
          hero.combat.projectiles.push(blast);
        }
      }
      if (p.kind === 'breath' && !hit && p.y >= BOSS_ARENA.floorY) scorch(p);
      if (hit || p.life <= 0 || p.y >= BOSS_ARENA.floorY || (wave && !supported(p))) {
        burst(p.x, p.y, p.kind === 'bomb' ? 14 : 5);
        projectiles.splice(i, 1);
      }
    }
  }

  function render(r) {
    r.fx.style(overlay);
    for (const { x, y, life } of patches) {
      const { oval, poly, light } = rig(r, x, y);
      const phase = x + life * 19;
      const fade = Math.min(1, life * 4);
      oval(0, -1, 11, 2, F[1], 95);
      for (let i = 0; i < 5; i++) {
        const u = i * 4 - 8;
        const h = (6 + 3 * Math.sin(phase + i * 4)) * fade;
        poly(F[2], [u - 3, -1, u + 2, -1, u + 2, -h], 155);
        oval(u, -2, 2, h * 0.35, F[4], 210);
        const t = (life * 2 + i * 0.39) % 1;
        r.fx.rect(Math.round(x + u + 2 * Math.sin(phase + i)), y - 21 + Math.round(t * 17),
          1, 2, F[5], t * fade);
      }
      light(0, -5, LIGHT_DRAGON_FIRE, 59, (0.9 + 0.25 * Math.sin(phase)) * fade);
    }
    for (const p of projectiles) {
      const { oval, line, poly, light, glint } = rig(r, p.x, p.y, Math.sign(p.vx) || 1);
      if (waiting(p)) {
        const floor = BOSS_ARENA.floorY - p.y - 2;
        const pulse = 0.5 + 0.5 * Math.sin(p.age * 32);
        for (let i = 0; i < 10; i++) {
          const y = (p.age * 86 + i * 17) % 62;
          const x = (i * 7) % 17 - 8;
          line(x, y, x, y + 2, 1, F[i % 2 ? 4 : 3], 190);
        }
        glint(0, 24, 5 + pulse * 3);
        line(-10, floor, 10, floor, 2, F[3], 180);
        glint(0, floor - 2, 5 + pulse * 4);
        light(0, floor, LIGHT_DRAGON_FIRE, 46, 0.85 + pulse);
      }
      if (p.kind === 'spike') {
        poly(O[3], [-5, -9, 5, -9, 0, 7]);
        poly(O[4], [-5, -9, 0, -9, 0, 7]);
        line(1, -8, 0, 4, 1, F[3], 135);
      } else if (p.kind === 'wave') {
        for (let i = 0; i < 4; i++) {
          const x = -i * 4;
          poly(F[i ? 2 : 4], [x - 5, 4, x + 3, 4, x - 5, -12 + 4 * Math.sin(p.age * 20 + i)], 170);
        }
      } else {
        const size = p.kind === 'meteor' ? 6 : 4;
        const angle = Math.atan2(p.vy, Math.abs(p.vx));
        for (let i = 5; i > 0; i--) {
          oval(
            -i * 3 * Math.cos(angle),
            -i * 3 * Math.sin(angle) + (Math.sin(i + p.age * 30) * i) / 2,
            size - i * 0.55,
            size - i * 0.55,
            F[i > 2 ? 2 : 3],
            105,
          );
        }
        oval(0, 0, size, size, F[3], 145);
        oval(1, 0, size - 1, size - 1, F[5], 200);
      }
      light(0, 0, LIGHT_DRAGON_FIRE, p.kind === 'meteor' ? 85 : 46, 0.72);
    }
    for (const s of embers) {
      const alpha = Math.min(1, s.life * 6);
      const x = Math.round(s.x), y = Math.round(s.y);
      if (s.coin) {
        const width = Math.round(2 * Math.abs(Math.cos(s.life * 22)));
        r.fx.rect(x - width, y - 2, width * 2 + 1, 5, G[2], alpha);
        r.fx.rect(x - width, y - 2, width + 1, 4, G[4], alpha);
      } else {
        const color = s.golden ? G[4] : F[s.life > 0.22 ? 4 : 3];
        r.fx.rect(x, y, 1, 2, color, alpha);
        r.fx.rect(Math.round(s.x - s.vx * 0.02), Math.round(s.y - s.vy * 0.02), 1, 1, F[3], alpha * 0.7);
      }
    }
  }
  function reset() {
    projectiles.length = embers.length = patches.length = 0;
  }
  return { fire, waves, burst, update, render, reset };
}

// The hero integrates friendly projectiles. Track the caster through its dive.
export function steer(p) {
  const t = p.target;
  if (!t || t.hp <= 0) return;
  const dx = t.x - p.x,
    dy = t.y - (t.kind ? t.h / 2 : 0) - p.y;
  const speed = 390 / (Math.hypot(dx, dy) || 1);
  p.vx = dx * speed;
  p.vy = dy * speed;
}
