import { registerSynthAlias } from '../../engine/pixelcore.js';
import { EVENTS as E } from '../state.js';

// A short hammer transient and a pitched metallic ring share the same accents.
export function anvilTracks() {
  const steps = '....|..X.|....|...x ....|....|..X.|....';
  return [
    { voice: 'hat', note: 'A7', gain: .19, len: .22, steps },
    { voice: 'bell', notes: ['D6', 'A5', 'Eb6'], gain: .16, len: .35, steps },
  ];
}

export function defineParticles(ps) {
  function type(burst, speed, life, colors, gravity, extra = {}) {
    return ps.define({ burst, speed, life, colors, gravity, angle: -90, spread: 135,
      size: [2, 1], alpha: [1, .8, 0], drag: 2, ...extra });
  }
  const glow = { blend: 'add', emissive: [.85, .2] };
  return {
    dust: type(5, [12, 30], [.2, .42], [0xa8a3b0, 0x736f7e], 70, { spread: 175 }),
    sparks: type(9, [55, 140], [.12, .32], [0xfff6cf, 0xff8b28], 160, glow),
    ember: type(12, [30, 84], [.3, .68], [0xffd260, 0xd94814], -35, { ...glow, wander: 12 }),
    shockwave: type(12, [90, 210], [.2, .48], [0xffeb91, 0xff521c], 65, { ...glow, spread: 26 }),
    shatter: type(24, [80, 185], [.2, .5], [0xfffac9, 0xffb521], 200, { ...glow, spread: 245 }),
    starburst: type(60, [69, 235], [.32, .84], [0xfffae0, 0xffbf26], 42, { ...glow, spread: 360, size: [3, 1] }),
    flame: type(24, [22, 72], [.55, 1.1], [0xffef99, 0xffac1f], -54, { ...glow, spread: 58, wander: 14 }),
    splinters: type(11, [38, 112], [.25, .52], [0xe7bb85, 0x935135], 300, { spread: 162 }),
    coin: type(4, [20, 58], [.12, .3], [0xffffcd, 0xffbf26], 30, { ...glow, spread: 360 }),
    crystal: type(5, [22, 62], [.16, .36], [0xeeffff, 0x65dcff], 15, { ...glow, spread: 360 }),
    frost: type(10, [36, 95], [.22, .48], [0xe2f9ff, 0x3292d4], 34, glow),
    blood: type(9, [28, 74], [.2, .44], [0xe03d34, 0x5c0f16], 230),
    parry: type(20, [76, 168], [.18, .39], [0xffffff, 0xffe88c], 48, { ...glow, spread: 360 }),
    gold: type(15, [40, 102], [.38, .74], [0xffe88c, 0xedb83e], 180, glow),
    heal: type(12, [15, 46], [.48, .86], [0xff7b66, 0xfff6cf], -36, { ...glow, wander: 10 }),
    water: type(10, [42, 86], [.22, .5], [0x9cd2e0, 0x478aa4], 245),
    smoke: type(8, [16, 45], [.38, .87], [0x67607e, 0x262434], -24, { size: [2, 5], alpha: [.55, 0] }),
  };
}

