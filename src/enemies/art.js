import { Z } from '../../engine/pixelcore.js';
import { RAMP_EMBER as fire, OUTLINE_DARK } from '../palette.js';

export const overlay = { blend: 'alpha', lit: false, gain: 1, z: Z.HERO - 0.006 };

// Shared local frame. Positive x points towards the target, y increases downwards.
export function rig(r, x, y, facing = 1, flash = 0) {
  const b = r.batch;
  const X = (u) => Math.round(x) + facing * Math.round(u);
  const Y = (v) => Math.round(y) + Math.round(v);
  function paint(c, emis, round) {
    b.style({
      z: Z.ACTOR,
      shade: round ? 'round' : 'flat',
      occ: 0,
      outline: null,
      emis: flash > 0 ? 175 : emis,
      emisGI: 0,
    });
    return flash > 0 && c !== OUTLINE_DARK ? fire[5] : c;
  }
  function oval(u, v, w, h, c, e = 0) {
    b.ellipse(X(u), Y(v), w, h, 0, paint(c, e, true));
  }
  function line(u, v, a, d, width, c, e = 0) {
    b.line(X(u), Y(v), X(a), Y(d), width, paint(c, e, true));
  }
  function poly(c, points, e = 0) {
    b.poly(
      points.map((p, i) => (i % 2 ? Y(p) : X(p))),
      paint(c, e, false),
    );
  }
  function light(u, v, color, radius, intensity) {
    r.addLight({ x: X(u), y: Y(v), color, radius, intensity: intensity * 0.22, kind: 'point' });
  }
  function glint(u, v, size = 4) {
    line(u - size, v, u + size, v, 1, fire[4], 160);
    line(u, v - size, u, v + size, 1, fire[4], 160);
    oval(u, v, 1.6, 1.6, fire[5], 240);
  }
  return { oval, line, poly, light, glint };
}

export function stunStars(p, x, y, radius, time) {
  for (let i = 0; i < 3; i++) {
    const angle = time * 7 + i * Math.PI * 2 / 3;
    p.glint(x + radius * Math.cos(angle), y + 3 * Math.sin(angle), 2.5 + Math.sin(angle));
  }
}
