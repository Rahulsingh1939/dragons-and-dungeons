// @ts-check
/**
 * src/world/index.js — Dungeon World, Biomes, Multi-Plane Baker, Collision Grid & Interactive Props
 * Owner: Agent 1 (codex-binary)
 */
import {
  setFrame, bakeScene, layerStack, Z,
  createTilemap, createCollider, createWind, createLife, createLamp,
  shapeMask, shapeFn, formRelief, formPlane, patternOf, paintSurface,
  bakeOcclusion, withUrlEnv, blendEnv, hexToLinear,
} from '../../engine/pixelcore.js';
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, EVENTS, biomeAt } from '../state.js';
import {
  PALETTE_NAME, RAMP_CRYPT, RAMP_ASHLAR, RAMP_OBSIDIAN, RAMP_EMBER,
  LIGHT_TORCH, LIGHT_LAVA, LIGHT_MOON,
} from '../palette.js';

const S = setFrame(VIEW_W, VIEW_H);

/**
 * Build the 8px collision grid for the 2400x270 dungeon across all 3 biomes.
 * Kinds: 0 = air, 1 = solid stone.
 */
export function buildDungeonGrid() {
  const tw = Math.ceil(WORLD_W / 8); // 300 tiles
  const th = Math.ceil(WORLD_H / 8); // 34 tiles (272px)
  const kinds = new Uint8Array(tw * th);
  const mats = new Uint8Array(tw * th);

  const fill = (x0, y0, x1, y1, val = 1, mat = 1) => {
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

  // Zone I: Sunken Crypts stepping platforms & shallow water basin recess
  fill(280, 184, 360, 196, 1);
  fill(460, 176, 540, 188, 1);
  fill(640, 168, 720, 180, 1);

  // Zone II: Magma Foundry lava chasm & elevated forge bridges
  fill(960, 224, 1080, 248, 0); // lava pit 1
  fill(984, 192, 1056, 204, 1); // stone bridge 1
  fill(1240, 224, 1380, 248, 0); // lava pit 2
  fill(1256, 188, 1320, 200, 1); // stepping forge slab
  fill(1336, 172, 1408, 184, 1); // high anvil platform
  fill(1490, 184, 1580, 196, 1); // Relic Altar dais

  // Zone III: Wyrm's Sanctum boss arena platforms (for dodging firebreath!)
  fill(1860, 176, 1940, 188, 1);
  fill(2100, 176, 2180, 188, 1);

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
  haze: { color: 0x121a2a, from: 0.20, to: 0.52 },
});

