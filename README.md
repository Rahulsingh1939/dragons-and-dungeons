# Dragons & Dungeons: Emberkeep

<p align="center">
  <img src="art/blender/key_art_poster.png" alt="Dragons & Dungeons: Emberkeep — Blender 3D Key Art" width="100%">
</p>

<p align="center">
  <strong>A 2D deferred-lit pixel-art dark-fantasy action-adventure &amp; dragon-slaying dungeon crawler.</strong><br>
  Powered by <a href="https://github.com/xikhar/pixelcore">PixelCore</a> (zero-dependency WebGL2 deferred 2D lighting + Web Audio) &amp; <a href="https://www.blender.org/">Blender 4.3</a> 3D art direction.
</p>

---

## Live Gameplay Preview

<p align="center">
  <img src="media/boss-battle.gif" alt="Sir Rowan battling Ignis Rex in The Wyrm's Sanctum" width="88%">
</p>

### Showcase Gallery

| Title & Class Blessings | Zone I — The Sunken Crypts |
|---|---|
| ![Title Screen](media/title.png) | ![The Sunken Crypts](media/crypts.png) |

| Zone II — The Magma Foundry | Zone III — The Wyrm's Sanctum (Ignis Rex) |
|---|---|
| ![The Magma Foundry](media/foundry.png) | ![The Wyrm's Sanctum Boss](media/boss.png) |

---

## Key Features

- **Real-Time WebGL2 Deferred 2D Lighting (PixelCore):** Normal-mapped stone masonry, 5 depth-parallax planes (`0.00%` lighting drift), dynamic flickering iron torches & hanging forge braziers, cast shadows, baked ambient occlusion, moonlit water reflections, volumetric bloom, and palette snapping (`<= 256` colors).
- **Three Seamless Interconnected Biomes (2400×270 world):**
  1. **I. The Sunken Crypts** — Moonlit Gothic cathedral vaults, reflective subterranean pool, hanging chains, treasure alcove, and the sealed Runic Portcullis.
  2. **II. The Magma Foundry** — Glowing magma waterfalls, bubbling lava chasms, swinging forge braziers, suspended stone bridges, and the **Relic Altar of Sunfire**.
  3. **III. The Wyrm's Sanctum** — Obsidian dragon hoard cavern, crackling magma floor fissures, and the throne of **Ignis Rex, the Ancient Ember Wyrm**.
- **Three Playable Class Blessings:**
  - **Vanguard** — High HP, wide cleave arc, forgiving iron parry, 4 Crimson Flasks.
  - **Pyromancer** — High Mana, blazing Sunfire Wave spell, swift Ember Dash.
  - **Shadowblade** — Fast attack cadence, agile movement, critical strikes.
- **Tight Action Combat & Platforming Physics:** Variable jump height with apex hang-time, double-jump, wall-slide & wall-jump, one-way ledge drop-through, 3-hit greatsword combo (Horizontal Slash → Rising Cleave → Fiery Ember Slam), aerial **Pogo Bounce**, down-air **Ember Plunge** shockwave, dash-jump momentum carry, Ember Dash with i-frames & afterimages, Aegis Guard & timed **Projectile-Reflecting Parry**, Arcane Frostbolt / Sunfire Wave spells casting real moving dynamic lights, Crimson Flasks, Relic Altar upgrades, rideable moving forge lifts, breakable crates & urns, Checkpoint Braziers, and responsive touch controls (`?touch=1`).
- **Articulated Dark-Fantasy Bestiary & 3-Phase Dragon Boss:** Crypt Skeleton Knights (with shield guard & shatterable **Guard-Break** stuns), Goblin Torchbearers (carrying real dynamic lights), swooping Obsidian Gargoyles, shockwave-slamming Magma Sentinels (all with real gravity/juggle physics & bouncing magnetic Gold/Orb loot drops), and **Ignis Rex** — a 3-phase articulated dragon boss with poise **Stagger** windows, dramatic phase banners, sweeping dragonfire breath leaving burning floor embers, talon swoops, cavern stalactite rain, tail shockwaves, and a dramatic multi-stage defeat climax.
- **Tactile Diegetic UI & Reactive Soundtrack:** Live 4-slot Ability Cooldown Action Dock (`[J][K][L][U]`), crimson damage/low-HP vignettes & golden parry flashes, clickable menus, multi-biome Web Audio `createSequencer` themes with pause low-pass filtering (Crypts Gothic organ & bells → Foundry industrial forge pulse → high-tempo Ignis Rex battle anthem escalating in Phase 2/3), and `createFeel` hitstop/trauma/particles.
- **Blender 3D-to-2D Art Pipeline:** Reproducible procedural Blender script ([blender/render_emberkeep_assets.py](blender/render_emberkeep_assets.py)) generating our Cycles cover poster, orthographic 3D dragon normal-map reference (`art/blender/dragon_ortho.png`, `art/blender/dragon_normal.png`), and Gothic dungeon lighting diorama (`art/blender/dungeon_diorama.png`).

---

## Controls

| Action | Keys / Input |
|---|---|
| Move | `A` / `D` or `←` / `→` |
| Jump / Double-Jump | `Space`, `W`, or `↑` |
| 3-Hit Sword Combo | `J`, `Z`, or `Left Click` |
| Ember Dash (i-frames) | `Shift`, `K`, or `X` |
| Aegis Guard / Timed Parry | `L`, `C`, or `Right Click` |
| Arcane Spell (Frostbolt / Sunfire) | `U`, `Q`, or `F` |
| Crimson Flask (Heal) | `H` |
| Interact (Lever / Chest / Altar) | `E` (or slash to trigger!) |
| Pause / Mute Audio | `Esc` or `P` / `M` |

**Quick URL Shortcuts:**
- `?scene=play` — Jump straight into Zone I Sunken Crypts
- `?scene=play&boss=1` — Jump straight into the Ignis Rex Dragon Boss arena
- `?scene=play&demo=1` — Watch the autonomous showcase pilot battle through Emberkeep
- `?touch=1` — Enable on-screen mobile/tablet touch controls

---

## Play Locally or Build Standalone HTML

Requires **Node.js >= 22** (zero external npm dependencies!):

```bash
# 1. Start the local dev server and open http://localhost:8123
npm run serve

# 2. Run all 22 headless simulation, physics & combat tests
npm test

# 3. Run strict Chromium WebGL2 visual QA, rigid parallax & build checks
npm run qa

# 4. Bundle into a single self-contained playable HTML file (dist/dragons-and-dungeons.html)
npm run build
```

You can also download the standalone `dragons-and-dungeons.html` directly from the [v1.1.0 GitHub Release](https://github.com/Rahulsingh1939/dragons-and-dungeons/releases/tag/v1.1.0) and open it in any WebGL2 browser!

---

## Multi-Agent Architecture & Iterative Build Loop

Built autonomously across **5 parallel Instabox Codex agents** (`gpt-6.3-astra`) coordinated through a **3-round visual, physics & gameplay self-improvement loop** (15 merged PRs total):

| Module | Owner Agent | Scope |
|---|---|---|
| `src/world/` | `codex-binary` | 3 dungeon biomes, 5 depth planes, deferred masonry & arches, water/magma, living kits & props |
| `src/hero/` | `codex-rahultech` | Sir Rowan armored knight rig, wave cape, 3-hit combo, parry, Ember Dash, spells, `?demo=1` pilot |
| `src/enemies/` | `codex-wegoona` | 4 articulated monsters, projectiles, and 3-phase **Ignis Rex** articulated dragon boss |
| `src/ui/` | `codex-main` | Gothic title screen, class cards, diegetic HUD, boss bar, relic altar modal, rankings, touch UI |
| `src/audio/`, `tests/`, `.github/` | `codex-rahulraja` | Reactive soundtrack sequencer, procedural SFX/feel, 15/15 sim tests, 7/7 browser QA, CI |

See [MASTER_PROMPT.md](MASTER_PROMPT.md), [QA_ROUND_1.md](QA_ROUND_1.md), [QA_ROUND_2.md](QA_ROUND_2.md), and [QA_ROUND_3.md](QA_ROUND_3.md) for the full design bible and 3-round iterative audit trail.
