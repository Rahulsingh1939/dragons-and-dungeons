// @ts-check
/**
 * src/hero/index.js — Sir Rowan (Knight Hero), Movement, Combat, Abilities & Demo Autopilot
 * Owner: Agent 2 (codex-rahultech)
 */
import {
  setFrame, makeRng, createMoverWorld, createPlatformer, createAfterimages,
} from '../../engine/pixelcore.js';
import { VIEW_W, VIEW_H, BOSS_ARENA, EVENTS, addFloatingText } from '../state.js';
import { heroControls } from './controls.js';
import { showcase } from './pilot.js';
import { createEffects, drawTrail } from './effects.js';
import { startSwing, swingBox, bladeAngle, drawSwing } from './combat.js';
import { HERO_H, createKnight, poseKnight, drawKnight } from './knight.js';

setFrame(VIEW_W, VIEW_H);

/**
 * Create hero controller, rig, combat state, projectiles, and autopilot.
 * @param {any} world
 * @param {any} app
 * @param {any} run
 */
export function createHeroSystem(world, app, run) {
  const moverWorld = createMoverWorld(world.map);
  const gate = world.portcullis;
  const barrier = moverWorld.addSolid(gate.x, gate.y, gate.w, gate.h);
  let lookAheadX = 0, slideTimer = 0, canCut = false;
  const ctl = createPlatformer(moverWorld, world.spawnX, world.spawnY, {
    feel: {
      COYOTE_TIME: 0.1, INPUT_BUFFER: 0.1, JUMP_SPEED: 335, BODY_H: 20,
      // Apply release and apex tuning below for ground, wall and air jumps alike.
      JUMP_CUT_MULT: 1, HALF_GRAV_THRESHOLD: 0,
      WALL_SLIDE_MAX: 68, WALL_JUMP_X: 165, WALL_JUMP_Y: 315, WALL_REACH: 1,
    },
    onEvent(type, e) {
      if (type === 'walljump') {
        // PixelCore applies gravity after launch. Keep the full kick for this tick.
        ctl.feel.GRAVITY = 0;
        combat.facing = e.dir;
        effects.dust(e.x, e.y);
        app.events.emit(EVENTS.HERO_JUMP, { ...e, wall: true });
      }
      if (type === 'jump') app.events.emit(EVENTS.HERO_JUMP, e);
      if (type === 'land') app.events.emit(EVENTS.HERO_LAND, e);
    },
  });

  const gravity = ctl.feel.GRAVITY;
  const rig = createKnight(world);

  const devices = heroControls(app);
  const effects = createEffects(app.seed ?? 42);
  let rng = makeRng(app.seed ?? 42);
  const combat = {
    airJump: true, airDash: true, attackBuffer: 0, attackDuration: 0,
    critical: false, hitConfirmed: false, aerial: false, reach: 0, damage: 0,
    ring: 0, ringX: 0, ringY: 0, dashCopies: 0, lavaTimer: 0,
    plunging: false, shockwave: 0, impactX: 0, impactY: 0, dashJumpBoost: 0,
    facing: 1,
    bladeAngle: 2.64,
    attackTimer: 0,
    attackCooldown: 0,
    bannerTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    guarding: false,
    parryTimer: 0,
    invulnTimer: 0,
    hurtFlash: 0,
    spellCooldown: 0,
    attackSwingId: 0,
    projectiles: /** @type {Array<{x:number,y:number,vx:number,vy:number,damage:number,life:number,kind:string,friendly:boolean}>} */ ([]),
    afterimages: createAfterimages({ slots: 4, life: 15, maxRects: 512 }),
  };
  const pilot = showcase(ctl, world, app, run, combat);

  function syncTelemetry() {
    run.dashCooldownFrac = Math.min(1, combat.dashCooldown / 0.45);
    run.spellCooldownFrac = Math.min(1, combat.spellCooldown / 0.42);
    run.parryActive = combat.parryTimer > 0;
    run.guarding = combat.guarding;
    run.peakCombo = Math.max(run.peakCombo || 0, run.comboCount || 0);
  }

  function extendCombo() {
    run.comboCount++;
    run.comboTimer = 2.2;
    syncTelemetry();
  }

  function banner(text, color, height) {
    combat.bannerTimer = 1.15;
    run.comboBanner = text;
    addFloatingText(run, ctl.anim.x, ctl.anim.y - height, text, color, true);
  }

  // Enemy damage events include spells and reflected shots. Only confirm a
  // sword special once per swing, even when the cleave hits several targets.
  app.events.on(EVENTS.ENEMY_HIT, ({ damage }) => {
    extendCombo();
    if (!combat.attackTimer || combat.hitConfirmed || damage !== combat.damage) return;
    combat.hitConfirmed = true;
    const a = ctl.anim;
    if (combat.aerial && !a.grounded) {
      canCut = false;
      ctl.vy = a.vy = -255;
      ctl.body.rising = true;
      combat.airDash = true;
      effects.sparks(a.x + combat.facing * 12, a.y + 3);
      app.events.emit(EVENTS.HERO_POGO, { x: a.x, y: a.y });
    }
    if (combat.comboStep === 3) banner('EMBER SLAM!', 0xffd260, 50);
    if (combat.critical) banner('CRIT!', 0xe2f9ff, 65);
  });

  function reset() {
    lookAheadX = slideTimer = 0;
    canCut = combat.plunging = combat.aerial = false;
    combat.shockwave = combat.dashJumpBoost = 0;
    run.staminaWarnTimer = run.hurtVignette = run.parryFlash = 0;
    run.peakCombo = run.comboCount = run.comboTimer = 0;
    combat.bannerTimer = 0;
    run.comboBanner = '';
    ctl.place(world.spawnX, world.spawnY);
    rng = makeRng(app.seed ?? 42);
    combat.airDash = combat.airJump = true;
    combat.comboResetTimer = combat.attackBuffer = combat.attackSwingId = 0;
    combat.ring = combat.lavaTimer = 0;
    devices.keyboard?.reset();
    devices.tap = devices.right = false;
    pilot.reset();
    effects.reset();
    combat.bladeAngle = 2.64;
    rig.reset(ctl.anim.x, ctl.anim.y, 1);
    combat.facing = 1;
    combat.attackTimer = 0;
    combat.attackCooldown = 0;
    combat.comboStep = 0;
    combat.dashTimer = 0;
    combat.dashCooldown = 0;
    combat.guarding = false;
    combat.parryTimer = 0;
    combat.invulnTimer = 0;
    combat.hurtFlash = 0;
    combat.spellCooldown = 0;
    combat.projectiles.length = 0;
    combat.afterimages.clear();
    syncTelemetry();
    poseKnight(rig, combat);
    rig.updateCape(ctl.anim, 0);
  }

  function updateMovement(dt, keys, dir) {
    const { anim: a, body } = ctl;
    const jump = keys.pressed('jump') && !combat.plunging, previousJump = a.jumpTick;
    const drop = jump && keys.down('down') && body.onOneWay;
    const apex = !a.grounded && Math.abs(ctl.vy) < 42;
    ctl.feel.GRAVITY = combat.plunging ? 0 : gravity * (apex ? 0.65 : 1);
    ctl.feel.WALL_SLIDE_MAX = combat.plunging ? 0 : 68;
    if (combat.plunging) {
      keys.consume('jump');
      ctl.vy = 340;
      effects.dash(a.x, a.y - 12);
    }
    // Up/W is also bound to jump, so Down must win even if the axes cancel.
    ctl.update(dt, drop ? { ...keys, axisY: () => 1 } : keys);
    if (a.grounded) combat.airDash = combat.airJump = true;
    // Let the platformer consume ground, coyote and buffered jumps first.
    if (jump && !drop && !a.grounded && a.jumpTick === previousJump && combat.airJump) {
      combat.airJump = false;
      keys.consume('jump');
      ctl.vy = a.vy = -ctl.feel.JUMP_SPEED * 0.94;
      a.jumpTick = a.tick - 1;
      body.rising = true;
      app.events.emit(EVENTS.HERO_JUMP, { x: a.x, y: a.y, air: true });
      effects.dust(a.x, a.y);
    }

    const jumped = a.jumpTick !== previousJump;
    if (jumped) canCut = true;
    if (canCut && !keys.down('jump')) {
      if (ctl.vy < -85) ctl.vy = a.vy = ctl.vy * 0.56;
      canCut = false;
    }
    if (ctl.vy >= 0) canCut = false;
    if (ctl.wallSliding && !a.grounded) {
      slideTimer -= dt;
      if (slideTimer <= 0) {
        slideTimer = 0.13;
        const x = a.x + dir * body.w / 2;
        effects.sparks(x, a.y - 4);
        app.events.emit(EVENTS.HERO_WALL_SLIDE, { x, y: a.y, dir });
      }
    } else slideTimer = 0;
    if (combat.plunging && a.grounded) {
      combat.plunging = false;
      combat.shockwave = 0.16;
      combat.impactX = a.x;
      combat.impactY = a.y;
      combat.attackSwingId++;
      combat.aerial = false;
      combat.damage = Math.round(36 * run.damageMult);
      combat.attackCooldown = 0.32;
      for (let dx = -24; dx <= 24; dx += 8) effects.sparks(a.x + dx, a.y);
      app.events.emit(EVENTS.HERO_PLUNGE, { x: a.x, y: a.y });
    }
    return { jumped, drop };
  }

  /** @param {number} dt @param {any} input @param {{demo?: boolean}} [opts] */
  function update(dt, input, opts = {}) {
    const demo = !!opts.demo;
    barrier.collidable = !run.gateOpen;
    moverWorld.update(dt);
    if (demo) pilot.update(dt);
    const keys = demo ? pilot.input : devices.keyboard ?? input;
    if (!demo) devices.keyboard?.update();
    const pressed = (name) => keys.pressed(name);
    const held = (name) => keys.down(name);
    const a = ctl.anim, body = ctl.body;
    ctl.feel.RUN_MAX = 154 * run.speedMult * (world.isInWater?.(body) ? 0.84 : 1);
    combat.shockwave = Math.max(0, combat.shockwave - dt);
    if (pressed('dash') && run.stamina < 22) run.staminaWarnTimer = 0.45;
    const dir = Math.sign(keys.axisX());
    const dash = !combat.plunging && pressed('dash') && combat.dashCooldown <= dt && run.stamina >= 22
      && (a.grounded || combat.airDash);
    if (dir && !combat.dashTimer && (!combat.attackTimer || dash)) combat.facing = dir;
    if (pressed('attack') || (!demo && input.pointer?.pressed && input.pointer.type !== 'touch')) combat.attackBuffer = 0.12;
    if (combat.plunging) combat.attackBuffer = 0;
    if (combat.attackBuffer && combat.attackCooldown <= dt && !combat.dashTimer && !dash) {
      if (!a.grounded && held('down')) {
        combat.plunging = true;
        combat.attackBuffer = 0;
        canCut = false;
      } else {
        startSwing(combat, ctl, run, app, rng);
        if ((!world.lever.pulled && Math.abs(world.lever.x - a.x) < 28) ||
            world.chests.some(ch => !ch.opened && Math.abs(ch.x - a.x) < 26)) {
          world.tryInteract(a.x, a.y);
        }
      }
    }
    combat.attackBuffer = Math.max(0, combat.attackBuffer - dt);
    const { jumped, drop } = updateMovement(dt, keys, dir);

    // Timers & resource regen
    run.comboTimer = Math.max(0, run.comboTimer - dt);
    if (run.comboTimer < 1e-8) run.comboCount = run.comboTimer = 0;
    combat.bannerTimer = Math.max(0, combat.bannerTimer - dt);
    if (!combat.bannerTimer) run.comboBanner = '';
    combat.attackTimer = Math.max(0, combat.attackTimer - dt);
    combat.attackCooldown = Math.max(0, combat.attackCooldown - dt);
    combat.comboResetTimer = Math.max(0, combat.comboResetTimer - dt);
    combat.dashTimer = Math.max(0, combat.dashTimer - dt);
    combat.dashCooldown = Math.max(0, combat.dashCooldown - dt);
    combat.parryTimer = Math.max(0, combat.parryTimer - dt);
    combat.invulnTimer = Math.max(0, combat.invulnTimer - dt);
    combat.hurtFlash = Math.max(0, combat.hurtFlash - dt);
    combat.spellCooldown = Math.max(0, combat.spellCooldown - dt);
    if (combat.comboResetTimer <= 0) combat.comboStep = 0;

    run.mana = Math.min(run.maxMana, run.mana + 6 * run.manaRegenMult * dt);
    run.displayHp += (run.hp - run.displayHp) * Math.min(1, dt * 6);

    combat.ring = Math.max(0, combat.ring - dt);
    combat.lavaTimer = Math.max(0, combat.lavaTimer - dt);
    combat.afterimages.step();

    // Dash
    if (dash) {
      combat.attackTimer = 0;
      run.stamina -= 22;
      if (!a.grounded) combat.airDash = false;
      combat.dashTimer = 0.16;
      combat.dashCopies = 0;
      combat.dashCooldown = 0.45;
      combat.invulnTimer = Math.max(combat.invulnTimer, 0.22);
      app.events.emit(EVENTS.HERO_DASH, { x: ctl.anim.x, y: ctl.anim.y - 12, facing: combat.facing });
    }
    if (jumped && combat.dashTimer > 0) {
      combat.dashTimer = 0;
      combat.dashJumpBoost = 290 - ctl.feel.RUN_MAX;
      ctl.vx = a.vx = combat.facing * (ctl.feel.RUN_MAX + combat.dashJumpBoost);
    } else {
      // PixelCore bleeds excess velocity through RUN_REDUCE while airborne.
      combat.dashJumpBoost = a.grounded ? 0 : Math.min(combat.dashJumpBoost,
        Math.max(0, Math.abs(ctl.vx) - ctl.feel.RUN_MAX));
    }
    if (combat.dashTimer > 0) {
      if (combat.dashCopies < 4 && combat.dashTimer <= 0.16 - combat.dashCopies*0.04) {
        combat.afterimages.capture(rig.R.fig.G.list, rig.x, rig.y);
        combat.dashCopies++;
      }
      body.moveX(combat.facing * 290 * dt);
      ctl.vy = a.vy = 0;
      effects.dash(a.x, a.y - 12);
    }

    const before = body.x;
    if (run.bossActive && !run.bossDefeated) {
      body.x = Math.max(BOSS_ARENA.minX, Math.min(body.x, BOSS_ARENA.maxX - body.w));
    }
    if (body.x !== before) ctl.vx = a.vx = 0;
    a.x = body.x + body.w/2;
    a.facing = combat.facing > 0 ? 1 : -1;
    // Guard & Parry
    const guard = pressed('guard') || (!demo && devices.tap);
    devices.tap = false;
    const guarding = guard || held('guard') || (!demo && devices.right);
    const canGuard = run.stamina >= 12;
    if (guarding && !canGuard) run.staminaWarnTimer = 0.45;
    combat.guarding = guarding && canGuard;
    if (guard) combat.parryTimer = run.parryWindow;
    if (!combat.guarding) combat.parryTimer = 0;
    run.stamina = Math.min(run.maxStamina, run.stamina + 28 * dt);

    // Spell (Frostbolt / Sunfire)
    if (pressed('spell') && combat.spellCooldown <= 0 && run.mana >= 18) {
      run.mana -= 18;
      combat.spellCooldown = 0.42;
      const aim = demo && pilot.aim;
      const dx = aim ? aim.x - a.x - combat.facing*12 : combat.facing;
      const dy = aim ? aim.y - a.y + 14 : 0;
      const scale = 230 / (Math.hypot(dx, dy) || 1);
      combat.projectiles.push({
        x: ctl.anim.x + combat.facing * 12,
        y: ctl.anim.y - 14,
        vx: dx * scale,
        vy: dy * scale,
        damage: Math.round(24 * run.spellMult),
        life: 1.4,
        kind: run.classId === 'pyromancer' ? 'fire' : 'frost',
        friendly: true,
      });
      app.events.emit(EVENTS.HERO_SPELL, { x: ctl.anim.x, y: ctl.anim.y - 14, facing: combat.facing });
    }

    // Heal Flask
    if (pressed('heal') && run.flasks > 0 && run.hp < run.maxHp) {
      run.flasks -= 1;
      const healAmt = Math.min(run.maxHp-run.hp, Math.round(run.maxHp * 0.42));
      effects.heal(a.x, a.y);
      run.hp = Math.min(run.maxHp, run.hp + healAmt);
      addFloatingText(run, ctl.anim.x, ctl.anim.y - 26, `+${healAmt}`, 0x76ff88, true);
      app.events.emit(EVENTS.HERO_HEAL, { x: ctl.anim.x, y: ctl.anim.y - 12 });
    }

    if (demo) pilot.interact(a.x, a.y);
    else if (pressed('interact') || (pressed('down') && !drop && !combat.plunging)) world.tryInteract(a.x, a.y);

    // Lava hazard check
    if (!combat.lavaTimer && world.isInLava(body)) {
      combat.lavaTimer = 0.45;
      takeDamage(18, ctl.anim.x, { unblockable: true });
      ctl.vy = -330;
    }

    // Update projectiles
    for (let i = combat.projectiles.length - 1; i >= 0; i--) {
      const p = combat.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) combat.projectiles.splice(i, 1);
    }
    effects.update(dt, combat.projectiles);
    if (body.y > world.grid.pxH + 36) {
      combat.plunging = canCut = false;
      combat.dashTimer = combat.dashJumpBoost = 0;
      ctl.place(run.checkpointX ?? world.spawnX, run.checkpointY ?? world.spawnY);
    }
    lookAheadX += (combat.facing * 24 - lookAheadX) * (1 - Math.exp(-8 * dt));
    syncTelemetry();

    const foot = Math.floor(rig.states.phase * 2);
    rig.update(dt, a);
    if (a.grounded && a.state === 'run' && foot !== Math.floor(rig.states.phase * 2)) {
      app.events.emit(EVENTS.HERO_STEP, { x: a.x, y: a.y, foot });
    }
    combat.bladeAngle = bladeAngle(combat);
    poseKnight(rig, combat);
    rig.updateCape(a, dt);
  }

  function getAttackHitbox() {
    return swingBox(combat, ctl.anim);
  }

  /** @param {number} amount @param {number} sourceX @param {{unblockable?: boolean}} [opts] */
  function takeDamage(amount, sourceX, opts = {}) {
    if (run.defeat || run.victory) return false;
    if (combat.invulnTimer > 0 && !opts.unblockable) return false;
    if (!opts.unblockable && combat.parryTimer > 0) {
      combat.ring = 0.32;
      combat.ringX = ctl.anim.x;
      combat.ringY = ctl.anim.y - 14;
      combat.parryTimer = 0;
      combat.invulnTimer = 0.2;
      run.parryFlash = 1;
      run.parries += 1;
      run.mana = Math.min(run.maxMana, run.mana + 20);
      extendCombo();
      banner('AEGIS PARRY!', 0xffe878, 37);
      app.events.emit(EVENTS.HERO_PARRY, { x: ctl.anim.x, y: ctl.anim.y - 14 });
      return 'parry';
    }
    if (!opts.unblockable && combat.guarding && run.stamina >= 12) {
      run.stamina -= 12;
      combat.invulnTimer = 0.22;
      const chip = Math.round(amount * 0.25);
      if (chip) run.hurtVignette = 1;
      run.damageTaken += chip;
      run.hp = Math.max(0, run.hp - chip);
      addFloatingText(run, ctl.anim.x, ctl.anim.y - 24, `BLOCK -${chip}`, 0x9cd2ff);
      app.events.emit(EVENTS.HERO_BLOCK, { x: ctl.anim.x, y: ctl.anim.y - 14 });
      if (!run.hp) die();
      return 'block';
    }
    run.hp = Math.max(0, run.hp - amount);
    run.hurtVignette = 1;
    combat.plunging = false;
    run.damageTaken += amount;
    combat.invulnTimer = 0.65;
    combat.hurtFlash = 0.22;
    const dir = ctl.anim.x >= sourceX ? 1 : -1;
    ctl.vx = dir * 95;
    ctl.vy = -80;
    addFloatingText(run, ctl.anim.x, ctl.anim.y - 26, `-${amount}`, 0xff5a4a, true);
    app.events.emit(EVENTS.HERO_HURT, { x: ctl.anim.x, y: ctl.anim.y - 12, amount });
    if (!run.hp) die();
    return true;
  }

  function die() {
    run.defeat = true;
    app.events.emit(EVENTS.HERO_DEATH, { x: ctl.anim.x, y: ctl.anim.y - 12 });
  }

  function render(r) {
    drawTrail(r, combat.afterimages);
    const blade = drawKnight(r, rig, combat, run);
    drawSwing(r, combat, ctl.anim);
    effects.draw(r, combat, ctl.anim, blade);
  }

  function getBox() {
    return {
      name: 'hero',
      role: 'hero',
      state: rig.states.state,
      x: ctl.anim.x - 8,
      y: ctl.anim.y - HERO_H - 2,
      w: 16,
      h: HERO_H + 2,
    };
  }

  return {
    get lookAheadX() { return lookAheadX; },
    get comboBanner() { return run.comboBanner; },
    ctl,
    rig,
    combat,
    pilot,
    reset,
    update,
    render,
    getAttackHitbox,
    takeDamage,
    getBox,
  };
}
