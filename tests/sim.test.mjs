import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCamera, createEvents, createVirtualInput, noteMidi, paletteNames, resolveSynth,
  setFrame, STEP, TILE } from '../engine/pixelcore.js';
import { CLASSES, EVENTS, RELICS, VIEW_W, VIEW_H, createRunState, biomeAt } from '../src/state.js';
import { initPalette } from '../src/palette.js';
import { buildDungeonGrid, createWorldSystem } from '../src/world/index.js';
import { createHeroSystem } from '../src/hero/index.js';
import { createEnemySystem } from '../src/enemies/index.js';
import { createOrdnance } from '../src/enemies/projectiles.js';
import { createUiSystem } from '../src/ui/index.js';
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
test('Multi-biome autopilot · Crypts to Foundry in 600 ticks', () => {
  const { trace, state } = boot('scene=play&demo=1', 600);
  assert.equal(biomeAt(trace[0].x).index, 0);
  assert.equal(state.biome, 'THE MAGMA FOUNDRY');
  assert.equal(state.gateOpen, true);
  assert.ok(state.slain >= 1 && state.hp > 0);
});

test('Sanctum demo · 190 ticks', () => {
  const { state } = boot('scene=play&boss=1&demo=1', 190);
  assert.equal(state.mode, 'play');
  assert.equal(state.bossActive, true);
  assert.equal(state.biome, "THE WYRM'S SANCTUM");
});

