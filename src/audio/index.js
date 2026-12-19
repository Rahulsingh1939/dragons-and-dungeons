// @ts-check
/**
 * src/audio/index.js — Reactive Dark-Fantasy Sequencer Soundtrack & Procedural SFX Bridge
 * Owner: Agent 5 (codex-rahulraja)
 */
import { createSequencer, createFeel, createParticles } from '../../engine/pixelcore.js';
import { EVENTS } from '../state.js';

/**
 * Create reactive audio & feel system.
 * @param {any} app
 * @param {any} camera
 * @param {any} run
 */
export function createAudioSystem(app, camera, run) {
  const ps = createParticles({ capacity: 128, seed: app.seed || 7 });
  const fxTypes = {
    dust: ps.define({ burst: 5, speed: [12, 28], life: [0.22, 0.45], colors: [0x736f7e, 0xa8a3b0], size: [1, 2] }),
    sparks: ps.define({ burst: 8, speed: [32, 78], life: [0.18, 0.42], colors: [0xff8b28, 0xffd260, 0xfff6cf], size: [1, 2] }),
    blood: ps.define({ burst: 7, speed: [24, 62], life: [0.25, 0.50], colors: [0xa61d24, 0xe03d34], size: [1, 2] }),
    parry: ps.define({ burst: 14, speed: [45, 95], life: [0.20, 0.45], colors: [0xffe88c, 0xffffff], size: [1, 2] }),
  };

  const cryptSeq = createSequencer({
    bpm: 86,
    stepsPerBeat: 4,
    tracks: [
      { voice: 'bass', steps: ['D2', null, null, null, 'A1', null, null, null, 'Bb1', null, null, null, 'A1', null, null, null], len: 4, gain: 0.45 },
      { voice: 'organ', steps: ['D3', null, 'F3', null, 'A3', null, 'G3', null, 'F3', null, 'E3', null, 'D3', null, null, null], len: 2, gain: 0.35 },
      { voice: 'bell', steps: ['A4', null, null, null, null, null, null, null, 'F4', null, null, null, null, null, null, null], len: 4, gain: 0.25 },
    ],
  });

  const bossSeq = createSequencer({
    bpm: 138,
    stepsPerBeat: 4,
    tracks: [
      { voice: 'kick', steps: 'x..x|..x.|x..x|x.x.', gain: 0.55 },
      { voice: 'snare', steps: '....|x...|....|x..x', gain: 0.42 },
      { voice: 'bass', steps: ['D2', 'D2', 'F2', 'D2', 'G2', 'D2', 'A2', 'G2'], len: 2, gain: 0.50 },
      { voice: 'lead', steps: 'x.xx.x.x', notes: ['D4', 'F4', 'A4', 'Bb4', 'A4', 'G4', 'F4', 'E4'], gain: 0.32 },
    ],
  });

  if (app.audio && typeof app.audio.setVolume === 'function') {
    app.audio.setVolume('music', 0.45);
  }

  const feel = createFeel({
    events: app.events,
    audio: app.audio,
    camera,
    loop: app.loop,
    burst: (name, x, y) => {
      const tid = fxTypes[name];
      if (tid !== undefined) ps.burst(tid, x, y);
    },
    table: {
      [EVENTS.HERO_JUMP]: { sfx: 'jump', particles: 'dust' },
      [EVENTS.HERO_LAND]: { sfx: 'land', particles: 'dust' },
      [EVENTS.HERO_ATTACK]: { sfx: 'whoosh' },
      [EVENTS.HERO_DASH]: { sfx: 'dash', particles: 'sparks' },
      [EVENTS.HERO_PARRY]: { sfx: 'pickup', particles: 'parry', trauma: 0.22, hitstop: 4 },
      [EVENTS.HERO_SPELL]: { sfx: 'ignite', particles: 'sparks' },
      [EVENTS.HERO_HEAL]: { sfx: 'pickup', particles: 'sparks' },
      [EVENTS.HERO_HURT]: { sfx: 'hurt', particles: 'blood', trauma: 0.26, hitstop: 3 },
      [EVENTS.ENEMY_HIT]: { sfx: 'hit', particles: 'sparks', trauma: 0.14, hitstop: 2 },
      [EVENTS.ENEMY_KILL]: { sfx: 'explosion', particles: 'sparks', trauma: 0.20, hitstop: 3 },
      [EVENTS.BOSS_WAKE]: { sfx: 'growl', trauma: 0.35 },
      [EVENTS.BOSS_PHASE]: { sfx: 'growl', trauma: 0.45, hitstop: 4 },
      [EVENTS.BOSS_FIRE]: { sfx: 'ignite' },
      [EVENTS.BOSS_DEFEAT]: { sfx: 'explosion', particles: 'parry', trauma: 0.60, hitstop: 6 },
      [EVENTS.CHEST_OPEN]: { sfx: 'pickup', particles: 'parry' },
      [EVENTS.LEVER_PULL]: { sfx: 'hit', trauma: 0.15 },
    },
  });
  app.feel = feel;

  function update(dt) {
    ps.update(dt);
    const seq = run.bossActive && !run.bossDefeated ? bossSeq : cryptSeq;
    if (app.audio) seq.update(app.sceneTick / 60, app.audio);
  }

  function renderFx(r) {
    ps.draw(r.fx);
  }

  function reset() {
    ps.clear();
  }

  return {
    ps,
    feel,
    update,
    renderFx,
    reset,
  };
}
