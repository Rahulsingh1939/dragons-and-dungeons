import { EVENTS, addFloatingText } from '../state.js';
import { LIGHT_GOLD } from '../palette.js';

const across = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x;
export const overlaps = (a, b) => across(a, b) && a.y < b.y + b.h && a.y + a.h > b.y;

export function createDynamics(map, events, run) {
  let time = 0;
  const movingPlatforms = [
    { x: 1270, y: 180, w: 56, h: 12, dx: 0, dy: 0, forge: true },
    { x: 1975, y: 170, w: 70, h: 12, dx: 0, dy: 0, forge: false },
  ];
  // The controller probes this at the start of a tick and at each pixel of descent.
  // Keep contacts live between rider steps so jumps, coyote time and drops work.
  const staticTop = map.oneWayAt;
  map.oneWayAt = (x, y, w) => staticTop(x, y, w) ||
    movingPlatforms.some(p => y === p.y && x < p.x + p.w && x + w > p.x);

  function stepRider(dt, body, anim) {
    time += dt;
    for (const p of movingPlatforms) {
      const x = p.forge ? 1287 - Math.round(17 * Math.cos(time * 1.2)) : 1975;
      const y = p.forge ? 180 + Math.round(8 * Math.sin(time * 1.8)) :
        170 + Math.round(8 * Math.sin(time * 1.35));
      p.dx = x - p.x;
      p.dy = y - p.y;
      const feet = body.y + body.h;
      const vy = anim.vy ?? body.vy ?? 0;
      const riding = feet === p.y && across(body, p);
      const crossing = feet >= y && feet - Math.ceil(vy * dt) <= p.y;
      p.x = x;
      p.y = y;
      if (vy < 0 || body.dropTimer > 0 || body.ignoreOneWay ||
          !(riding || (crossing && across(body, p)))) continue;
      body.x += p.dx;
      body.y = y - body.h;
      body.ry = 0;
      body.onGround = body.onOneWay = anim.grounded = true;
      anim.x = body.x + body.w / 2;
      anim.y = y;
      anim.vy = 0;
      if ('vy' in body) body.vy = 0;
    }
  }

  const breakables = [
    [140, 12], [306, 'mana'], [552, 16], [686, 'hp'],
    [935, 18], [1200, 'mana'], [1480, 22], [1752, 25],
  ].map(([x, reward]) => ({
    x, y: 206, w: 18, h: 18, kind: x < 840 ? 'crate' : 'urn',
    reward, broken: false,
  }));
  const debris = [];
  const orbs = [];
  function hitBreakables(box, stats = run) {
    if (!box) return;
    for (const item of breakables) {
      if (item.broken || !overlaps(box, item)) continue;
      item.broken = true;
      const { kind, reward } = item;
      const x = item.x + item.w / 2, y = item.y + item.h / 2;
      for (let i = 0; i < 10; i++) {
        debris.push({ kind, x, y, vx: (i - 4.5) * 19, vy: -68 - (i * 41 % 92),
          angle: i, life: 0.72 + i * 0.04 });
      }
      events.emit(EVENTS.CRATE_BREAK, { x, y, kind });
      if (typeof reward === 'number') {
        stats.gold += reward;
        addFloatingText(stats, x, y - 10, '+' + reward + ' GOLD', 0xffcf58);
        events.emit(EVENTS.PICKUP_GOLD, { x, y, amount: reward, gold: reward });
      } else {
        orbs.push({ x, y, vy: -105, kind: reward, life: 6 });
      }
    }
  }

  const checkpoints = [885, 1715].map(x => ({
    x, y: 224, lit: false, flare: 0,
    light: { name: 'checkpoint_' + x, kind: 'point', x, y: 194, radius: 108,
      color: LIGHT_GOLD, intensity: 0, soft: true, important: true },
  }));
  function ignite(heroX, heroY) {
    for (const cp of checkpoints) {
      const { x, y } = cp;
      if (cp.lit || Math.hypot(x - heroX, y - heroY) > 28) continue;
      cp.lit = true;
      cp.flare = 1;
      cp.light.intensity = 3;
      run.hp = Math.min(run.maxHp, run.hp + 25);
      run.flasks = Math.min(run.maxFlasks, run.flasks + 1);
      run.checkpointsLit++;
      run.checkpointX = x;
      run.checkpointY = y - 20; // Respawn coordinates use the body's top, like spawnY.
      addFloatingText(run, x, y - 48, 'CHECKPOINT LIT!', 0xffcf58, true);
      events.emit(EVENTS.CHECKPOINT_LIT, { x, y });
      return true;
    }
    return false;
  }

  function update(dt, body) {
    const cx = body.x + body.w / 2, cy = body.y + body.h / 2;
    ignite(cx, body.y + body.h);
    for (const cp of checkpoints) {
      if (!cp.lit) continue;
      cp.flare = Math.max(0, cp.flare - dt * 1.8);
      cp.light.intensity = 1.3 + 1.7 * cp.flare + 0.09 * Math.sin(time * 12);
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.angle += d.vx * dt * 0.26;
      d.x += d.vx * dt;
      d.vy += 460 * dt;
      d.y += d.vy * dt;
      if (d.y >= 222) {
        d.y = 222;
        d.vy *= -0.42;
        d.vx *= 0.64;
      }
      if ((d.life -= dt) <= 0) debris.splice(i, 1);
    }
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.life -= dt;
      const dist = Math.hypot(cx - o.x, cy - o.y);
      if (dist < 14 && o.life < 5.9) {
        const hp = o.kind === 'hp';
        const amount = hp ? 10 : 15;
        run[o.kind] = Math.min(hp ? run.maxHp : run.maxMana, run[o.kind] + amount);
        addFloatingText(run, cx, cy - 20, hp ? '+10 HP' : '+15 MANA', hp ? 0x76ff88 : 0x54d8ff);
        events.emit(EVENTS.PICKUP_ORB, { x: o.x, y: o.y, kind: o.kind, amount });
        orbs.splice(i, 1);
      } else if (o.life <= 0) orbs.splice(i, 1);
      else if (dist < 72 && o.life < 5.9) {
        const pull = Math.min(1, 310 * dt / dist);
        o.x += (cx - o.x) * pull;
        o.y += (cy - o.y) * pull;
      } else {
        o.vy += 360 * dt;
        o.y += o.vy * dt;
        if (o.y >= 219) {
          o.y = 219;
          o.vy *= -0.52;
        }
      }
    }
  }

  function reset() {
    time = 0;
    Object.assign(movingPlatforms[0], { x: 1270, y: 180, dx: 0, dy: 0 });
    Object.assign(movingPlatforms[1], { x: 1975, y: 170, dx: 0, dy: 0 });
    debris.length = orbs.length = 0;
    for (const item of breakables) item.broken = false;
    for (const cp of checkpoints) {
      cp.lit = false;
      cp.light.intensity = cp.flare = 0;
    }
    run.checkpointsLit = 0;
  }

  return { movingPlatforms, stepRider, breakables, hitBreakables, checkpoints,
    debris, orbs, ignite, update, reset };
}
