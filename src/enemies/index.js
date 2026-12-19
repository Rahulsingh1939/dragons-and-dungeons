// @ts-check
/**
 * src/enemies/index.js — Dungeon Bestiary & Ignis Rex (Ancient Dragon Boss)
 * Owner: Agent 3 (codex-wegoona)
 */
import { Z } from '../../engine/pixelcore.js';
import { BOSS_ARENA, EVENTS, addFloatingText } from '../state.js';
import {
  RAMP_BONE, RAMP_GOBLIN, RAMP_OBSIDIAN, RAMP_DRAGON_SCALE, RAMP_DRAGON_BELLY,
  RAMP_EMBER, LIGHT_TORCH, LIGHT_DRAGON_FIRE,
} from '../palette.js';

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Create enemy & dragon boss manager.
 * @param {any} world
 * @param {any} app
 * @param {any} run
 */
export function createEnemySystem(world, app, run) {
  const enemies = /** @type {any[]} */ ([]);
  const projectiles = /** @type {any[]} */ ([]);
  let boss = /** @type {any} */ (null);

  function spawnAll() {
    enemies.length = 0;
    projectiles.length = 0;
    enemies.push(
      { id: 'skel1', kind: 'skeleton', x: 340, y: 224, w: 14, h: 24, hp: 50, maxHp: 50, vx: 0, dir: -1, state: 'patrol', timer: 0, hitId: -1, flash: 0, gold: 18 },
      { id: 'gob1', kind: 'goblin', x: 600, y: 224, w: 14, h: 18, hp: 38, maxHp: 38, vx: 0, dir: -1, state: 'patrol', timer: 0, hitId: -1, flash: 0, gold: 22 },
      { id: 'garg1', kind: 'gargoyle', x: 1120, y: 148, w: 20, h: 18, hp: 62, maxHp: 62, vx: 0, dir: -1, state: 'hover', timer: 0, hitId: -1, flash: 0, gold: 30 },
      { id: 'sent1', kind: 'sentinel', x: 1440, y: 224, w: 22, h: 30, hp: 95, maxHp: 95, vx: 0, dir: -1, state: 'patrol', timer: 0, hitId: -1, flash: 0, gold: 45 },
    );

    boss = {
      name: 'IGNIS REX',
      x: BOSS_ARENA.bossSpawnX,
      y: BOSS_ARENA.bossSpawnY,
      w: 64,
      h: 44,
      hp: 420,
      maxHp: 420,
      phase: 1,
      active: false,
      dead: false,
      state: 'perch',
      timer: 0,
      wingPhase: 0,
      facing: -1,
      hitId: -1,
      flash: 0,
    };
    run.bossHp = boss.hp;
    run.bossMaxHp = boss.maxHp;
    run.bossPhase = 1;
    run.bossActive = false;
    run.bossDefeated = false;
  }

  function reset() {
    spawnAll();
  }

  function damageEnemy(e, dmg, swingId, knockX) {
    if (swingId >= 0 && e.hitId === swingId) return;
    if (swingId >= 0) e.hitId = swingId;
    e.hp -= dmg;
    e.flash = 0.14;
    e.x += knockX * 0.08;
    run.damageDealt += dmg;
    addFloatingText(run, e.x, e.y - e.h, `${dmg}`, 0xffdf7a);
    app.events.emit(EVENTS.ENEMY_HIT, { x: e.x, y: e.y - e.h * 0.5, damage: dmg });
    if (e.hp <= 0) {
      run.slain += 1;
      run.gold += e.gold || 20;
      app.events.emit(EVENTS.ENEMY_KILL, { x: e.x, y: e.y - e.h * 0.5, kind: e.kind });
    }
  }

  function damageBoss(dmg, swingId) {
    if (!boss || boss.dead || !boss.active) return;
    if (swingId >= 0 && boss.hitId === swingId) return;
    if (swingId >= 0) boss.hitId = swingId;
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.flash = 0.12;
    run.bossHp = boss.hp;
    run.damageDealt += dmg;
    addFloatingText(run, boss.x, boss.y - 26, `${dmg}`, 0xffc852, true);
    app.events.emit(EVENTS.ENEMY_HIT, { x: boss.x, y: boss.y, damage: dmg, boss: true });

    const ratio = boss.hp / boss.maxHp;
    const nextPhase = ratio <= 0.30 ? 3 : ratio <= 0.65 ? 2 : 1;
    if (nextPhase > boss.phase) {
      boss.phase = nextPhase;
      run.bossPhase = nextPhase;
      app.events.emit(EVENTS.BOSS_PHASE, { x: boss.x, y: boss.y, phase: nextPhase });
    }
    if (boss.hp <= 0) {
      boss.dead = true;
      run.bossDefeated = true;
      run.victory = true;
      run.gold += 500;
      app.events.emit(EVENTS.BOSS_DEFEAT, { x: boss.x, y: boss.y });
    }
  }

  function update(dt, hero) {
    const hx = hero.ctl.anim.x;
    const hy = hero.ctl.anim.y;
    const hBox = { x: hx - 7, y: hy - 22, w: 14, h: 22 };
    const atk = hero.getAttackHitbox();

    // Update regular enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.flash = Math.max(0, e.flash - dt);
      e.timer += dt;
      const dist = hx - e.x;
      if (Math.abs(dist) < 170) {
        e.dir = dist >= 0 ? 1 : -1;
        e.x += e.dir * (e.kind === 'goblin' ? 46 : e.kind === 'sentinel' ? 24 : 36) * dt;
      }
      if (e.kind === 'gargoyle') {
        e.y = 148 + Math.sin(e.timer * 3.0) * 16;
      }

      const eBox = { x: e.x - e.w * 0.5, y: e.y - e.h, w: e.w, h: e.h };
      if (atk && overlaps(atk, eBox)) {
        damageEnemy(e, atk.damage, atk.id, atk.facing * atk.knockback);
      }
      for (let j = hero.combat.projectiles.length - 1; j >= 0; j--) {
        const p = hero.combat.projectiles[j];
        if (overlaps({ x: p.x - 4, y: p.y - 4, w: 8, h: 8 }, eBox)) {
          damageEnemy(e, p.damage, -1, Math.sign(p.vx) * 60);
          hero.combat.projectiles.splice(j, 1);
        }
      }
      if (e.hp <= 0) {
        enemies.splice(i, 1);
        continue;
      }
      if (overlaps(hBox, eBox)) {
        hero.takeDamage(e.kind === 'sentinel' ? 18 : 12, e.x);
      }
    }

    // Activate & update Ignis Rex boss
    if (boss && !boss.dead) {
      boss.flash = Math.max(0, boss.flash - dt);
      boss.wingPhase += dt * (boss.phase === 3 ? 8.5 : 5.5);
      if (!boss.active && hx >= BOSS_ARENA.triggerX) {
        boss.active = true;
        run.bossActive = true;
        app.events.emit(EVENTS.BOSS_WAKE, { x: boss.x, y: boss.y });
      }
      if (boss.active) {
        boss.timer += dt;
        boss.facing = hx < boss.x ? -1 : 1;
        const speed = boss.phase === 3 ? 1.7 : boss.phase === 2 ? 1.3 : 1.0;
        boss.x = 2050 + Math.cos(boss.timer * 0.9 * speed) * 190;
        boss.y = 152 + Math.sin(boss.timer * 1.8 * speed) * 44;

        // Periodic firebreath bolt
        const fireEvery = boss.phase === 3 ? 1.15 : boss.phase === 2 ? 1.65 : 2.2;
        if (Math.floor(boss.timer / fireEvery) !== Math.floor((boss.timer - dt) / fireEvery)) {
          const dx = hx - boss.x;
          const dy = (hy - 14) - boss.y;
          const len = Math.hypot(dx, dy) || 1;
          projectiles.push({
            x: boss.x + boss.facing * 26,
            y: boss.y + 4,
            vx: (dx / len) * 145,
            vy: (dy / len) * 145,
            damage: 16,
            life: 2.8,
          });
          app.events.emit(EVENTS.BOSS_FIRE, { x: boss.x, y: boss.y });
        }

        const bBox = { x: boss.x - boss.w * 0.5, y: boss.y - boss.h * 0.5, w: boss.w, h: boss.h };
        if (atk && overlaps(atk, bBox)) damageBoss(atk.damage, atk.id);
        for (let j = hero.combat.projectiles.length - 1; j >= 0; j--) {
          const p = hero.combat.projectiles[j];
          if (overlaps({ x: p.x - 4, y: p.y - 4, w: 8, h: 8 }, bBox)) {
            damageBoss(p.damage, -1);
            hero.combat.projectiles.splice(j, 1);
          }
        }
        if (overlaps(hBox, bBox)) hero.takeDamage(20, boss.x);
      }
    }

    // Update enemy/boss projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (overlaps(hBox, { x: p.x - 4, y: p.y - 4, w: 8, h: 8 })) {
        const res = hero.takeDamage(p.damage, p.x);
        if (res === 'parry') {
          hero.combat.projectiles.push({
            x: p.x, y: p.y, vx: -p.vx * 1.4, vy: -p.vy * 1.4, damage: 36, life: 1.8, kind: 'fire', friendly: true,
          });
        }
        projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0) projectiles.splice(i, 1);
    }
  }

  function render(r) {
    for (const e of enemies) {
      const ramp = e.kind === 'goblin' ? RAMP_GOBLIN : e.kind === 'sentinel' ? RAMP_OBSIDIAN : RAMP_BONE;
      const col = e.flash > 0 ? RAMP_EMBER[5] : ramp[2];
      r.batch.style({ z: Z.ACTOR, occ: 0, emis: e.flash > 0 ? 180 : 0 });
      r.batch.rect(Math.round(e.x - e.w * 0.5), Math.round(e.y - e.h), e.w, e.h, col);
      if (e.kind === 'goblin') {
        r.addLight({ x: e.x + e.dir * 8, y: e.y - 14, color: LIGHT_TORCH, intensity: 0.9, radius: 75, kind: 'point' });
      }
    }

    if (boss && !boss.dead) {
      const col = boss.flash > 0 ? RAMP_EMBER[5] : RAMP_DRAGON_SCALE[2];
      const flap = Math.round(Math.sin(boss.wingPhase) * 14);
      r.batch.style({ z: Z.ACTOR, occ: 0, emis: boss.flash > 0 ? 190 : 0 });
      r.batch.rect(Math.round(boss.x - 24), Math.round(boss.y - 16), 48, 28, col);
      r.batch.rect(Math.round(boss.x - 36), Math.round(boss.y - 26 + flap), 72, 12, RAMP_DRAGON_SCALE[1]);
      r.batch.style({ z: Z.ACTOR, occ: 0, emis: 170 });
      r.batch.rect(Math.round(boss.x + boss.facing * 22), Math.round(boss.y - 8), 10, 6, RAMP_DRAGON_BELLY[4]);
      r.addLight({ x: boss.x, y: boss.y, color: LIGHT_DRAGON_FIRE, intensity: 1.5, radius: 135, kind: 'point' });
    }

    for (const p of projectiles) {
      r.batch.style({ z: Z.ACTOR, occ: 0, emis: 220 });
      r.batch.rect(Math.round(p.x - 4), Math.round(p.y - 4), 8, 8, RAMP_EMBER[4]);
      r.addLight({ x: p.x, y: p.y, color: LIGHT_DRAGON_FIRE, intensity: 1.1, radius: 85, kind: 'point' });
    }
  }

  function boxes() {
    const out = enemies.map((e) => ({ name: e.id, x: e.x - e.w * 0.5, y: e.y - e.h, w: e.w, h: e.h }));
    if (boss && !boss.dead) out.push({ name: 'ignis_rex', x: boss.x - 32, y: boss.y - 22, w: 64, h: 44 });
    return out;
  }

  spawnAll();

  return {
    enemies,
    projectiles,
    getBoss: () => boss,
    reset,
    update,
    render,
    boxes,
  };
}
