# QA Round 1 — Visual, Lighting & Gameplay Audit

**Commit Audited:** `9af5ee7` (Integrated Wave 1 — all 5 Codex agent PRs merged)
**Browser QA (`tests/qa.mjs`):** 5/5 PASS — `0` console errors, `0` exceptions, `0` failed requests, `0` WebGL errors; `rigid.mjs` PASS (`0.00%` lighting drift on `far` and `mid`).
**Headless Sim (`tests/sim.test.mjs`):** 7/11 PASS (4 tests need syncing to upgraded Wave-1 world/combat/enemy/boss-death mechanics).

## Visual & Gameplay Findings to Fix in Self-Improvement Wave 2

1. **World Lighting & Readability (`src/world/`, Agent 1 `codex-binary`)**:
   - In `crypts_light.png`, decorative play-plane columns show diagonal self-shadow hatching stripes because they write `occ > 0` where point lights hit them. Change decorative play-plane stone columns/arches to `occ: 0` (keeping `occ: 255` only on walkable ground/solid slabs!) so torch pools sweep cleanly with zero diagonal artifacts.
   - In `boss_action.png`, the bright gold hoard right behind the hero's fighting lane (`y: 175..224`) has similar warm mid-tones to Sir Rowan's cape & torchlit armor, reducing hero figure-ground separation in Zone III. Lower the luminance/contrast of the lower gold hoard behind the fighting lane (richer dark bronze/shadow base with gleaming gold highlights perched higher up & on the eastern dais) and add subtle obsidian framing behind the hero combat height so Sir Rowan pops dramatically!
   - Enhance the Sunken Crypts water pool (`x: 350..490`) with subtle moonlit shimmer streaks reflecting the Gothic lancet windows above!

2. **Hero Contrast, Game Feel & Combat Juice (`src/hero/`, Agent 2 `codex-rahultech`)**:
   - Boost Sir Rowan's silhouette contrast against warm golden/volcanic backgrounds (Zone II & III): crisp dark `OUTLINE_DARK` outline, brighter cool steel helm/cuirass highlights (`RAMP_STEEL[4]`), incandescent frost-white sword blade edge (`RAMP_FROST[4]`), and a subtle soft dynamic steel/frost blade-glint light during combos & parries!
   - Expose `hero.comboBanner` / active combo state cleanly (and emit crisp combat floating callouts like `EMBER SLAM!` on combo 3 or `CRIT!` on Shadowblade crits) so combat feels even punchier!
   - Verify `?demo=1` pilot reliably handles all 3 biomes & fights Ignis Rex smoothly after world tweaks.

3. **Ignis Rex Telegraphs, Breath & Bestiary Polish (`src/enemies/`, Agent 3 `codex-wegoona`)**:
   - Add unmistakable glowing **telegraph markers** before Ignis Rex's *Tail Slam Shockwave* (pulsing floor fracture line!) and *Cavern Stalactite Rain* (glowing ceiling dust & warning sparks for 0.6s before spikes drop!).
   - Upgrade Ignis Rex's **Dragonfire Breath** with lingering ground fire embers along the Sanctum floor for 1.8s (casting warm flickering glow & punishing standing in fire, while jumpable/dashable!).
   - Add a richer multi-stage **defeat climax** (bursts of embers + tumbling gold coins + brief dramatic collapse before `run.victory = true`, still completing cleanly within ~120 ticks so tests & players feel the payoff!).

4. **Title Framing, HUD Polish & All-State UX (`src/ui/`, Agent 4 `codex-main`)**:
   - On `title.png`, shift the title header up ~4px and tighten class card height by ~8px so Sir Rowan, the Skeleton Knight, and the Goblin Torchbearer stand completely unobstructed below the cards as a living animated dungeon diorama!
   - Add **Click-to-Select Class** on the Title screen via canvas pointer coordinates (`app.input.pointer`), plus a **Mute `[M]` indicator** on the HUD/Pause screen and an **Active Relic Badge Strip** below the flasks once the player claims a Relic at the Altar!
   - Add a sleek **Combo Hit Indicator** (`2x`, `3x EMBER SLAM!`) near the HUD or hero when chaining hits!

5. **Audio Depth, 100% Green Sim Tests & Expanded Visual QA (`src/audio/`, `tests/`, Agent 5 `codex-rahulraja`)**:
   - Sync `tests/sim.test.mjs` to the merged Wave-1/Wave-2 mechanics (updated lava/bridge tiles, skeleton combat/knockback, enemy projectile schema for parry, boss death climax ticking to victory) AND add tests for **all 3 classes**, **Relic Altar perk application**, and **Forge/Sanctum enemy encounters** — target **14/14 PASS**!
   - Upgrade `tests/qa.mjs` to capture **all 3 biomes + Title + Boss + Pause/Altar** AND check that `dist/dragons-and-dungeons.html` builds cleanly!
   - Enrich `src/audio/score.js` with subtle atmospheric Foundry anvil clinks, richer Crypt cathedral bell harmonies, and deeper Phase 3 boss percussion intensity!
