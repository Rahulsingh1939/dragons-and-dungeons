// @ts-check
/**
 * src/hero/index.js — Sir Rowan (Knight Hero), Movement, Combat, Abilities & Demo Autopilot
 * Owner: Agent 2 (codex-rahultech)
 */
import {
  setFrame, Z, createMoverWorld, createPlatformer, createPilot, createHero,
} from '../../engine/pixelcore.js';
import { VIEW_W, VIEW_H, BOSS_ARENA, EVENTS, addFloatingText } from '../state.js';
import {
  RAMP_SKIN, RAMP_STEEL, RAMP_CRIMSON, RAMP_OBSIDIAN, RAMP_EMBER, RAMP_FROST,
  LIGHT_FROST, OUTLINE_DARK,
} from '../palette.js';

setFrame(VIEW_W, VIEW_H);

const HERO_H = 26;

/**
 * Create hero controller, rig, combat state, projectiles, and autopilot.
 * @param {any} world
 * @param {any} app
 * @param {any} run
 */
export function createHeroSystem(world, app, run) {
  const moverWorld = createMoverWorld(world.map);
  const ctl = createPlatformer(moverWorld, world.spawnX, world.spawnY, {
    onEvent: (type, e) => app.events.emit(type === 'jump' ? EVENTS.HERO_JUMP : EVENTS.HERO_LAND, e),
  });

  const rig = createHero({
    H: HERO_H,
    skin: RAMP_SKIN,
    top: RAMP_STEEL,
    legs: RAMP_OBSIDIAN,
    hair: RAMP_CRIMSON,
    brow: RAMP_OBSIDIAN[0],
    outline: OUTLINE_DARK,
    head: 0.30,
    z: Z.HERO,
    name: 'hero',
    face: true,
    cloth: { joint: 'neck', ramp: RAMP_CRIMSON, n: 6 },
    ground: (x, y) => world.map.groundBelow(x, y - 2, VIEW_H),
  });

  const pilot = createPilot(ctl, [
    { to: 752 },
    { to: 1535 },
    { to: 2040 },
  ]);

  const combat = {
    facing: 1,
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
    ctl.body.x = world.spawnX;
    ctl.body.y = world.spawnY;
    ctl.body.vx = 0;
    ctl.body.vy = 0;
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
    if (demo) {
      pilot.update(dt);
      ctl.update(dt, pilot.input);
    } else {
      ctl.update(dt, input);
    }

    // Clamp inside boss arena once active
    if (run.bossActive && !run.bossDefeated) {
      if (ctl.body.x < BOSS_ARENA.minX) ctl.body.x = BOSS_ARENA.minX;
      if (ctl.body.x > BOSS_ARENA.maxX) ctl.body.x = BOSS_ARENA.maxX;
    }

    // Prevent crossing closed portcullis on ground level
    if (!run.gateOpen && ctl.body.x + 8 > world.portcullis.x && ctl.body.x < world.portcullis.x + 16 && ctl.body.y > 148) {
      ctl.body.x = world.portcullis.x - 9;
    }

    if (ctl.anim.vx > 2) combat.facing = 1;
    else if (ctl.anim.vx < -2) combat.facing = -1;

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

    // Actions (keyboard + demo hooks)
    const pressed = (name) => !demo && input && typeof input.pressed === 'function' && input.pressed(name);
    const held = (name) => !demo && input && typeof input.held === 'function' && input.held(name);

    // Attack
    if (pressed('attack') && combat.attackCooldown <= 0) {
      combat.comboStep = (combat.comboStep % 3) + 1;
      combat.attackTimer = combat.comboStep === 3 ? 0.24 : 0.17;
      combat.attackCooldown = combat.comboStep === 3 ? 0.34 : 0.22;
      combat.comboResetTimer = 0.65;
      combat.attackSwingId++;
      app.events.emit(EVENTS.HERO_ATTACK, { x: ctl.anim.x, y: ctl.anim.y - 12, combo: combat.comboStep });
    }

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
      ctl.body.vy = -190;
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

    rig.update(dt, ctl.anim, world.wind.sample);
  }

  function getAttackHitbox() {
    if (combat.attackTimer <= 0) return null;
    const reach = combat.comboStep === 3 ? 34 : 26;
    const dmg = Math.round((combat.comboStep === 3 ? 32 : 18) * run.damageMult);
    return {
      id: combat.attackSwingId,
      x: combat.facing > 0 ? ctl.anim.x + 2 : ctl.anim.x - reach - 2,
      y: ctl.anim.y - 24,
      w: reach,
      h: 22,
      damage: dmg,
      knockback: combat.comboStep === 3 ? 160 : 95,
      facing: combat.facing,
    };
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
    ctl.body.vx = dir * 95;
    ctl.body.vy = -80;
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

    rig.draw(r);

    // Sword slash arc VFX
    const hb = getAttackHitbox();
    if (hb) {
      const col = combat.comboStep === 3 ? RAMP_EMBER[4] : RAMP_STEEL[4];
      r.fx.rect(Math.round(hb.x), Math.round(hb.y + 4), Math.round(hb.w), 4, col, 0.9);
      r.fx.rect(Math.round(hb.x + 2), Math.round(hb.y + 8), Math.round(hb.w - 4), 2, RAMP_EMBER[5], 0.7);
    }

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
