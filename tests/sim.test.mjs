import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCamera, createEvents, createVirtualInput, paletteNames, resolveSynth,
  setFrame, STEP } from '../engine/pixelcore.js';
import { CLASSES, EVENTS, RELICS, VIEW_W, VIEW_H, createRunState, biomeAt } from '../src/state.js';
import { initPalette } from '../src/palette.js';
import { buildDungeonGrid, createWorldSystem } from '../src/world/index.js';
import { createHeroSystem } from '../src/hero/index.js';
import { createEnemySystem } from '../src/enemies/index.js';
import { createAudioSystem } from '../src/audio/index.js';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
setFrame(VIEW_W, VIEW_H);
const results = [];
function test(check, fn) {
  try {
    fn();
    results.push({ check, result: 'PASS' });
  } catch (error) {
    results.push({ check, result: 'FAIL' });
    console.error(check, error);
    process.exitCode = 1;
  }
}

test('Palette, classes, biome boundaries and relics', () => {
  assert.equal(initPalette(), 'emberkeep');
  initPalette();
  assert.equal(paletteNames().filter(name => name === 'emberkeep').length, 1);
  for (const id of ['vanguard', 'pyromancer', 'shadowblade']) {
    const run = createRunState(id);
    assert.equal(run.classId, id);
    for (const key of ['hp', 'mana', 'stamina']) {
      assert.equal(run[key], CLASSES[id]['max' + key[0].toUpperCase() + key.slice(1)]);
    }
  }
  assert.deepEqual([-1, 0, 839, 840, 1679, 1680, 2400].map(x => biomeAt(x).index), [0, 0, 0, 1, 1, 2, 2]);
  const run = createRunState();
  const base = { ...run };
  run.hp = run.flasks = run.mana = 0;
  for (const relic of RELICS) relic.apply(run);
  assert.deepEqual(run.relics, ['SUNFIRE SIGIL', 'AEGIS HEART', 'ARCANE CROWN']);
  assert.equal(run.damageMult, base.damageMult * 1.28);
  assert.equal(run.hp, base.maxHp + 40);
  assert.equal(run.flasks, base.maxFlasks + 2);
  assert.equal(run.mana, base.maxMana + 45);
  assert.equal(run.spellMult, base.spellMult * 1.35);
  assert.equal(run.manaRegenMult, 1.6);
  assert.deepEqual(createRunState().relics, []);
});

