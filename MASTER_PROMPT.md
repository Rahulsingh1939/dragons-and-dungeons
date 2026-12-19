# MASTER PROMPT — Dragons & Dungeons: Emberkeep

## 1. Creative Vision & Identity
**Title:** *Dragons & Dungeons: Emberkeep*
**Genre:** 2D Atmospheric Dark-Fantasy Action-Adventure Platformer & Dragon-Slaying Dungeon Crawler
**Engine:** PixelCore (zero-dependency WebGL2 deferred 2D lighting + procedural pixel art + Web Audio synth engine)
**Art Direction Pipeline:** 3D-to-2D form & lighting reference rendered in **Blender** (Cycles GPU via NZAP Colab) -> translated into PixelCore's six families (**Plane, Shape, Form, Material, Light Operator, Motion Operator**) with true normal-mapped surfaces, cast shadows, baked ambient occlusion, dynamic point lights, water/lava reflections, bloom, and palette snapping.

### Core Fantasy
You are **Sir Rowan of the Emberguard**, descending into the cursed subterranean citadel of **Emberkeep** to confront **Ignis Rex, the Ancient Ember Wyrm**. Every corridor is sculpted in living darkness and firelight: cold moonlight pierces ruined crypt vaults, iron torches cast real sweeping shadows across ancient masonry, subterranean pools mirror flickering arches, and molten magma illuminates the dragon's gold-strewn sanctum.

---

## 2. Visual Direction & Technical Craft (PixelCore Laws)
- **Internal Resolution:** `480x270` (`16:9-small`), scaling crisply at integer multiples (4x = `1920x1080`) with `image-rendering: pixelated`.
- **No Raw Sprite Sheets / No Painted-In Lighting:** All world surfaces are procedurally painted with PixelCore (`paintSurface`, `formRelief`, `formPlane`, `formRound`, `patternOf`) in unlit mid-tone albedo so the WebGL2 deferred lighting pass computes real shadows, key light, torch pools, and bloom dynamically.
- **5-Plane Depth Stack:**
  1. `sky` (z = 1.0): Deep obsidian cavern roof / distant volcanic glow & moonlit fissure.
  2. `far` (z ~ 0.80, parallax 0.25): Towering subterranean cathedral vaults, distant stalactites, magma waterfalls, flying dragon silhouette.
  3. `mid` (z ~ 0.56, parallax 0.55): Recessed stone arches, iron cages, hanging banners, glowing forge furnaces, treasure hills.
  4. `play` (z = 0.40, parallax 1.0): Walkable masonry strata, pillars, stone bridges, reflective crypt pool, magma channels, levers, chests, hero, monsters, and the Dragon Boss.
  5. `fore` (z ~ 0.20, parallax 1.25): Subtle framing foreground stalactites & ruined arch silhouettes (kept unobtrusive, <= 12% screen area, never obscuring the hero!).
- **Master Color Palette (`emberkeep`, <= 256 colors, <= 32 material rows):**
  - *Cold Shadow / Crypt Slate*: deep midnight indigo -> slate blue -> moonlit silver-grey
  - *Weathered Ashlar Stone*: dark charcoal -> warm dungeon limestone -> dusty highlight
  - *Crypt Moss & Water*: abyssal teal -> muted emerald -> pale aqua specular
  - *Molten Ember & Torchlight*: charred crimson -> fiery orange -> incandescent gold -> white-hot core
  - *Arcane Frost*: deep sapphire -> ice cyan -> frost white
  - *Hero Steel & Crimson Cape*: dark gunmetal -> polished steel -> bright glint; deep oxblood -> crimson -> scarlet highlight
  - *Dragon Scales (Ignis Rex)*: obsidian charcoal -> burnt crimson-bronze -> molten gold underbelly
  - Every lit material ramp is pre-mixed with warm torchlight & cool moonlight via `mixRamps` so palette snapping produces lush, painterly transitions with zero ugly banding.

---

## 3. World Design — Three Interconnected Biomes (2400 x 270 world)
The entire dungeon flows seamlessly left-to-right across **3 distinct atmospheric biomes** (with smooth dynamic lighting & palette/environment interpolation based on camera X):

1. **Zone I — The Sunken Crypts (`x: 0 .. 840`)**
   - Mood: Cold moonlit shafts cutting through damp cathedral stone, punctuated by warm flickering iron sconces.
   - Features: Ruined entrance arch (opening view frames Sir Rowan, flickering crypt brazier, distant Gothic vaults, first Skeleton sentry), subterranean reflective water basin (`createWaterSurface` + `bakeReflection`), stepping stones, hidden chest alcove, and a **Runic Portcullis Gate** opened by striking/pulling the glowing **Runic Lever** (or leaping the upper crypt rafters).
   - Enemies: Crypt Skeleton Knights, Goblin Torchbearers.

2. **Zone II — The Magma Foundry (`x: 840 .. 1680`)**
   - Mood: Shifting warm volcanic glow rising from molten lava pits below, suspended iron chains, billowing smoke puffs, and glowing forge anvils.
   - Features: Multi-tiered stone bridges over emissive magma pools, swinging iron braziers casting dynamic lights, rising ember particles, destructible crates/chests, and the **Relic Altar of Sunfire** (restores flasks & lets the player choose a permanent combat Relic upgrade!).
   - Enemies: Goblin Torchbearers, Obsidian Gargoyles, Magma Sentinel.