function fixture(classId) {
  const notes = [], sounds = [], volumes = [], stops = [];
  const app = { seed: 42, events: createEvents(), loop: { hitstop: n => stops.push(n) },
    audio: { play: id => sounds.push(id), note: voice => notes.push(voice),
      setVolume: (bus, value) => volumes.push([bus, value]) } };
  const run = createRunState(classId);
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

test('Crypts bell harmony, Foundry hammer and Phase 3 percussion and lead', () => {
  const { app, audio, run } = fixture();
  const voices = [];
  app.audio.note = (voice, pitch) => voices.push({ voice, pitch });
  function listen(ticks) {
    voices.length = 0;
    for (let i = 0; i < ticks; i++) audio.update(STEP);
  }
  const pitches = voice => voices.filter(n => n.voice === voice).map(n => n.pitch);
  listen(1);
  assert.deepEqual(pitches('bell'), ['A4', 'D5'].map(noteMidi));
  run.biomeIndex = 1;
  listen(60);
  assert.ok(pitches('hat').includes(noteMidi('A7')));
  assert.ok(pitches('bell').includes(noteMidi('D6')));
  run.bossActive = true;
  run.bossPhase = 2;
  listen(412); // Four bars at 140 BPM
  const leads = pitches('lead').length;
  const kicks = pitches('kick').length;
  assert.equal(pitches('clap').length, 0);
  run.bossPhase = 3;
  listen(412);
  assert.ok(pitches('clap').length > 0);
  assert.ok(pitches('lead').length > leads);
  assert.ok(pitches('kick').length > kicks);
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

function game(classId) {
  const context = fixture(classId);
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
  assert.deepEqual(world.lavaZones, [
    { x: 960, y: 230, w: 120, h: 40 },
    { x: 1240, y: 230, w: 144, h: 40 },
  ]);
  for (const { x, y, w } of world.lavaZones) {
    for (const vent of [x, x + w - 24]) {
      assert.deepEqual([0, 8, 16].map(dx => tile(vent + dx, 224)), [TILE.SLOPE_L, 0, TILE.SLOPE_R]);
      assert.ok(world.isInLava({ x: vent + 8, y, w: 8, h: 16 }));
    }
    for (let stone = x + 24; stone < x + w - 24; stone += 8) {
      assert.equal(tile(stone, 224), TILE.SOLID);
      assert.equal(tile(stone, 232), 0);
      assert.ok(!world.isInLava({ x: stone, y: 202, w: 8, h: 22 }));
    }
  }
  for (let x = 1296; x < 1376; x += 8) assert.equal(tile(x, 184), TILE.ONEWAY);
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

test('Class stats, spell damage and first sword strike', () => {
  for (const [id, stats, kind, damage, reach, duration] of [
    ['vanguard', [130, 70, 100], 'frost', 23, 32, .17],
    ['pyromancer', [95, 130, 110], 'fire', 33, 28, .17],
    ['shadowblade', [105, 90, 130], 'frost', 25, 28, .136],
  ]) {
    const { run, hero, tick } = game(id);
    assert.deepEqual([run.hp, run.mana, run.stamina], stats, id);
    tick('spell');
    const [bolt] = hero.combat.projectiles;
    assert.deepEqual([bolt.kind, bolt.damage, bolt.friendly, run.mana], [kind, damage, true, stats[1] - 18], id);
    tick('attack');
    assert.equal(hero.getAttackHitbox().w, reach, id);
    assert.ok(Math.abs(hero.combat.attackDuration - duration) < 1e-6, id);
  }
});

test('Relic altar applies exactly one selected blessing', () => {
  for (const [name, direction] of [['SUNFIRE SIGIL'], ['AEGIS HEART', 'right'], ['ARCANE CROWN', 'left']]) {
    const { app, world, run } = game();
    const ui = createUiSystem(app, {});
    const { x, y } = world.altar;
    run.hp = run.mana = 1;
    assert.equal(world.tryInteract(x, y), 'altar');
    const base = { ...run };
    const press = key => ui.updateOverlayInput({ pressed: action => action === key }, run);
    if (direction) press(direction);
    press('confirm');
    assert.deepEqual(run.relics, [name]);
    assert.equal(run.altarMenuOpen, false);
    assert.notEqual(world.tryInteract(x, y), 'altar');
    if (name === 'SUNFIRE SIGIL') assert.equal(run.damageMult, base.damageMult * 1.28);
    if (name === 'AEGIS HEART') {
      assert.equal(run.maxHp, base.maxHp + 40);
      assert.equal(run.hp, run.maxHp);
      assert.equal(run.maxFlasks, base.maxFlasks + 2);
      assert.equal(run.flasks, run.maxFlasks);
    }
    if (name === 'ARCANE CROWN') {
      assert.equal(run.maxMana, base.maxMana + 45);
      assert.equal(run.mana, run.maxMana);
      assert.equal(run.spellMult, base.spellMult * 1.35);
      assert.equal(run.manaRegenMult, base.manaRegenMult * 1.6);
    }
  }
});

test('Sword combo kills a skeleton', () => {
  const { hero, enemies, run, tick } = game();
  const target = enemies.enemies.find(e => e.kind === 'skeleton');
  hero.ctl.body.x = target.x - 30;
  tick();
  for (let swing = 1; swing <= 3; swing++) {
    const hp = target.hp;
    tick('attack');
    assert.equal(hero.combat.comboStep, swing);
    assert.ok(target.hp < hp);
    if (swing < 3) {
      assert.ok(target.hp > 0);
      for (let i = 0; i < 15; i++) tick(target.x - hero.ctl.anim.x > 20 ? 'right' : undefined);
    }
  }
  assert.equal(target.hp, 0);
  assert.equal(run.gold, target.gold);
  assert.ok(!enemies.enemies.includes(target));
  assert.equal(run.slain, 1);
});

test('Timed parry reflects a hostile bolt and restores mana', () => {
  const { hero, run, world, enemies, tick } = game();
  for (let i = 0; i < 20; i++) tick();
  run.mana = 0;
  const caster = enemies.enemies.find(e => e.kind === 'gargoyle');
  const { x, y } = hero.ctl.anim;
  createOrdnance(world, enemies.projectiles).fire(caster, 'bolt', x + 16, y - 10, -136, 0, 11);
  tick('guard');
  assert.equal(hero.combat.parryTimer, run.parryWindow);
  for (let i = 0; i < 5 && enemies.projectiles.length; i++) tick('guard');
  assert.equal(hero.combat.parryTimer, 0);
  assert.equal(run.parries, 1);
  assert.ok(run.mana >= 20);
  assert.equal(run.hp, run.maxHp);
  assert.equal(enemies.projectiles.length, 0);
  const reflected = hero.combat.projectiles[0];
  assert.equal(reflected.target, caster);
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
  for (let i = 0; i < 20 && run.bossHp > 0; i++) {
    const { x, y } = enemies.getBoss();
    hero.combat.projectiles.push({ x, y, vx: 0, vy: 0, damage: 36, life: 1, friendly: true, kind: 'fire' });
    tick();
    phases.add(run.bossPhase);
  }
  assert.deepEqual([...phases], [1, 2, 3]);
  assert.equal(run.bossHp, 0);
  for (let i = 0; i < 140 && !run.victory; i++) tick();
  assert.equal(run.gold, 500);
  assert.equal(run.bossDefeated, true);
  assert.equal(run.victory, true);
});

console.table(results);
console.log(results.filter(row => row.result === 'PASS').length + '/' + results.length + ' checks passed');
