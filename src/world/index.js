// @ts-check
/**
 * src/world/index.js — Dungeon World, Biomes, Multi-Plane Baker, Collision Grid & Interactive Props
 * Owner: Agent 1 (codex-binary)
 */
import {
  TILE,
  setFrame,
  bakeScene,
  layerStack,
  createTilemap,
  createCollider,
  createWind,
  createLife,
  createParticles,
  withUrlEnv,
  blendEnv,
  hexToLinear,
} from '../../engine/pixelcore.js';
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, EVENTS, biomeAt } from '../state.js';
import { PALETTE_NAME, LIGHT_LAVA, LIGHT_MOON } from '../palette.js';

import { stages } from './architecture.js';
import { createDynamics, overlaps } from './dynamics.js';
import { populate } from './props.js';

setFrame(VIEW_W, VIEW_H);

/**
 * Build the 8px collision grid for the 2400x270 dungeon across all 3 biomes.
 * Solid floors, jump-through ledges and paired slopes at each magma vent.
 */
export function buildDungeonGrid(movingLift = false) {
  const tw = Math.ceil(WORLD_W / 8); // 300 tiles
  const th = Math.ceil(WORLD_H / 8); // 34 tiles (272px)
  const kinds = new Uint8Array(tw * th);
  const mats = new Uint8Array(tw * th);

  const fill = (x0, y0, x1, y1, val = TILE.SOLID, mat = 1) => {
    const tx0 = Math.max(0, Math.floor(x0 / 8));
    const ty0 = Math.max(0, Math.floor(y0 / 8));
    const tx1 = Math.min(tw, Math.ceil(x1 / 8));
    const ty1 = Math.min(th, Math.ceil(y1 / 8));
    for (let ty = ty0; ty < ty1; ty++) {
      for (let tx = tx0; tx < tx1; tx++) {
        kinds[ty * tw + tx] = val;
        mats[ty * tw + tx] = val ? mat : 0;
      }
    }
  };

  // Continuous dungeon floor baseline (y = 224..272) with ceiling (y = 0..16)
  fill(0, 224, WORLD_W, WORLD_H, 1);
  fill(0, 0, WORLD_W, 16, 1);

  // Jump-through ledges leave room for recovery even directly below a slab.
  const ledge = (x, y, width) => fill(x, y, x + width, y + 8, TILE.ONEWAY);
  ledge(280, 184, 80);
  ledge(392, 192, 40);
  ledge(456, 176, 88);
  ledge(640, 184, 80);

  // Low bridge stones and a second path above the longer channel.
  fill(960, 224, 1080, 248, 0);
  fill(1240, 224, 1384, 248, 0);
  fill(984, 224, 1056, 232);
  fill(1264, 224, 1360, 232);
  // Each vent has a one-tile opening between two walkable bevels.
  for (const x of [960, 1056, 1240, 1360]) {
    fill(x, 224, x + 8, 232, TILE.SLOPE_L);
    fill(x + 16, 224, x + 24, 232, TILE.SLOPE_R);
  }
  if (!movingLift) ledge(1296, 184, 80);
  ledge(1488, 184, 96);

  ledge(1856, 184, 88);
  ledge(2096, 184, 88);

  return {
    w: tw,
    h: th,
    tile: 8,
    pxW: tw * 8,
    pxH: th * 8,
    seed: 42,
    kinds,
    mats,
    marks: new Map(),
    exits: [],
    rows: [],
  };
}

export const WORLD_STACK = layerStack({
  planes: [
    { name: 'mid', z: 0.68, parallax: 0.52, haze: 0.22 },
    { name: 'far', z: 0.84, parallax: 0.24, haze: 0.48 },
  ],
  play: 'SURFACE',
  near: [{ name: 'fore', z: 0.14, parallax: 1.15 }],
  haze: { color: 0x121a2a, from: 0.2, to: 0.52 },
});

