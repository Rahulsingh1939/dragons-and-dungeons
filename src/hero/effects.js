import { Z, makeRng } from '../../engine/pixelcore.js';
import {
  RAMP_CRIMSON as red, RAMP_GOLD as gold, RAMP_FROST as ice, RAMP_EMBER as fire,
  LIGHT_FROST, LIGHT_TORCH, LIGHT_GOLD,
} from '../palette.js';

export function createEffects(seed) {
  let rng = makeRng(seed);
  const motes = [];
  function burst(x, y, colors, n, rise = false) {
    for (let i = 0; i < n; i++) {
      const life = rng.range(0.14, rise ? 0.75 : 0.34);
      motes.push({ x: x + rng.range(-1,1)*(rise ? 10 : 3), y,
        vx: rng.range(-24,24), vy: rng.range(-48, rise ? -30 : 14),
        life, color: rng.pick(colors) });
    }
  }
  return {
    reset() { motes.length = 0; rng = makeRng(seed); },
    heal(x,y) { burst(x,y,[gold[4],red[3],red[4]],32,true); },
    dash(x,y) { burst(x,y,[fire[3],red[3],fire[4]],3); },
    sparks(x,y) { burst(x,y,[gold[4],fire[3],fire[5]],8); },
    dust(x,y) { burst(x,y,[0xa8b6ca,0x736f7e],10); },
    update(dt, shots) {
      for (let i = motes.length-1; i >= 0; i--) {
        const p = motes[i];
        p.life -= dt;
        p.x += p.vx*dt;
        p.y += p.vy*dt;
        if (p.life <= 0) motes.splice(i,1);
      }
      for (const p of shots) burst(p.x,p.y,p.kind === 'fire' ? [fire[3],fire[4]] : [ice[2],ice[3]],1);
    },
    draw(r, c, a, blade) {
      if (c.shockwave) {
        const t = c.shockwave / 0.16, x = c.impactX, y = c.impactY;
        r.fx.rect(x-28,y-4,56,5,fire[3],t);
        r.fx.rect(x-28,y-2,56,2,fire[5],t);
        for (const dir of [-1, 1]) {
          r.fx.rect(x + dir*Math.round(28*(1-t*t))-2,y-9,4,8,gold[4],t);
        }
        r.addLight({ x, y, kind: 'point', color: LIGHT_TORCH, intensity: 2*t, radius: 85 });
      }
      if (c.attackTimer || c.parryTimer || c.ring) {
        r.addLight({ ...blade, kind: 'point', color: LIGHT_FROST, intensity: 0.55, radius: 48 });
      }
      for (const p of motes) {
        r.fx.rect(Math.round(p.x), Math.round(p.y), 1, 2, p.color, Math.min(1,p.life*6));
      }
      if (c.guarding) {
        const x = a.x + c.facing*10, y = a.y-14;
        const edge = c.parryTimer ? gold[4] : ice[3];
        r.batch.style({ z: Z.HERO-0.02, occ: 0, emis: 60 });
        for (let i = -8; i <= 8; i++) {
          const w = Math.max(0, 4 - Math.floor(i < 0 ? (1-i)/4 : i/2));
          r.batch.rect(x-w,y+i,2*w+1,1,edge);
          if (w) r.batch.rect(x-w+1,y+i,2*w-1,1,ice[0]);
        }
        r.fx.rect(x,y-5,1,9,gold[3],1);
        r.fx.rect(x-2,y-2,5,1,gold[4],1);
      }
      if (c.ring > 0) {
        const t = c.ring/0.32;
        for (let i = 0; i < 80; i++) {
          const theta = i*Math.PI/40, radius = 30-23*t;
          r.fx.rect(Math.round(c.ringX+radius*Math.cos(theta)), Math.round(c.ringY+radius*Math.sin(theta)),2,2,gold[4],t);
        }
        r.addLight({ x:c.ringX,y:c.ringY,color:LIGHT_GOLD,radius:66,intensity:t,kind:'point' });
      }
      for (const p of c.projectiles) {
        const hot = p.kind === 'fire', ramp = hot ? fire : ice;
        const x = Math.round(p.x), y = Math.round(p.y), d = Math.sign(p.vx);
        r.batch.style({ z: Z.HERO, occ: 0, emis: 185 });
        for (let i = -10; i <= 10; i++) {
          if (hot) {
            const offset = Math.round(i*i*0.09);
            r.batch.rect(x-offset*d-2,y+i,Math.max(1,6-Math.abs(i)/2|0),1,ramp[3]);
            r.batch.rect(x-offset*d,y+i,2,1,ramp[5]);
          } else if (Math.abs(i) < 4) {
            const w = 7-Math.abs(i)*2;
            r.batch.rect(x-w,y+i,2*w,1,ramp[Math.abs(i)<2 ? 4 : 2]);
          }
        }
        r.addLight({ x:p.x, y:p.y, color:hot ? LIGHT_TORCH : LIGHT_FROST,
          intensity:hot ? 1.15 : 0.95, radius:hot ? 88 : 74, kind:'point' });
      }
    },
  };
}

export function drawTrail(r, trail) {
  trail.forEach((x,y,w,h,t) => r.fx.rect(Math.round(x),Math.round(y),w,h,red[t < 0.3 ? 4 : 3],0.5*(1-t)));
}
