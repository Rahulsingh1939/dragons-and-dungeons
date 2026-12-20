import { EVENTS } from '../state.js';
import { RAMP_EMBER, RAMP_STEEL, LIGHT_TORCH } from '../palette.js';

const strikes = [
  { reach: 28, top: 24, damage: 18, force: 95, time: 0.17, from: 0.75, to: -0.38 },
  { reach: 30, top: 38, damage: 22, force: 110, time: 0.19, from: -0.55, to: 1.42 },
  { reach: 36, top: 34, damage: 36, force: 190, time: 0.26, from: 1.95, to: -0.56 },
];
const plunge = { from: 0.55, to: -1.32 };

export function startSwing(c, ctl, run, app, rng) {
  const { x, y, grounded } = ctl.anim;
  c.comboStep = c.comboStep % 3 + 1;
  const strike = strikes[c.comboStep - 1];
  const quick = run.classId === 'shadowblade';
  c.attackDuration = strike.time * (quick ? 0.8 : 1);
  c.attackTimer = c.attackDuration;
  c.attackCooldown = c.attackDuration + (c.comboStep === 3 ? 0.10 : 0.045) * (quick ? 0.7 : 1);
  c.comboResetTimer = 0.66;
  c.attackSwingId++;
  c.attackBuffer = 0;
  c.aerial = !grounded;
  c.critical = quick && rng.chance(0.25);
  c.reach = Math.round(strike.reach * (run.classId === 'vanguard' ? 1.15 : 1));
  c.damage = Math.round(strike.damage * run.damageMult * (c.critical ? 1.6 : 1));
  if (grounded && c.comboStep === 1) ctl.body.moveX(4 * c.facing);
  c.hitConfirmed = false;
  app.events.emit(EVENTS.HERO_ATTACK, { x, y: y - 12, combo: c.comboStep, facing: c.facing });
}

// The second stroke still sweeps upward in midair. The other two plunge.
function arc(c) {
  return c.aerial && c.comboStep !== 2 ? plunge : strikes[c.comboStep - 1];
}

export function swingBox(c, a) {
  if (c.shockwave) {
    return {
      id: c.attackSwingId, x: c.impactX - 28, y: c.impactY - 18, w: 56, h: 20,
      damage: c.damage, knockback: 190, facing: c.facing,
    };
  }
  if (!c.attackTimer) return null;
  const s = strikes[c.comboStep - 1];
  const diving = arc(c) === plunge;
  const top = diving ? 27 : s.top;
  return {
    id: c.attackSwingId, x: a.x + (c.facing > 0 ? 2 : -c.reach - 2),
    y: a.y - top, w: c.reach, h: top + (diving ? 17 : 0),
    damage: c.damage, knockback: s.force, facing: c.facing,
  };
}

export function bladeAngle(c) {
  if (c.plunging) return -Math.PI / 2;
  if (!c.attackTimer) return c.dashTimer ? 0.18 : 2.64;
  const { from, to } = arc(c);
  const t = 1 - c.attackTimer / c.attackDuration;
  return from + (to - from) * (1 - (1-t)**2);
}

export function drawSwing(r, c, a) {
  if (!c.attackTimer) return;
  const heavy = c.comboStep === 3;
  const ramp = heavy ? RAMP_EMBER : RAMP_STEEL;
  const { from } = arc(c);
  const t = c.attackTimer / c.attackDuration;
  const sweep = c.bladeAngle - from;
  const length = Math.sign(sweep) * Math.min(Math.abs(sweep), heavy ? 2 : 1.2);
  for (let i = 0; i < 64; i++) {
    const u = i/64, theta = c.bladeAngle - length*u;
    const radius = (c.reach - 6) * (1 - 0.19*u*u);
    const x = Math.round(a.x + c.facing*(6 + radius*Math.cos(theta)));
    const y = Math.round(a.y - 13 - radius*Math.sin(theta));
    const w = 1 + Math.floor((heavy ? 4 : 2)*(1-u));
    r.fx.rect(x, y, w, w, ramp[u < 0.45 ? 4 : 3], (1-u)*Math.min(1, t*4));
  }
  if (heavy) r.addLight({ x: a.x + c.facing*23, y: a.y - 9, color: LIGHT_TORCH,
    intensity: 1.9*Math.sin(Math.PI*t), radius: 90, kind: 'point' });
}