export function createBiomeEnvs() {
  const stack = WORLD_STACK;

  const base = (over) =>
    withUrlEnv(
      stack.apply({
        palette: PALETTE_NAME,
        areas: [],
        rim: { plane: true, width: 2, gain: 0.5, minThick: 6 },
        shafts: {
          mode: 'parallel',
          dir: [-0.35, 0.92],
          intensity: 0.27,
          color: LIGHT_MOON,
          levels: 3,
          bars: { x: 240, y: 14, width: 14, count: 5, pitch: 53, length: 220 },
        },
        bloom: { threshold: 0.72, strength: 0.55, halo: 0 },
        lights: { dither: 0.02 },
        ...over,
      }),
    );

  const crypts = base({
    sky: { top: [0.014, 0.022, 0.044], bottom: [0.042, 0.062, 0.1] },
    ambient: { near: [0.17, 0.22, 0.29], far: [0.16, 0.21, 0.3] },
    sun: { dir: [-0.35, 0.92], color: LIGHT_MOON, intensity: 0.65 },
    fog: { near: [0.03, 0.05, 0.09], far: [0.07, 0.1, 0.16], start: 0.55 },
  });

  const foundry = base({
    shafts: { intensity: 0 },
    sky: { top: [0.032, 0.014, 0.012], bottom: [0.12, 0.042, 0.018] },
    ambient: { near: [0.32, 0.17, 0.12], far: [0.22, 0.12, 0.08] },
    sun: { dir: [0.15, -0.88], color: LIGHT_LAVA, intensity: 0.55 },
    fog: { near: [0.08, 0.035, 0.02], far: [0.16, 0.06, 0.025], start: 0.5 },
  });

  const sanctum = base({
    shafts: { intensity: 0 },
    sky: { top: [0.024, 0.01, 0.016], bottom: [0.14, 0.045, 0.02] },
    ambient: { near: [0.28, 0.14, 0.18], far: [0.2, 0.1, 0.09] },
    sun: { dir: [0.25, 0.85], color: hexToLinear(0xffb454), intensity: 0.82 },
    fog: { near: [0.07, 0.03, 0.025], far: [0.14, 0.05, 0.03], start: 0.48 },
  });

  return { stack, envs: [crypts, foundry, sanctum] };
}

/**
 * Create the complete dungeon world (baked multi-plane layers, tilemap, interactive props, life kits).
 * @param {any} app
 * @param {any} run
 */
