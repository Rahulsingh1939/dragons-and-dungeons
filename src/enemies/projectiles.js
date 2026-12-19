import { BOSS_ARENA } from '../state.js';
import { LIGHT_DRAGON_FIRE, RAMP_EMBER as F, RAMP_OBSIDIAN as O } from '../palette.js';
import { rig } from './art.js';

export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function shotBox(p) {
  const radius = p.kind === 'meteor' ? 6 : 4;
  return { x: p.x - radius, y: p.y - radius, w: radius * 2, h: radius * 2 };
}

export function createOrdnance(world, projectiles) {
  const embers = [];
  function burst(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4,
        speed = 26 + ((i * 31) % 78);
      embers.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 34,
        life: 0.25 + (i % 6) * 0.06,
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

  function update(dt, hero, box, boss) {
    for (let i = embers.length - 1; i >= 0; i--) {
      const s = embers[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 188 * dt;
      if ((s.life -= dt) <= 0) embers.splice(i, 1);
    }
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.age += dt;
      if ((p.delay -= dt) > 0) continue;
      p.x += p.vx * dt;
      p.vy += p.gravity * dt;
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
      if (hit || p.life <= 0 || p.y >= BOSS_ARENA.floorY || (wave && !supported(p))) {
        burst(p.x, p.y, p.kind === 'bomb' ? 14 : 5);
        projectiles.splice(i, 1);
      }
    }
  }

  function render(r) {
    for (const p of projectiles) {
      const { oval, line, poly, light } = rig(r, p.x, p.y, Math.sign(p.vx) || 1);
      if (p.kind === 'spike') {
        poly(O[3], [-5, -9, 5, -9, 0, 7]);
        poly(O[4], [-5, -9, 0, -9, 0, 7]);
        line(1, -8, 0, 4, 1, F[3], 135);
        if (p.delay > 0) {
          for (let i = 0; i < 5; i++) oval(i * 3 - 6, (p.age * 52 + i * 12) % 50, 1, 1, F[4], 165);
          line(-6, 204, 6, 204, 2, F[3], 160);
        }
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
      rig(r, s.x, s.y).line(0, 0, -s.vx * 0.035, -s.vy * 0.035, 1, F[s.life > 0.22 ? 4 : 2], 155);
    }
  }
  function reset() {
    projectiles.length = embers.length = 0;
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
