# QA Round 3 — Deep Gameplay, Physics, Combat & UI Overhaul Plan

Building on `v1.0.0` (15/15 sim tests PASS, 7/7 strict browser QA PASS), Loop 3 elevates tactile platforming physics, interactive dungeon mechanics, enemy/boss combat depth, and responsive player-facing UI across all 5 modules:

1. **World Physics & Interactive Dungeon Mechanics (`src/world/`, `codex-binary`)**:
   - Kinematic moving forge stone lifts (`stepRider`) over Magma Foundry lava chasm & Sanctum side perch, smoothly carrying Sir Rowan.
   - Breakable Crypt Crates & Gilded Urns (`hitBreakables`) that splinter on sword strikes and spawn collectible bouncing gold coins & healing/mana orbs.
   - Two **Brazier Checkpoints** (Foundry Entrance `x=885`, Sanctum Threshold `x=1710`) that ignite with dramatic flame flare, restore +25 HP & +1 Flask, increment `run.checkpointsLit`, and save checkpoint respawn position.
   - Water drag & crisp splash physics when wading/landing in the Sunken Crypts pool + smooth one-way ledge drop-through (`Down + Jump`).

2. **Hero Movement, Aerial Physics & Tactile Combat Feel (`src/hero/`, `codex-rahultech`)**:
   - **Variable Jump Height** (early jump release smoothly trims upward velocity) + **Apex Gravity Easing** for buttery arc control.
   - **Wall-Slide & Wall-Jump** against vertical masonry walls/pillars with sliding sparks & `EVENTS.HERO_WALL_SLIDE`.
   - **Aerial Pogo Bounce & Plunging Down-Air Slam**: Landing an aerial strike bounces Sir Rowan upward (`EVENTS.HERO_POGO`, *Hollow Knight*-style!); holding `Down + Attack` mid-air triggers a blazing **Ember Plunge** (`EVENTS.HERO_PLUNGE`) with ground impact shockwave!
   - **Dash-Jump Momentum Carry** + **Smooth Directional Camera Look-Ahead (`hero.lookAheadX`)** + live UI cooldown telemetry (`run.dashCooldownFrac`, `run.spellCooldownFrac`, `run.parryActive`, `run.guarding`, `run.staminaWarnTimer`, `run.hurtVignette`, `run.parryFlash`, `run.peakCombo`).

3. **Enemy Gravity/Juggle Physics, Guard-Break, Physical Loot Drops & Ignis Rex Stagger (`src/enemies/`, `codex-wegoona`)**:
   - True vertical velocity + gravity + ground bounce for grounded enemies (`skeleton`, `goblin`, `sentinel`), enabling upward juggles from Rising Cleave (`comboStep === 2`)!
   - **Skeleton Shield Guard & Guard-Break**: Skeletons briefly raise their shield between combos; Combo 3 *Ember Slam* or Parry Counter shatters their guard (`GUARD BREAK!`, `EVENTS.GUARD_BREAK`, 0.9s stunned!).
   - **Physical Bouncing Loot Drops**: Slain enemies burst into bouncing, magnetic Gold Coins and Health/Mana Orbs (`EVENTS.PICKUP_GOLD`, `EVENTS.PICKUP_ORB`).
   - **Ignis Rex Poise & Stagger System**: Reflecting fireballs or landing sustained combos fills poise break -> Ignis Rex crashes stunned onto the arena floor for 2.0s (`STAGGERED!`, `EVENTS.BOSS_STAGGER`, `run.bossStaggered = true`, head lowered for huge melee punishes!) + dramatic Phase 2 (`MOLTEN WRATH`) / Phase 3 (`CINDER FURY`) banner triggers (`run.bossPhaseBanner`)!

4. **Tactile Combat UI, Action Cooldown Dock, Screen Feedback & Clickable Menus (`src/ui/`, `codex-main`)**:
   - Compact **4-Slot Ability Action Dock** (bottom-left: `[J] SLASH`, `[K] DASH`, `[L] PARRY`, `[U] SPELL`) with live vertical cooldown fill, ready glow, stamina/mana tint, and active press flash.
   - **Screen Feedback Vignettes**: Subtle crimson edge flash on `run.hurtVignette`, pulsing red low-HP warning border (`HP <= 25%`), and crisp golden border flash on `run.parryFlash`!
   - **Dramatic Boss Phase Banner** (`run.bossPhaseBanner` / `run.bossPhaseBannerTimer`) & **Staggered** indicator on the Boss HP bar!
   - **Clickable Pause / Victory / Defeat Buttons** + hover highlights on Title class cards + Peak Combo & Checkpoints Lit on Victory scorecard!

5. **Dynamic Foley, Pause Low-Pass Filter & Loop-3 Physics/Combat Test Suite (`src/audio/`, `tests/`, `codex-rahulraja`)**:
   - Rich SFX & particle mappings for all new Loop-3 events (`HERO_POGO`, `HERO_PLUNGE`, `HERO_WALL_SLIDE`, `GUARD_BREAK`, `BOSS_STAGGER`, `CHECKPOINT_LIT`, `CRATE_BREAK`, `PICKUP_GOLD`, `PICKUP_ORB`), plus `audio.setPaused(on)` Web Audio low-pass filter sweep!
   - Expand `tests/sim.test.mjs` to **21+ checks** covering variable jump, pogo/plunge, breakables, checkpoints, enemy juggle physics, physical coin drops, guard-break, boss stagger, and full demo victory!
   - Expand `tests/qa.mjs` to capture and verify the upgraded Loop-3 gameplay, HUD action dock, and zero-error strict browser & build checks!