export function createWorldSystem(app, run) {
  const seed = app.seed || 42;
  const grid = buildDungeonGrid(true);
  const map = createTilemap(grid, { inset: 16 });
  const { stack, envs } = createBiomeEnvs();
  const activeEnv = { ...envs[0], areas: [] };

  const baked = bakeScene({
    seed,
    view: [VIEW_W, VIEW_H],
    size: [grid.pxW, grid.pxH],
    layers: stack.layers,
    grid,
    stages,
  });

  const wind = createWind({ x: 8, gust: 14, seed });
  const collider = createCollider({ tilemap: map });
  const life = createLife({
    wind,
    particles: createParticles({ capacity: 128, seed }),
    events: app.events,
    collider,
    view: [VIEW_W, VIEW_H],
    seed,
    layers: stack,
  });

  const dynamics = createDynamics(map, app.events, run);
  const state = {
    movingPlatforms: dynamics.movingPlatforms,
    stepRider: dynamics.stepRider,
    breakables: dynamics.breakables,
    hitBreakables: dynamics.hitBreakables,
    checkpoints: dynamics.checkpoints,
    grid,
    map,
    stack,
    baked,
    env: activeEnv,
    wind,
    life,
    lights: dynamics.checkpoints.map(cp => cp.light),
    spawnX: 56,
    spawnY: 204,
    lavaZones: [
      { x: 960, y: 230, w: 120, h: 40 },
      { x: 1240, y: 230, w: 144, h: 40 },
    ],
    waterZones: [{ x: 350, y: 214, w: 140, h: 14 }],
    lever: { x: 752, y: 224, pulled: false },
    portcullis: { x: 824, y: 152, w: 14, h: 72, openAmount: 0 },
    altar: { x: 1535, y: 184, used: false },
    chests: [
      { id: 'c1', x: 500, y: 176, opened: false, lid: 0, gold: 50 },
      { id: 'c2', x: 1160, y: 224, opened: false, lid: 0, gold: 75 },
      { id: 'c3', x: 1640, y: 224, opened: false, lid: 0, gold: 100 },
    ],
  };

  const props = populate(state, app.events, dynamics);
  function reset() {
    props.reset();
    dynamics.reset();
    run.checkpointX = state.spawnX;
    run.checkpointY = state.spawnY;
    state.lever.pulled = false;
    state.portcullis.openAmount = 0;
    state.altar.used = false;
    for (const c of state.chests) c.opened = false;
    run.gateOpen = false;
    run.altarUsed = false;
  }

  function update(dt, cam, heroBox, heroVx, heroVy) {
    if (state.lever.pulled && state.portcullis.openAmount < 1) {
      state.portcullis.openAmount = Math.min(1, state.portcullis.openAmount + dt * 1.6);
    }
    if (heroBox) {
      dynamics.update(dt, heroBox);
      life.actor(heroBox, heroVx, heroVy);
      const b = biomeAt(heroBox.x + heroBox.w * 0.5);
      if (b.index !== run.biomeIndex) {
        run.biomeIndex = b.index;
        run.biomeName = b.title;
        run.biomeBannerTimer = 3.2;
        app.events.emit(EVENTS.BIOME_CHANGE, { biome: b });
      }
    }
    // Smoothly blend biome environment based on camera center
    const cx = cam.x + VIEW_W * 0.5;
    let targetEnv = envs[0];
    if (cx < 930) {
      const t = Math.max(0, Math.min(1, (cx - 750) / 180));
      targetEnv = t > 0 ? blendEnv(envs[0], envs[1], t) : envs[0];
    } else if (cx < 1770) {
      const t = Math.max(0, Math.min(1, (cx - 1590) / 180));
      targetEnv = t > 0 ? blendEnv(envs[1], envs[2], t) : envs[1];
    } else {
      targetEnv = envs[2];
    }
    Object.assign(activeEnv, targetEnv);
    props.update(dt, heroBox, heroVy);
    life.update(dt, cam);
  }

  function tryInteract(heroX, heroY) {
    if (dynamics.ignite(heroX, heroY)) return 'checkpoint';
    if (!state.lever.pulled && Math.abs(heroX - state.lever.x) < 28 && Math.abs(heroY - state.lever.y) < 34) {
      state.lever.pulled = true;
      run.gateOpen = true;
      app.events.emit(EVENTS.LEVER_PULL, { x: state.lever.x, y: state.lever.y });
      return 'lever';
    }
    for (const c of state.chests) {
      if (!c.opened && Math.abs(heroX - c.x) < 26 && Math.abs(heroY - c.y) < 30) {
        c.opened = true;
        run.gold += c.gold;
        app.events.emit(EVENTS.CHEST_OPEN, { x: c.x, y: c.y, gold: c.gold });
        return 'chest';
      }
    }
    if (!state.altar.used && Math.abs(heroX - state.altar.x) < 30 && Math.abs(heroY - state.altar.y) < 34) {
      state.altar.used = true;
      run.altarUsed = true;
      run.flasks = run.maxFlasks;
      run.hp = run.maxHp;
      run.altarMenuOpen = true;
      app.events.emit(EVENTS.ALTAR_OPEN, { x: state.altar.x, y: state.altar.y });
      return 'altar';
    }
    return null;
  }

  function getInteractPrompt(heroX, heroY) {
    if (state.checkpoints.some(c => !c.lit && Math.hypot(c.x - heroX, c.y - heroY) <= 28))
      return '[E] LIGHT CHECKPOINT';
    if (!state.lever.pulled && Math.abs(heroX - state.lever.x) < 30 && Math.abs(heroY - state.lever.y) < 36) {
      return '[E] PULL RUNIC LEVER';
    }
    for (const c of state.chests) {
      if (!c.opened && Math.abs(heroX - c.x) < 28 && Math.abs(heroY - c.y) < 32) {
        return '[E] OPEN TREASURE CHEST';
      }
    }
    if (!state.altar.used && Math.abs(heroX - state.altar.x) < 34 && Math.abs(heroY - state.altar.y) < 36) {
      return '[E] COMMUNE AT RELIC ALTAR';
    }
    return '';
  }

  function isInWater(box) {
    return state.waterZones.some(zone => overlaps(box, zone));
  }

  function isInLava(box) {
    for (const z of state.lavaZones) {
      if (box.x + box.w > z.x && box.x < z.x + z.w && box.y + box.h > z.y && box.y < z.y + z.h) return true;
    }
    return false;
  }

  function render(r, pass) {
    if (pass === 0) {
      life.draw(r.batch, 0, r.camera);
      props.draw(r.batch);
    } else {
      life.draw(r.batch, 1);
      life.drawFx(r.fx);
      props.fx(r);
      life.lights(r);
      life.areas(activeEnv);
    }
  }

  return {
    ...state,
    reset,
    update,
    render,
    tryInteract,
    getInteractPrompt,
    isInLava,
    isInWater,
  };
}
