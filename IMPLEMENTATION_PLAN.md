# IMPLEMENTATION PLAN — Dragons & Dungeons: Emberkeep

## Phase 0: Foundation, Repo & Blender 3D Art Direction
- [x] Create GitHub repository `Rahulsingh1939/dragons-and-dungeons`
- [x] Write `MASTER_PROMPT.md` and `IMPLEMENTATION_PLAN.md`
- [x] Run Blender 4.3.2 procedural 3D rendering pipeline (`blender/render_emberkeep_assets.py`) to produce:
  - `art/blender/key_art_poster.png` — Dramatic 3D dark-fantasy cover art (Dragon perched over molten chasm facing Sir Rowan)
  - `art/blender/dragon_ortho.png` + `art/blender/dragon_normal.png` — Orthographic 3D Dragon Boss anatomical & normal-map reference sheet
  - `art/blender/dungeon_diorama.png` — Vaulted Gothic dungeon arch + glowing lava lighting study
- [x] Install PixelCore engine (`engine/`) and tooling (`scripts/pixelcore/`) into the repo, create shared contracts (`src/state.js`, `src/palette.js`, `index.html`, `main.js`), verify headless WebGL2 boot (`0` errors), and push baseline to `main`.

## Phase 1: Parallel 5-Agent Core Build (Instabox Codex Fleet)
- [x] **Agent 1 (`codex-binary`) — PR #1 (`feat/world-biomes`)**: 3 interconnected biomes, 5 depth planes, custom stone/crypt/magma/hoard bake stages, reflective crypt water, bubbling magma, swinging chains/braziers, interactive lever/portcullis/chests/altar, biome env crossfading.
- [x] **Agent 2 (`codex-rahultech`) — PR #2 (`feat/hero-combat`)**: Sir Rowan armored knight rig with glowing visor & wave cape, responsive platforming + double-jump + coyote time, 3-hit sword combo + slash VFX, Ember Dash with afterimages, Aegis Guard/Parry, Arcane Frostbolt with dynamic light, Crimson Flask, `?demo=1` autopilot.
- [x] **Agent 3 (`codex-wegoona`) — PR #3 (`feat/enemies-dragon`)**: Skeleton Knight, Goblin Torchbearer with live torch light, Obsidian Gargoyle, Magma Sentinel, projectiles, and **Ignis Rex** 3-phase articulated Dragon Boss with firebreath lighting, swoops, stalactites, tail slam, death explosion.
- [x] **Agent 4 (`codex-main`) — PR #4 (`feat/ui-progression`)**: Animated Title screen over live dungeon, Class Blessing select, diegetic pixel HUD, Boss HP bar, floating damage numbers, Zone banners, Relic Altar upgrade picker, Pause/Controls, Victory/Defeat screens, `createStore` persistence, touch controls.
- [x] **Agent 5 (`codex-rahulraja`) — PR #5 (`feat/audio-qa`)**: Multi-biome reactive `createSequencer` soundtrack + rich procedural SFX + `createFeel` wiring, `tests/sim.test.mjs`, `tests/qa.mjs`, and `.github/workflows/ci.yml`.
- [x] Review and merge all 5 PRs into `main` with zero conflicts.

## Phase 2: Continuous Self-Improvement Loop — Round 1 (Visual & Gameplay QA)
- [x] Run full automated headless Chromium capture across all screens & PixelCore debug views (`final`, `albedo`, `normal`, `light`, `depth`) on Instabox.
- [x] Run `rigid.mjs`, `shot.mjs --strict`, and `tests/sim.test.mjs` verification; document all visual, lighting, contrast, telegraph, UI, and test findings in `QA_ROUND_1.md`.
- [x] Dispatch all 5 Codex agents in fast mode (`-c service_tier="fast"`) for targeted Round-1 polish PRs (#6–#10); review and merge cleanly into `main`.

## Phase 3: Continuous Self-Improvement Loop — Round 2 (Polish, Demo Capture & Release)
- [x] Re-run full integrated QA (`15/15` sim tests PASS, `7/7` strict browser QA PASS, `0` errors, `0.00%` lighting drift, `-0.94 dBFS` clean audio) and visually verify every fix in `QA_ROUND_2.md`.
- [x] Record gameplay highlight video & animated GIF (`media/boss-battle.gif`, `media/boss-battle.mp4`) and showcase screenshots (`media/{title,crypts,foundry,boss}.png`).
- [x] Build standalone single-file playable HTML (`dist/dragons-and-dungeons.html`, 2.82 MB) and write showcase `README.md`.
- [x] Push final commits and publish GitHub Release `v1.0.0` with playable single-file HTML & gameplay video attached.
