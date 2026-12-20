# QA Round 3 — Gameplay, Physics & UI Overhaul Verification (`v1.1.0`)

**Commit Verified:** `34aab8f` (Integrated Wave 3 — PRs #11–#15 merged cleanly)
**Headless Simulation & Physics Suite (`tests/sim.test.mjs`):** **22/22 PASS**
**Browser QA Suite (`tests/qa.mjs`):** **8/8 PASS** (`0` console errors, `0` exceptions, `0` failed requests, `0` WebGL errors)
**Rigid Parallax (`rigid.mjs`):** **PASS** (`0.00%` lighting drift on `far` and `mid`, worst changed `2.97%`)
**Offline Audio Loudness Check:** **PASS** (Peak `-0.91 dBFS`, RMS `-21.47 dBFS`, zero clipping)
**Standalone HTML Build (`dist/dragons-and-dungeons.html`):** **PASS** (`2.87 MB`, 176 ES modules)

## Loop-3 Upgrades Confirmed Visually & Programmatically
- [x] **World Physics & Interactive Setpieces (`foundry.png`, `boss.png`, `crypts.png`)**: Two chain-suspended rideable stone platforms smoothly carry Sir Rowan over the Foundry lava chasm and Sanctum arena; 8 breakable wooden crates & gilded urns shatter into debris + gold/orbs; 2 Checkpoint Braziers ignite with flame flare & +25 HP / +1 Flask; Crypt water splashes & drag verified.
- [x] **Hero Platforming & Combat Physics**: Variable jump height + apex hang easing, one-way ledge drop-through, wall-slide & wall-jump, aerial Pogo Bounce, down-air Ember Plunge shockwave, dash-jump momentum carry, smooth directional camera look-ahead, and 6/6 full-run victories across all 3 classes.
- [x] **Enemy Gravity/Juggle, Guard-Break, Loot & Boss Stagger**: Grounded enemies bounce/juggle under real gravity; Skeleton Knights guard & suffer `GUARD BREAK!` stuns; slain enemies burst into bouncing magnetic Gold Coins & Health/Mana Orbs (`demo_mid.png`); Ignis Rex poise-staggers onto the Sanctum floor with 1.35× punish window and dramatic Phase II/III banners.
- [x] **Tactile UI & Feedback (`crypts.png`, `foundry.png`, `boss.png`, `title.png`)**: Bottom-left 4-slot live Ability Cooldown Action Dock (`[J][K][L][U]`) shifts cleanly above the Boss HP bar during the Dragon fight; crimson damage vignette & golden parry edge flash verified; clickable Pause/Victory/Defeat buttons & Title hover states verified.
- [x] **Foley & Pause Filter**: All 9 Loop-3 events wired with procedural SFX + particles + `audio.setPaused(on)` Web Audio low-pass muffle.