export function feedback(audio, run, score) {
  function alias(id, recipe, pitch) {
    registerSynthAlias(id, recipe, pitch);
    return id;
  }
  const swings = [.82, 1.04, 1.3].map((pitch, i) => alias('emberSlash' + (i + 1), 'whoosh', pitch));
  const fire = alias('sunfire', 'ignite', 1.25);
  const burning = e => (e.kind ?? (run.classId === 'pyromancer' ? 'fire' : 'frost')) === 'fire';
  const recoil = strength => e => [Math.sign(e.facing || e.dir || e.knockX || 1) * strength, -1];
  function cue(event, recipe, pitch, gain, particles, impact = {}, bells = []) {
    alias(event, recipe, pitch);
    return { gain, particles, sfx: () => {
      if (event === E.BOSS_DEFEAT || event === E.HERO_DEATH) score.finish(event === E.BOSS_DEFEAT);
      bells.forEach((note, i) => audio?.note?.('bell', note, { gain: .38, delay: i * .09, len: .1 }));
      return event;
    }, ...impact };
  }
  return {
    [E.HERO_JUMP]: cue(E.HERO_JUMP, 'jump', .78, .26, 'dust'),
    [E.HERO_LAND]: cue(E.HERO_LAND, 'land', .85, .32, 'dust', { kick: e => e.fall >= 48 ? [0, 2] : null }),
    [E.HERO_STEP]: cue(E.HERO_STEP, 'step', 1.28, .22, 'dust'),
    [E.HERO_ATTACK]: cue(E.HERO_ATTACK, 'whoosh', 1, .5, null, { sfx: e => swings[e.combo - 1] ?? swings[0] }),
    [E.HERO_POGO]: cue(E.HERO_POGO, 'hit', 2, .29, 'sparks', { kick: [0, -1] }, ['A5', 'D6']),
    [E.HERO_PLUNGE]: cue(E.HERO_PLUNGE, 'explosion', .85, .55, 'shockwave', { trauma: .28, kick: [0, 3], hitstop: 3 }),
    [E.HERO_WALL_SLIDE]: cue(E.HERO_WALL_SLIDE, 'whoosh', .55, .13, 'dust'),
    [E.HERO_DASH]: cue(E.HERO_DASH, 'dash', .86, .38, 'ember', { kick: recoil(-1) }),
    [E.HERO_PARRY]: cue(E.HERO_PARRY, 'hit', 1.8, .42, 'parry', { trauma: .24, kick: recoil(3), hitstop: 4 }, ['D6', 'A6']),
    [E.HERO_BLOCK]: cue(E.HERO_BLOCK, 'hit', 1.35, .32, 'sparks', { trauma: .1, kick: recoil(-1), hitstop: 2 }),
    [E.HERO_SPELL]: cue(E.HERO_SPELL, 'pickup', 1.55, .35, e => burning(e) ? 'ember' : 'frost',
      { sfx: e => burning(e) ? fire : E.HERO_SPELL }),
    [E.HERO_HEAL]: cue(E.HERO_HEAL, 'pickup', .83, .3, 'heal'),
    [E.HERO_HURT]: cue(E.HERO_HURT, 'hurt', .88, .5, 'blood', { trauma: .26, kick: recoil(-2), hitstop: 3 }),
    [E.HERO_DEATH]: cue(E.HERO_DEATH, 'death', .76, .55, 'smoke', { trauma: .36, hitstop: 5 }),
    [E.ENEMY_HIT]: cue(E.ENEMY_HIT, 'hit', 1.12, .34, 'sparks', { trauma: .14, kick: recoil(1), hitstop: 2 }),
    [E.ENEMY_KILL]: cue(E.ENEMY_KILL, 'death', 1.24, .44, 'blood', { trauma: .21, kick: recoil(2), hitstop: 3 }),
    [E.GUARD_BREAK]: cue(E.GUARD_BREAK, 'hit', 1.6, .54, 'shatter', { trauma: .24, hitstop: 4 }, ['D6', 'Eb6', 'A5']),
    [E.BOSS_WAKE]: cue(E.BOSS_WAKE, 'growl', .62, .64, 'smoke', { trauma: .32 }),
    [E.BOSS_ROAR]: cue(E.BOSS_ROAR, 'growl', .51, .77, 'smoke', { trauma: .42, kick: recoil(3) }),
    [E.BOSS_PHASE]: cue(E.BOSS_PHASE, 'growl', .78, .72, 'ember', { trauma: .45, hitstop: 4 }),
    [E.BOSS_STAGGER]: cue(E.BOSS_STAGGER, 'growl', .67, .74, 'starburst', { trauma: .35, hitstop: 5 }),
    [E.BOSS_FIRE]: cue(E.BOSS_FIRE, 'ignite', .56, .64, 'ember'),
    [E.BOSS_SLAM]: cue(E.BOSS_SLAM, 'explosion', .58, .62, 'sparks', { trauma: .44, kick: [0, 4], hitstop: 4 }),
    [E.BOSS_DEFEAT]: cue(E.BOSS_DEFEAT, 'explosion', .74, .68, 'gold', { trauma: .57, hitstop: 5 }),
    [E.LEVER_PULL]: cue(E.LEVER_PULL, 'land_hard', .66, .46, 'dust', { trauma: .13 }),
    [E.CHEST_OPEN]: cue(E.CHEST_OPEN, 'pickup', .95, .32, 'gold', {}, ['D5', 'F5', 'A5']),
    [E.CHECKPOINT_LIT]: cue(E.CHECKPOINT_LIT, 'ignite', .75, .34, 'flame', {}, ['D4', 'A4', 'D5', 'F5', 'A5']),
    [E.CRATE_BREAK]: cue(E.CRATE_BREAK, 'hit', 1.43, .39, 'splinters', {}, ['A6']),
    [E.ALTAR_OPEN]: cue(E.ALTAR_OPEN, 'ignite', .74, .36, 'ember', {}, ['A4', 'D5']),
    [E.RELIC_PICK]: cue(E.RELIC_PICK, 'pickup', 1.1, .35, 'gold', {}, ['A4', 'D5', 'F5', 'A5']),
    [E.PICKUP_GOLD]: cue(E.PICKUP_GOLD, 'pickup', 1.35, .22, 'coin'),
    [E.PICKUP_ORB]: cue(E.PICKUP_ORB, 'pickup', .89, .23, 'crystal', {}, ['E6']),
    [E.BIOME_CHANGE]: cue(E.BIOME_CHANGE, 'growl', .48, .29, 'smoke'),
    [E.WATER_SPLASH]: cue(E.WATER_SPLASH, 'splash', .88, .42, 'water'),
  };
}