3. **Zone III — The Wyrm's Sanctum (`x: 1680 .. 2400`)**
   - Mood: Monumental obsidian cavern lit by glowing magma floor fissures and a vast golden treasure hoard; dramatic boss arena (`x: 1760 .. 2360`) that locks smoothly when the player crosses the Sanctum threshold.
   - Boss: **Ignis Rex, the Ancient Ember Wyrm** — 3-phase articulated dragon boss fight with aerial swoops, sweeping dynamic-lit firebreath, falling cavern stalactites, tail shockwaves, and explosive defeat sequence revealing the Crown of Emberkeep!

---

## 4. Hero Mechanics & Combat Feel (Sir Rowan)
- **Controls (Keyboard + Mouse + Optional Touch):**
  - Move: `A/D` or `Left/Right`
  - Jump / Double-Jump: `W`, `Up`, or `Space` (with coyote time + jump buffer + variable height)
  - 3-Hit Greatsword Combo: `J`, `Z`, or `Left Click` (Slash -> Upward Cleave -> Heavy Ember Slam; aerial downward slash supported)
  - Ember Dash: `K`, `X`, or `Shift` (fast horizontal burst, i-frames, glowing crimson/ember afterimages)
  - Aegis Guard / Parry: `L`, `C`, or `Right Click` (blocks damage; timed parry within 180ms reflects projectiles, triggers golden spark burst + hitstop + restores mana!)
  - Arcane Spell (Frostbolt / Sunfire Wave): `U`, `Q`, or `F` (fires a dynamic-light-emitting arcane projectile)
  - Crimson Flask (Heal): `H` or `R`
  - Interact (Lever / Chest / Altar): `E` or `Down` (attacking chests/levers also triggers them!)
  - Pause / Controls: `Esc` or `P`
- **Game Feel (`createFeel`):** Every hit delivers crisp hitstop (2–4 ticks), directional camera kick/trauma, directional sparks/embers, white hit-flash on struck enemies, knockback, and floating pixel damage numbers.

---

## 5. Audio Direction
- **Reactive Multi-Layer Procedural Score (`createSequencer`):**
  - *Title / Crypt*: Haunting D-minor organ, bowed strings, cathedral bells.
  - *Foundry*: Heavy forge percussion, low brass/bass pulse, metallic arpeggios.
  - *Dragon Boss*: Urgent high-tempo dark-fantasy battle anthem escalating in Phase 2/3.
- **Custom Procedural SFX:** Sword swings (pitch-varied across 3-hit combo), steel hit impacts, golden parry clang, ember dash whoosh, frostbolt cast, dragon roar, roaring firebreath, stone footsteps, water splash, chest chime, relic fanfare.

---

## 6. Module Ownership & Clean Interface Contract
To allow 5 parallel Codex agents to build without merge conflicts:
- `src/state.js` — Shared constants, world dimensions, event names, and clean state schema (owned by Coordinator).
- `src/palette.js` — Shared master color ramps & `emberkeep` palette registration (owned by Coordinator; agents may add named helper colors cleanly).
- `src/world/*` — **Agent 1 (`codex-binary`)**: Dungeon layout, `plan.json`, biome bake stages, collision grid, props (levers, chests, altar, lava, water, portcullis), dynamic biome lighting environment blending, living ambient kits.
- `src/hero/*` — **Agent 2 (`codex-rahultech`)**: Sir Rowan knight rig, platformer physics + coyote/double-jump, 3-hit sword combo, Ember Dash, Aegis Parry, Frostbolt spell, Flask healing, combat hitboxes, smart `?demo=1` autopilot.
- `src/enemies/*` — **Agent 3 (`codex-wegoona`)**: Skeleton Knight, Goblin Torchbearer, Obsidian Gargoyle, Magma Sentinel, Enemy/Boss projectiles, AND **Ignis Rex (3-Phase Ancient Dragon Boss)** with full articulated procedural rig & dynamic firebreath lighting.
- `src/ui/*` — **Agent 4 (`codex-main`)**: Title screen, Class Blessing selector, Relic Altar upgrade modal, diegetic pixel HUD (HP/MP/Stamina/Flasks/Gold/Zone Banner/Boss Bar/Damage Numbers), Pause/Controls overlay, Victory & Defeat screens, `createStore` save stats, responsive touch controls.
- `src/audio/*` & `tests/*` & `.github/*` — **Agent 5 (`codex-rahulraja`)**: Multi-biome reactive soundtrack sequencer, rich procedural SFX & `createFeel` bridge, headless simulation test suite (`tests/sim.test.mjs`), visual/browser QA runner (`tests/qa.mjs`), GitHub Actions CI.
- `main.js` — Thin scene coordinator tying all 5 modules together (updated by Coordinator on integration + final polish).

---

## 7. Quality & Verification Bar (Continuous Improvement Loop)
Every build iteration MUST pass:
1. **Zero errors**: `shot.mjs --strict` reports 0 console errors, 0 uncaught exceptions, 0 WebGL errors, 0 failed network requests.
2. **Visual & Lighting Audit**: Inspect `final`, `albedo`, `normal`, `light`, `depth`, and `bloom` passes across Title, Crypts, Foundry, and Dragon Boss Arena.
3. **Rigid Parallax**: `rigid.mjs` passes with zero background swimming.
4. **Gameplay Simulation**: Headless `tests/sim.test.mjs` proves walk-through across all 3 biomes, combat kills, parry reflection, lever/chest/altar interaction, and full 3-phase Dragon Boss defeat.
5. **Performance & Packaging**: Smooth 60 FPS target, plus single-file playable HTML bundle (`dist/dragons-and-dungeons.html`) and gameplay demo video/GIF!
