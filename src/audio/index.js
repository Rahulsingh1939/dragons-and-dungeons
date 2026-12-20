import { createFeel, createParticles } from '../../engine/pixelcore.js';
import { createSoundtrack } from './score.js';
import { defineParticles, feedback } from './sfx.js';

export function createAudioSystem(app, camera, run) {
  const ps = createParticles({ capacity: 256, seed: app.seed ?? 7 });
  const types = defineParticles(ps);
  const score = createSoundtrack(app.audio, run);
  const feel = createFeel({
    events: app.events, audio: app.audio, camera, loop: app.loop,
    table: feedback(app.audio, run, score),
    burst(name, x, y, e) {
      if (name === 'shockwave') {
        // Skim both sides of the floor, with slower embers lifting off the impact.
        for (const angle of [-165, -15]) ps.burst(types.shockwave, x, y, 12, angle);
        ps.burst(types.ember, x, y);
        return;
      }
      if (name === 'splinters') ps.burst(types.dust, x, y);
      const dir = Math.sign(e.facing || e.dir || e.knockX || 0);
      const angle = name === 'ember' || name === 'frost' || name === 'sparks'
        ? -90 + dir * 65 : NaN;
      ps.burst(types[name], x, y, name === 'dust' && !e.fall ? 3 : undefined, angle);
    },
  });

  // The scene calls this every tick. Let the engine's filter sweep finish.
  let paused = false;
  function setPaused(on) {
    if (on === paused) return;
    paused = on;
    app.audio?.setLowpass?.(on ? 'pause' : 'off');
  }

  let advanced = false;
  function update(dt) {
    ps.update(dt);
    score.update(dt);
    advanced = true;
  }

  // The scene skips update on title, overlays and results. PixelCore still
  // ticks feel once per frame, including during hitstop.
  const applyImpact = feel.tick;
  feel.tick = (dt = 1 / 60) => {
    if (!advanced) update(dt);
    advanced = false;
    return applyImpact();
  };
  app.feel = feel;

  function renderFx(r) {
    ps.drawInto(r.batch, r.fx);
  }

  function reset() {
    advanced = false;
    setPaused(false);
    ps.clear();
    score.reset();
  }

  return { ps, feel, update, renderFx, reset, setPaused };
}