function boot(params, ticks) {
  const dir = mkdtempSync('tests/.trace-');
  const path = dir + '/trace.json';
  try {
    execFileSync(process.execPath, ['scripts/pixelcore/node-run.mjs', 'main.js', '--params', params,
      '--ticks', String(ticks), '--state', '--trace', '1', '--fields', 'x,y,vx,vy,hp', '--json', path]);
    const { trace, state } = JSON.parse(readFileSync(path));
    assert.equal(trace.length, ticks);
    for (const frame of trace) {
      for (const key of ['x', 'y', 'vx', 'vy', 'hp']) {
        assert.ok(Number.isFinite(frame[key]), key + ' at tick ' + frame.tick);
      }
    }
    return { trace, state };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('Title boot', () => {
  assert.match(readFileSync('index.html', 'utf8'), /<script[^>]*src=["'](?:\.\/)?main\.js["']/);
  assert.equal(boot('seed=42', 5).state.mode, 'title');
});
test('Demo autopilot · 320 ticks', () => {
  const { trace, state } = boot('scene=play&demo=1', 320);
  assert.equal(state.mode, 'play');
  assert.ok(state.x > trace[0].x + 300);
  assert.ok(state.hp > 0 && !state.defeat);
});
test('Sanctum demo · 190 ticks', () => {
  const { state } = boot('scene=play&boss=1&demo=1', 190);
  assert.equal(state.mode, 'play');
  assert.equal(state.bossActive, true);
  assert.equal(state.biome, "THE WYRM'S SANCTUM");
});

function fixture() {
  const notes = [], sounds = [], volumes = [], stops = [];
  const app = { seed: 42, events: createEvents(), loop: { hitstop: n => stops.push(n) },
    audio: { play: id => sounds.push(id), note: voice => notes.push(voice),
      setVolume: (bus, value) => volumes.push([bus, value]) } };
  const run = createRunState();
  const camera = createCamera({ viewW: VIEW_W, viewH: VIEW_H, seed: app.seed });
  const audio = createAudioSystem(app, camera, run);
  return { app, camera, run, audio, notes, sounds, volumes, stops };
}

test('Every event, sword pitches, impact and reset', () => {
  const { app, audio, stops, sounds } = fixture();
  const emit = (event, combo) => app.events.emit(event, { x: 50, y: 100, facing: -1, combo });
  for (const combo of [1, 2, 3]) emit(EVENTS.HERO_ATTACK, combo);
  const pitches = sounds.map(id => resolveSynth(id)[1]);
  assert.ok(pitches[0] < pitches[1] && pitches[1] < pitches[2]);
  emit(EVENTS.ENEMY_HIT);
  emit(EVENTS.HERO_PARRY);
  assert.ok(audio.feel.tick().kickX < 0);
  assert.deepEqual(stops, [4]);
  for (const event of Object.values(EVENTS)) {
    const count = sounds.length;
    emit(event, 1);
    assert.equal(sounds.length, count + 1, event);
    assert.notEqual(resolveSynth(sounds.at(-1))[0], 'generic', event);
  }
  assert.equal(audio.ps.capacity, 256);
  assert.ok(audio.ps.count > 0);
  audio.reset();
  assert.equal(audio.ps.count, 0);
});

test('Reactive voices, mute and one-shot endings', () => {
  const { run, app, audio, notes, volumes } = fixture();
  function listen(ticks) {
    notes.length = 0;
    for (let i = 0; i < ticks; i++) audio.feel.tick(STEP);
    return new Set(notes);
  }
  assert.ok(listen(60).has('organ'));
  run.biomeIndex = 1;
  assert.ok(listen(60).has('kick'));
  run.bossActive = true;
  assert.ok(!listen(120).has('lead'));
  run.bossPhase = 2;
  const urgent = listen(120);
  assert.ok(urgent.has('lead') && urgent.has('hat'));
  run.muted = true;
  listen(10);
  run.muted = false;
  listen(10);
  assert.deepEqual(volumes.slice(-2), [['master', 0], ['master', 1]]);
  for (const event of [EVENTS.BOSS_DEFEAT, EVENTS.HERO_DEATH]) {
    audio.reset();
    app.events.emit(event, {});
    assert.ok(listen(480).has('bell'));
    app.events.emit(event, {});
    assert.equal(listen(120).size, 0);
  }
});

function game() {
  const context = fixture();
  const { app, run, camera, audio } = context;
  const world = createWorldSystem(app, run);
  const hero = createHeroSystem(world, app, run);
  const enemies = createEnemySystem(world, app, run);
  world.reset();
  hero.reset();
  enemies.reset();
  camera.setScene({ pxW: world.grid.pxW, pxH: world.grid.pxH });
  camera.snap(hero.ctl.body);
  const input = createVirtualInput(['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'guard', 'spell', 'heal', 'interact']);
  input.held = input.down;
  function tick(action) {
    input.releaseAll();
    if (action) input.hold(action);
    input.update();
    hero.update(STEP, input);
    enemies.update(STEP, hero);
    world.update(STEP, camera, hero.ctl.body, hero.ctl.anim.vx, hero.ctl.anim.vy);
    audio.update(STEP);
    audio.feel.tick(STEP);
  }
  return { ...context, world, hero, enemies, tick };
}

test('Grid, spawn, lava and bridges', () => {
  const { world, hero } = game();
  const g = buildDungeonGrid();
  assert.deepEqual([g.w, g.h, g.tile, g.pxW, g.pxH], [300, 34, 8, 2400, 272]);
  assert.equal(g.kinds.length, g.w * g.h);
  const tile = (x, y) => g.kinds[Math.floor(y / g.tile) * g.w + Math.floor(x / g.tile)];
  for (const x of [world.spawnX, 900, 1180, 1600, 1820, 2200]) assert.equal(tile(x, 224), 1);
  for (const x of [1000, 1280]) {
    assert.equal(tile(x, 232), 0);
    assert.equal(tile(x, 192), 1);
    assert.ok(world.isInLava({ x, y: 232, w: 8, h: 16 }));
  }
  const b = hero.ctl.body;
  assert.ok(!world.isInLava(b));
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) assert.equal(tile(x, y), 0);
  }
});

test('Lever, portcullis, chest and altar', () => {
  const { world, run, tick } = game();
  const interact = p => world.tryInteract(p.x, p.y);
  assert.ok(!run.gateOpen);
  assert.equal(interact(world.lever), 'lever');
  for (let i = 0; i < 60; i++) tick();
  assert.ok(run.gateOpen && world.lever.pulled);
  assert.equal(world.portcullis.openAmount, 1);
  const chest = world.chests[0];
  assert.equal(interact(chest), 'chest');
  interact(chest);
  assert.equal(run.gold, chest.gold);
  run.flasks = 0;
  assert.equal(interact(world.altar), 'altar');
  assert.ok(run.altarMenuOpen && run.altarUsed);
  assert.equal(run.flasks, run.maxFlasks);
});

test('Sword combo kills a skeleton', () => {
  const { hero, enemies, run, tick } = game();
  for (let i = 0; i < 20; i++) tick();
  const target = enemies.enemies[0];
  target.x = hero.ctl.anim.x + 22;
  const hp = target.hp;
  tick('attack');
  assert.ok(target.hp < hp && target.hp > 0);
  for (let i = 1; i <= 45; i++) tick(i % 15 === 0 ? 'attack' : undefined);
  assert.ok(!enemies.enemies.includes(target));
  assert.equal(run.slain, 1);
});

test('Timed parry reflects a hostile bolt and restores mana', () => {
  const { hero, run, enemies, tick } = game();
  for (let i = 0; i < 20; i++) tick();
  run.mana = 0;
  enemies.projectiles.push({ x: hero.ctl.anim.x + 3, y: hero.ctl.anim.y - 10,
    vx: -120, vy: 0, damage: 16, life: 2 });
  tick('guard');
  assert.equal(run.parries, 1);
  assert.ok(run.mana >= 18);
  assert.equal(run.hp, run.maxHp);
  assert.equal(enemies.projectiles.length, 0);
  const reflected = hero.combat.projectiles[0];
  assert.ok(reflected.friendly && reflected.vx > 0);
});

test('Ignis Rex · phases 1 → 2 → 3 → victory', () => {
  const { hero, enemies, run, tick } = game();
  hero.ctl.body.x = 1820;
  tick();
  assert.ok(run.bossActive);
  const phases = new Set([run.bossPhase]);
  // Place friendly bolts at the moving target. Collision, HP thresholds
  // and the terminal state belong to the actual enemy update.
  for (let i = 0; i < 20 && !run.victory; i++) {
    const { x, y } = enemies.getBoss();
    hero.combat.projectiles.push({ x, y, vx: 0, vy: 0, damage: 36, life: 1, friendly: true, kind: 'fire' });
    tick();
    phases.add(run.bossPhase);
  }
  assert.deepEqual([...phases], [1, 2, 3]);
  assert.equal(run.bossHp, 0);
  assert.equal(run.bossDefeated, true);
  assert.equal(run.victory, true);
});

console.table(results);
console.log(results.filter(row => row.result === 'PASS').length + '/' + results.length + ' checks passed');
