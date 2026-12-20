// @ts-check
/**
 * main.js — Dragons & Dungeons: Emberkeep entry point & scene router.
 */
import {
  createApp, STEP, setFrame, createCamera, createStore, createVirtualInput,
} from './engine/pixelcore.js';
import { VIEW_W, VIEW_H, createRunState } from './src/state.js';
import { initPalette, PALETTE_NAME } from './src/palette.js';
import { createWorldSystem, WORLD_STACK } from './src/world/index.js';
import { createHeroSystem } from './src/hero/index.js';
import { createEnemySystem } from './src/enemies/index.js';
import { createUiSystem } from './src/ui/index.js';
import { createAudioSystem } from './src/audio/index.js';

setFrame(VIEW_W, VIEW_H);
initPalette();

const STORE = createStore('emberkeep.save', { bestTime: null, bestGold: 0, wins: 0 });
const IDLE_INPUT = createVirtualInput(['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'guard', 'spell', 'heal', 'interact', 'confirm', 'pause', 'restart', 'mute']);

let lifeStats = () => null;
let sceneLights = () => [];

function createGameScene(app, data = {}) {
  const classId = data.classId || app.param('class', 'vanguard');
  const demo = !!app.param('demo', false);
  const startAtBoss = !!app.param('boss', false);
  const mode = data.mode || (app.param('scene', '') === 'play' || demo || startAtBoss ? 'play' : 'title');

  const run = createRunState(classId);
  const world = createWorldSystem(app, run);
  const cam = createCamera({ viewW: VIEW_W, viewH: VIEW_H, seed: app.seed });
  const hero = createHeroSystem(world, app, run);
  const enemies = createEnemySystem(world, app, run);
  const ui = createUiSystem(app, STORE);
  const audio = createAudioSystem(app, cam, run);

  let isTitle = mode === 'title';

  function resetAll() {
    Object.assign(run, createRunState(ui.getSelectedClass ? ui.getSelectedClass() : classId));
    world.reset();
    hero.reset();
    enemies.reset();
    audio.reset();
    if (startAtBoss) {
      hero.ctl.body.x = 1820;
      hero.ctl.body.y = 200;
      run.gateOpen = true;
      world.lever.pulled = true;
    }
    cam.setScene({ pxW: world.grid.pxW, pxH: world.grid.pxH });
    cam.snap(hero.ctl.body);
  }

  function stepSim(dt, input) {
    if (isTitle) {
      ui.updateTitleInput(input, (chosenClass) => {
        isTitle = false;
        Object.assign(run, createRunState(chosenClass));
        if (startAtBoss) {
          hero.ctl.body.x = 1820;
          hero.ctl.body.y = 200;
        }
      });
      world.update(dt, cam, null, 0, 0);
      return;
    }

    const blocked = ui.updateOverlayInput(
      input,
      run,
      () => { resetAll(); },
      () => { isTitle = true; resetAll(); },
    );
    if (blocked || run.paused || run.altarMenuOpen || run.victory || run.defeat) {
      audio.setPaused?.(run.paused || run.altarMenuOpen);
      world.update(dt, cam, null, 0, 0);
      return;
    }
    audio.setPaused?.(false);

    run.elapsed += dt;
    run.biomeBannerTimer = Math.max(0, run.biomeBannerTimer - dt);
    run.bossPhaseBannerTimer = Math.max(0, run.bossPhaseBannerTimer - dt);
    run.hurtVignette = Math.max(0, run.hurtVignette - dt * 2.4);
    run.parryFlash = Math.max(0, run.parryFlash - dt * 3.0);
    run.staminaWarnTimer = Math.max(0, run.staminaWarnTimer - dt);
    for (let i = run.floatingTexts.length - 1; i >= 0; i--) {
      const ft = run.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) run.floatingTexts.splice(i, 1);
    }

    hero.update(dt, input, { demo });
    world.stepRider?.(dt, hero.ctl.body, hero.ctl.anim);
    const atkBox = hero.getAttackHitbox();
    if (atkBox) world.hitBreakables?.(atkBox, run);
    enemies.update(dt, hero);
    run.promptText = world.getInteractPrompt(hero.ctl.anim.x, hero.ctl.anim.y);
    world.update(dt, cam, hero.ctl.body, hero.ctl.anim.vx, hero.ctl.anim.vy);
    audio.update(dt);
    const lookX = hero.lookAheadX || 0;
    cam.update(dt, {
      x: Math.max(0, Math.min(world.grid.pxW - hero.ctl.body.w, hero.ctl.body.x + lookX)),
      y: hero.ctl.body.y,
      w: hero.ctl.body.w,
      h: hero.ctl.body.h,
    });
  }

  resetAll();
  lifeStats = () => world.life.stats;
  sceneLights = () => world.lights;

  return {
    camera: cam,
    enter() {
      app.renderer.setEnvironment(world.env);
      app.renderer.preloadPalette(PALETTE_NAME);
      app.setLayers(world.baked);
    },
    update(dt) {
      stepSim(dt, app.input);
    },
    time(t) {
      resetAll();
      for (let i = 0, n = Math.round(t / STEP); i < n; i++) stepSim(STEP, IDLE_INPUT);
    },
    render(r) {
      app.renderer.setEnvironment(world.env);
      world.render(r, 0);
      enemies.render(r);
      hero.render(r);
      world.render(r, 1);
      audio.renderFx(r);
    },
    drawUi(uiBatch) {
      if (isTitle) ui.drawTitle(uiBatch, app.sceneTick / 60);
      else ui.drawHud(uiBatch, run, cam);
    },
    inspect() {
      return {
        mode: isTitle ? 'title' : 'play',
        x: Math.round(hero.ctl.anim.x),
        y: Math.round(hero.ctl.anim.y),
        vx: Math.round(hero.ctl.anim.vx),
        vy: Math.round(hero.ctl.anim.vy),
        hp: run.hp,
        maxHp: run.maxHp,
        gold: run.gold,
        slain: run.slain,
        peakCombo: run.peakCombo,
        checkpointsLit: run.checkpointsLit,
        biome: run.biomeName,
        gateOpen: run.gateOpen,
        bossActive: run.bossActive,
        bossStaggered: run.bossStaggered,
        bossHp: run.bossHp,
        bossPhase: run.bossPhase,
        victory: run.victory,
        defeat: run.defeat,
        camX: Math.round(cam.x),
        enemiesAlive: enemies.enemies.length,
        life: { ...world.life.stats },
      };
    },
    boxes() {
      return [hero.getBox(), ...enemies.boxes()];
    },
  };
}

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const app = await createApp({
  canvas,
  width: VIEW_W,
  height: VIEW_H,
  seed: 42,
  scenes: { game: createGameScene },
  initial: 'game',
  input: {
    actions: {
      left: ['ArrowLeft', 'KeyA'],
      right: ['ArrowRight', 'KeyD'],
      up: ['ArrowUp', 'KeyW'],
      down: ['ArrowDown', 'KeyS'],
      jump: ['Space', 'ArrowUp', 'KeyW'],
      attack: ['KeyJ', 'KeyZ'],
      dash: ['ShiftLeft', 'ShiftRight', 'KeyK', 'KeyX'],
      guard: ['KeyL', 'KeyC'],
      spell: ['KeyU', 'KeyQ', 'KeyF'],
      heal: ['KeyH', 'KeyR'],
      interact: ['KeyE'],
      confirm: ['Enter'],
      pause: ['Escape', 'KeyP'],
      restart: ['KeyR'],
      mute: ['KeyM'],
    },
  },
  rendererOptions: { depth: WORLD_STACK.depth },
  audio: { manifest: {}, storageKey: 'emberkeep.audio' },
});

const page = /** @type {any} */ (globalThis).__px;
if (page) {
  page.life = () => lifeStats();
  page.lights = () => sceneLights();
}

app.start();
canvas.focus();