export function createBiomeEnvs() {
  const stack = WORLD_STACK;

  const base = (over) => withUrlEnv(stack.apply({
    palette: PALETTE_NAME,
    areas: [],
    bloom: { threshold: 0.72, strength: 0.55, halo: 0 },
    lights: { dither: 0.02 },
    ...over,
  }));

  const crypts = base({
    sky: { top: [0.014, 0.022, 0.044], bottom: [0.042, 0.062, 0.10] },
    ambient: { near: [0.10, 0.13, 0.20], far: [0.16, 0.21, 0.30] },
    sun: { dir: [-0.35, 0.92], color: LIGHT_MOON, intensity: 0.65 },
    fog: { near: [0.03, 0.05, 0.09], far: [0.07, 0.10, 0.16], start: 0.55 },
  });

  const foundry = base({
    sky: { top: [0.032, 0.014, 0.012], bottom: [0.12, 0.042, 0.018] },
    ambient: { near: [0.16, 0.10, 0.08], far: [0.22, 0.12, 0.08] },
    sun: { dir: [0.15, -0.88], color: LIGHT_LAVA, intensity: 0.55 },
    fog: { near: [0.08, 0.035, 0.02], far: [0.16, 0.06, 0.025], start: 0.50 },
  });

  const sanctum = base({
    sky: { top: [0.024, 0.010, 0.016], bottom: [0.14, 0.045, 0.020] },
    ambient: { near: [0.14, 0.09, 0.10], far: [0.20, 0.10, 0.09] },
    sun: { dir: [0.25, 0.85], color: hexToLinear(0xffb454), intensity: 0.55 },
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
  const grid = buildDungeonGrid();
  const map = createTilemap(grid, { inset: 16 });
  const { stack, envs } = createBiomeEnvs();
  const activeEnv = { ...envs[0], areas: [] };

  const baked = bakeScene({
    seed,
    view: [VIEW_W, VIEW_H],
    size: [grid.pxW, grid.pxH],
    layers: stack.layers,
    grid,
    stages: [
      {
        name: 'far_vaults',
        paint(ctx) {
          const F = ctx.layers.far;
          for (let x = 0; x < F.w; x += 64) {
            F.brush({ z: Z.BG2, occ: 0 }).rect(x, 12, 14, F.h - 12, RAMP_CRYPT[1]);
            F.brush({ z: Z.BG2, occ: 0 }).rect(x, 12, 64, 16, RAMP_CRYPT[1]);
          }
        },
      },
      {
        name: 'mid_arches',
        paint(ctx) {
          const M = ctx.layers.mid;
          for (let x = 20; x < M.w; x += 88) {
            M.brush({ z: Z.BG1, occ: 0 }).rect(x, 16, 18, M.h - 16, RAMP_ASHLAR[1]);
            M.brush({ z: Z.BG1, occ: 0 }).rect(x - 4, 16, 26, 8, RAMP_ASHLAR[2]);
          }
        },
      },
      {
        name: 'play_ground',
        paint(ctx) {
          const P = ctx.layers.surface;
          const s = ctx.surface;
          if (!s) return;
          const body = shapeMask(s.solid, s.w, s.h);
          const crust = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && s.up[y * s.w + x] <= 2 ? 1 : 0));
          paintSurface(
            P,
            body,
            formRelief({ surface: s, round: S.px(6), bumps: [[0.03, S.len(8)]], seed }),
            { ramp: RAMP_ASHLAR, body: 2, pattern: patternOf('courses', { cell: [28, 8], seed }), wear: 0.3, occ: 255, seed },
            { z: Z.SURFACE },
          );
          paintSurface(
            P,
            crust,
            formPlane({ pitch: 60 }),
            { ramp: RAMP_CRYPT, body: 3, occ: 255 },
            { z: Z.SURFACE, ztest: false },
          );
          bakeOcclusion(P);
        },
      },
    ],
  });

  const wind = createWind({ x: 8, gust: 14, seed });
  const collider = createCollider({ tilemap: map });
  const life = createLife({ wind, events: app.events, collider, view: [VIEW_W, VIEW_H], seed, layers: stack });

  const torchPositions = [
    [92, 188], [260, 188], [430, 188], [620, 188], [790, 188],
    [930, 178], [1140, 182], [1360, 146], [1540, 158],
    [1760, 184], [1980, 184], [2200, 184],
  ];
  const lights = [];
  for (let i = 0; i < torchPositions.length; i++) {
    const [tx, ty] = torchPositions[i];
    const color = tx >= 840 ? LIGHT_LAVA : LIGHT_TORCH;
    const lamp = createLamp({
      x: tx,
      y: ty,
      color,
      intensity: 1.25,
      radius: 118,
      model: 'flicker',
      important: i < 2,
      name: `torch_${i}`,
    });
    life.add(lamp);
    lights.push({ name: `torch_${i}`, x: tx, y: ty, color, intensity: 1.25, radius: 118, kind: 'point' });
  }

  const state = {
    grid,
    map,
    stack,
    baked,
    env: activeEnv,
    wind,
    life,
    lights,
    spawnX: 56,
    spawnY: 204,
    lavaZones: [
      { x: 960, y: 230, w: 120, h: 40 },
      { x: 1240, y: 230, w: 140, h: 40 },
    ],
    waterZones: [
      { x: 350, y: 218, w: 140, h: 12 },
    ],
    lever: { x: 752, y: 224, pulled: false },
    portcullis: { x: 824, y: 152, w: 14, h: 72, openAmount: 0 },
    altar: { x: 1535, y: 184, used: false },
    chests: [
      { id: 'c1', x: 500, y: 176, opened: false, gold: 50 },
      { id: 'c2', x: 1160, y: 224, opened: false, gold: 75 },
      { id: 'c3', x: 1640, y: 224, opened: false, gold: 100 },
    ],
  };

  function reset() {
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
    if (cx < 840) {
      const t = Math.max(0, Math.min(1, (cx - 680) / 160));
      targetEnv = t > 0 ? blendEnv(envs[0], envs[1], t) : envs[0];
    } else if (cx < 1680) {
      const t = Math.max(0, Math.min(1, (cx - 1520) / 160));
      targetEnv = t > 0 ? blendEnv(envs[1], envs[2], t) : envs[1];
    } else {
      targetEnv = envs[2];
    }
    Object.assign(activeEnv, targetEnv);
    life.update(dt, cam);
  }

  function tryInteract(heroX, heroY) {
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

  function isInLava(box) {
    for (const z of state.lavaZones) {
      if (box.x + box.w > z.x && box.x < z.x + z.w && box.y + box.h > z.y && box.y < z.y + z.h) return true;
    }
    return false;
  }

  function render(r, pass) {
    if (pass === 0) {
      life.draw(r.batch, 0, r.camera);
      // Draw lava glow rectangles
      for (const lz of state.lavaZones) {
        r.batch.style({ z: Z.SURFACE - 0.01, occ: 0, emis: 170 });
        r.batch.rect(lz.x, lz.y + 4, lz.w, lz.h, RAMP_EMBER[3]);
        r.batch.rect(lz.x, lz.y + 4, lz.w, 3, RAMP_EMBER[4]);
      }
      // Draw chests, lever, altar, portcullis
      r.batch.style({ z: Z.PROP, occ: 0, emis: 0 });
      for (const c of state.chests) {
        r.batch.rect(c.x - 8, c.y - 10, 16, 10, c.opened ? RAMP_OBSIDIAN[2] : RAMP_EMBER[1]);
        r.batch.rect(c.x - 8, c.y - 8, 16, 2, RAMP_EMBER[4]);
      }
      // Lever
      r.batch.rect(state.lever.x - 3, state.lever.y - 12, 6, 12, RAMP_ASHLAR[3]);
      r.batch.style({ z: Z.PROP, occ: 0, emis: state.lever.pulled ? 140 : 60 });
      r.batch.rect(state.lever.x - (state.lever.pulled ? -2 : 4), state.lever.y - 16, 4, 4, RAMP_EMBER[4]);
      // Portcullis gate
      const gateH = Math.round(state.portcullis.h * (1 - state.portcullis.openAmount));
      if (gateH > 2) {
        r.batch.style({ z: Z.PROP, occ: 180, emis: 0 });
        r.batch.rect(state.portcullis.x, state.portcullis.y, state.portcullis.w, gateH, RAMP_OBSIDIAN[3]);
      }
      // Relic Altar
      r.batch.style({ z: Z.PROP, occ: 0, emis: state.altar.used ? 40 : 150 });
      r.batch.rect(state.altar.x - 10, state.altar.y - 16, 20, 16, RAMP_ASHLAR[3]);
      r.batch.rect(state.altar.x - 4, state.altar.y - 24, 8, 8, RAMP_EMBER[4]);
    } else {
      life.draw(r.batch, 1);
      life.drawFx(r.fx);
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
  };
}
