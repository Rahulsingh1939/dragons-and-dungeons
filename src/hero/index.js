// @ts-check
/**
 * src/hero/index.js — Sir Rowan (Knight Hero), Movement, Combat, Abilities & Demo Autopilot
 * Owner: Agent 2 (codex-rahultech)
 */
import {
  setFrame, Z, makeRng, createMoverWorld, createPlatformer, createPilot,
} from '../../engine/pixelcore.js';
import { VIEW_W, VIEW_H, BOSS_ARENA, EVENTS, addFloatingText } from '../state.js';
import {
  RAMP_CRIMSON, RAMP_EMBER, RAMP_FROST,
  LIGHT_FROST,
} from '../palette.js';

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
  const ctl = createPlatformer(moverWorld, world.spawnX, world.spawnY, {
    feel: { COYOTE_TIME: 0.1, INPUT_BUFFER: 0.1, JUMP_SPEED: 335, BODY_H: 20 },
    onEvent(type, e) {
      if (type === 'jump') app.events.emit(EVENTS.HERO_JUMP, e);
      if (type === 'land') app.events.emit(EVENTS.HERO_LAND, e);
    },
  });

  const rig = createKnight(world);

  const pilot = createPilot(ctl, [
    { to: 752 },
    { to: 1535 },
    { to: 2040 },
  ]);

  let rng = makeRng(app.seed ?? 42);
  const combat = {
    airJump: true, airDash: true, attackBuffer: 0, attackDuration: 0,
    critical: false, aerial: false, reach: 0, damage: 0,
    dust: /** @type {Array<{x:number,y:number,life:number,vx:number}>} */ ([]),
    facing: 1,
    bladeAngle: 1.09,
    attackTimer: 0,
    attackCooldown: 0,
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
    afterimages: /** @type {Array<{x:number,y:number,facing:number,life:number}>} */ ([]),
  };

  function reset() {
    ctl.place(world.spawnX, world.spawnY);
    rng = makeRng(app.seed ?? 42);
    combat.airDash = combat.airJump = true;
    combat.comboResetTimer = combat.attackBuffer = combat.attackSwingId = 0;
    combat.dust.length = 0;
    combat.bladeAngle = 1.09;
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
    combat.afterimages.length = 0;
  }

  function update(dt, input, opts = {}) {
    const demo = !!opts.demo;
    moverWorld.update(dt);
    if (demo) pilot.update(dt);
    const keys = demo ? pilot.input : input;
    const pressed = (name) => (!demo || name === 'jump') && keys.pressed(name);
    const held = (name) => !demo && keys.down(name);
    const a = ctl.anim, body = ctl.body;
    ctl.feel.RUN_MAX = 154 * run.speedMult;
    const dir = Math.sign(keys.axisX());
    if (dir && !combat.dashTimer && !combat.attackTimer) combat.facing = dir;
    if (pressed('attack')) combat.attackBuffer = 0.12;
    if (combat.attackBuffer && combat.attackCooldown <= dt && !combat.dashTimer) {
      startSwing(combat, ctl, run, app, rng);
      if ((!world.lever.pulled && Math.abs(world.lever.x-a.x)<28) ||
          world.chests.some(ch => !ch.opened && Math.abs(ch.x-a.x)<26)) {
          world.tryInteract(a.x, a.y);
      }
    }
    combat.attackBuffer = Math.max(0, combat.attackBuffer - dt);
    const jump = pressed('jump'), previousJump = a.jumpTick;
    ctl.update(dt, keys);
    if (a.grounded) combat.airDash = combat.airJump = true;
    // Let the platformer consume ground, coyote and buffered jumps first.
    if (jump && !a.grounded && a.jumpTick === previousJump && combat.airJump) {
      combat.airJump = false;
      keys.consume('jump');
      ctl.vy = a.vy = -ctl.feel.JUMP_SPEED * 0.94;
      a.jumpTick = a.tick - 1;
      body.rising = true;
      app.events.emit(EVENTS.HERO_JUMP, { x: a.x, y: a.y, air: true });
      for (let i = -4; i <= 4; i++) combat.dust.push({ x: a.x, y: a.y, vx: i*15, life: 0.22 });
    }
    for (const p of combat.dust) { p.x += p.vx*dt; p.y += 14*dt; p.life -= dt; }
    while (combat.dust[0]?.life <= 0) combat.dust.shift();

    // Timers & resource regen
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

    run.stamina = Math.min(run.maxStamina, run.stamina + 28 * dt);
    run.mana = Math.min(run.maxMana, run.mana + 6 * run.manaRegenMult * dt);
    run.displayHp += (run.hp - run.displayHp) * Math.min(1, dt * 6);

    // Dash
    if (pressed('dash') && combat.dashCooldown <= 0 && run.stamina >= 22) {
      run.stamina -= 22;
      combat.dashTimer = 0.16;
      combat.dashCooldown = 0.45;
      combat.invulnTimer = Math.max(combat.invulnTimer, 0.22);
      app.events.emit(EVENTS.HERO_DASH, { x: ctl.anim.x, y: ctl.anim.y - 12, facing: combat.facing });
    }
    if (combat.dashTimer > 0) {
      ctl.body.x += combat.facing * 210 * dt;
      combat.afterimages.push({ x: ctl.anim.x, y: ctl.anim.y, facing: combat.facing, life: 0.18 });
    }

    // Guard & Parry
    if (pressed('guard')) {
      combat.parryTimer = run.parryWindow;
    }
    combat.guarding = held('guard');

    // Spell (Frostbolt / Sunfire)
    if (pressed('spell') && combat.spellCooldown <= 0 && run.mana >= 18) {
      run.mana -= 18;
      combat.spellCooldown = 0.42;
      combat.projectiles.push({
        x: ctl.anim.x + combat.facing * 12,
        y: ctl.anim.y - 14,
        vx: combat.facing * 230,
        vy: 0,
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
      const healAmt = Math.round(run.maxHp * 0.42);
      run.hp = Math.min(run.maxHp, run.hp + healAmt);
      addFloatingText(run, ctl.anim.x, ctl.anim.y - 26, `+${healAmt}`, 0x76ff88, true);
      app.events.emit(EVENTS.HERO_HEAL, { x: ctl.anim.x, y: ctl.anim.y - 12 });
    }

    // Interact
    if (pressed('interact') || (demo && Math.abs(ctl.anim.x - world.lever.x) < 24 && !world.lever.pulled)) {
      world.tryInteract(ctl.anim.x, ctl.anim.y);
    }

    // Lava hazard check
    if (world.isInLava(ctl.body)) {
      takeDamage(18, ctl.anim.x, { unblockable: true });
      ctl.vy = -190;
    }

    // Update projectiles & afterimages
    for (let i = combat.projectiles.length - 1; i >= 0; i--) {
      const p = combat.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) combat.projectiles.splice(i, 1);
    }
    for (let i = combat.afterimages.length - 1; i >= 0; i--) {
      combat.afterimages[i].life -= dt;
      if (combat.afterimages[i].life <= 0) combat.afterimages.splice(i, 1);
    }

    // Fall safety
    if (ctl.body.y > world.grid.pxH + 36) {
      ctl.body.x = world.spawnX;
      ctl.body.y = world.spawnY;
    }

    const gate = world.portcullis;
    const before = body.x;
    if (run.bossActive && !run.bossDefeated) {
      body.x = Math.max(BOSS_ARENA.minX, Math.min(body.x, BOSS_ARENA.maxX - body.w));
    } else if (!run.gateOpen && body.x + body.w > gate.x && body.x < gate.x + gate.w && a.y > gate.y) {
      body.x = a.x <= gate.x + gate.w/2 ? gate.x - body.w : gate.x + gate.w;
    }
    if (body.x !== before) ctl.vx = a.vx = 0;
    a.x = body.x + body.w/2;
    a.facing = combat.facing > 0 ? 1 : -1;
    const foot = Math.floor(rig.states.phase * 2);
    rig.update(dt, a, world.wind.sample);
    if (a.grounded && a.state === 'run' && foot !== Math.floor(rig.states.phase * 2)) {
      app.events.emit(EVENTS.HERO_STEP, { x: a.x, y: a.y, foot });
    }
    combat.bladeAngle = bladeAngle(combat);
    poseKnight(rig, combat);
  }

  function getAttackHitbox() {
    return swingBox(combat, ctl.anim);
  }

  function takeDamage(amount, sourceX, opts = {}) {
    if (run.defeat || run.victory) return false;
    if (combat.invulnTimer > 0 && !opts.unblockable) return false;
    if (!opts.unblockable && combat.parryTimer > 0) {
      run.parries += 1;
      run.mana = Math.min(run.maxMana, run.mana + 18);
      addFloatingText(run, ctl.anim.x, ctl.anim.y - 28, 'PARRY!', 0xffe878, true);
      app.events.emit(EVENTS.HERO_PARRY, { x: ctl.anim.x, y: ctl.anim.y - 14 });
      return 'parry';
    }
    if (!opts.unblockable && combat.guarding && run.stamina >= 12) {
      run.stamina -= 12;
      const chip = Math.max(2, Math.round(amount * 0.25));
      run.hp = Math.max(0, run.hp - chip);
      addFloatingText(run, ctl.anim.x, ctl.anim.y - 24, `BLOCK -${chip}`, 0x9cd2ff);
      app.events.emit(EVENTS.HERO_BLOCK, { x: ctl.anim.x, y: ctl.anim.y - 14 });
      return 'block';
    }
    run.hp = Math.max(0, run.hp - amount);
    run.damageTaken += amount;
    combat.invulnTimer = 0.65;
    combat.hurtFlash = 0.22;
    const dir = ctl.anim.x >= sourceX ? 1 : -1;
    ctl.vx = dir * 95;
    ctl.vy = -80;
    addFloatingText(run, ctl.anim.x, ctl.anim.y - 26, `-${amount}`, 0xff5a4a, true);
    app.events.emit(EVENTS.HERO_HURT, { x: ctl.anim.x, y: ctl.anim.y - 12, amount });
    if (run.hp <= 0) {
      run.defeat = true;
      app.events.emit(EVENTS.HERO_DEATH, { x: ctl.anim.x, y: ctl.anim.y - 12 });
    }
    return true;
  }

  function render(r) {
    // Dash afterimages
    for (const a of combat.afterimages) {
      r.fx.rect(Math.round(a.x - 5), Math.round(a.y - 22), 10, 20, RAMP_CRIMSON[3], a.life * 3.0);
    }

    drawKnight(r, rig, combat, run);

    drawSwing(r, combat, ctl.anim);
    for (const p of combat.dust) r.fx.rect(Math.round(p.x), Math.round(p.y), 2, 2, 0xa8b6ca, p.life*4);

    // Guard shield shimmer
    if (combat.guarding) {
      const sx = Math.round(ctl.anim.x + combat.facing * 9);
      r.fx.rect(sx - 1, Math.round(ctl.anim.y - 20), 3, 16, RAMP_FROST[3], 0.75);
    }

    // Hero projectiles with dynamic light
    for (const p of combat.projectiles) {
      const col = p.kind === 'fire' ? RAMP_EMBER[4] : RAMP_FROST[3];
      r.batch.style({ z: Z.HERO, occ: 0, emis: 210 });
      r.batch.rect(Math.round(p.x - 4), Math.round(p.y - 2), 8, 4, col);
      r.addLight({ x: p.x, y: p.y, color: LIGHT_FROST, intensity: 0.95, radius: 74, kind: 'point' });
    }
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
