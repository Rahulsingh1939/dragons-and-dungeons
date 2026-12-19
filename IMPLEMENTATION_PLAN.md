# IMPLEMENTATION PLAN — Dragons & Dungeons: Emberkeep

## Phase 0: Foundation, Repo & Blender 3D Art Direction
- [x] Create GitHub repository `Rahulsingh1939/dragons-and-dungeons`
- [x] Write `MASTER_PROMPT.md` and `IMPLEMENTATION_PLAN.md`
- [ ] Run Blender 4.x Cycles GPU rendering pipeline on **NZAP Colab** (with reproducible scripts in `blender/`) to produce:
  - `art/blender/key_art_poster.png` — Dramatic 3D dark-fantasy cover art (Ancient Dragon perched over a molten dungeon chasm facing a lone knight)
  - `art/blender/dragon_ortho.png` + `art/blender/dragon_normal.png` — Orthographic 3D Dragon Boss anatomical & normal-map reference sheet
  - `art/blender/dungeon_diorama.png` — Vaulted dungeon arch + glowing lava lighting study for PixelCore palette & light measurement
- [ ] Install PixelCore engine (`engine/`) and tooling (`scripts/pixelcore/`) into the repo, create shared contracts (`src/state.js`, `src/palette.js`, `index.html`, `main.js`), verify headless WebGL2 boot on Instabox, and push baseline to `main`.

## Phase 1: Parallel 5-Agent Core Build (Instabox Codex Fleet)
- [ ] **Agent 1 (`codex-binary`) — `feat/world-biomes`**: Build `src/world/` (3 interconnected biomes, 5 depth planes, custom stone/crypt/magma/hoard bake stages, reflective crypt water, bubbling magma, swinging chains/braziers, interactive lever/portcullis/chests/altar, biome env crossfading).
- [ ] **Agent 2 (`codex-rahultech`) — `feat/hero-combat`**: Build `src/hero/` (Sir Rowan armored knight rig with glowing visor & wave cape, responsive platforming + double-jump + coyote time, 3-hit sword combo + slash VFX, Ember Dash with afterimages, Aegis Guard/Parry, Arcane Frostbolt with dynamic light, Crimson Flask, `?demo=1` autopilot).
- [ ] **Agent 3 (`codex-wegoona`) — `feat/enemies-dragon`**: Build `src/enemies/` (Skeleton Knight, Goblin Torchbearer with live torch light, Obsidian Gargoyle, Magma Sentinel, projectiles, and **Ignis Rex** 3-phase articulated Dragon Boss with firebreath lighting, swoops, stalactites, tail slam, death explosion).
- [ ] **Agent 4 (`codex-main`) — `feat/ui-progression`**: Build `src/ui/` (Animated Title screen over live dungeon, Class Blessing select, diegetic pixel HUD, Boss HP bar, floating damage numbers, Zone banners, Relic Altar upgrade picker, Pause/Controls, Victory/Defeat screens, `createStore` persistence, touch controls).
- [ ] **Agent 5 (`codex-rahulraja`) — `feat/audio-qa`**: Build `src/audio/` (Multi-biome reactive `createSequencer` soundtrack + rich procedural SFX + `createFeel` wiring), `tests/sim.test.mjs`, `tests/qa.mjs`, and `.github/workflows/ci.yml`.
- [ ] Review, verify, merge all 5 PRs into `main`, and wire final `main.js` integration.

## Phase 2: Continuous Self-Improvement Loop — Round 1 (Visual & Gameplay QA)
- [ ] Run full automated headless Chromium capture across all screens & PixelCore debug views (`final`, `albedo`, `normal`, `light`, `depth`, `bloom`) on Instabox.
- [ ] Run `rigid.mjs`, `shot.mjs --strict`, and `tests/sim.test.mjs` full playthrough + boss kill verification.
- [ ] Visually inspect every captured frame; document all visual, lighting, silhouette, UX, combat feel, and pacing issues in `QA_ROUND_1.md`.
- [ ] Dispatch all 5 Codex agents for targeted Round 1 improvisation & polish PRs; review and merge.

## Phase 3: Continuous Self-Improvement Loop — Round 2 (Polish, Demo Capture & Release)
- [ ] Re-run visual & gameplay QA on Instabox; visually verify every fix in `QA_ROUND_2.md`.
- [ ] Record gameplay highlight video & animated GIF (`media/gameplay-demo.gif`, `media/gameplay-demo.mp4`) and crisp showcase screenshots (`media/shot_*.png`).
- [ ] Build standalone single-file playable HTML (`dist/dragons-and-dungeons.html`) and polish `README.md` with Blender 3D key art + live PixelCore screenshots/GIF + controls + architecture.
- [ ] Push final commits, tag and publish GitHub Release `v1.0.0` with playable single-file HTML attached!
