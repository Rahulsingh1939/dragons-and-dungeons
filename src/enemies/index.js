import { EVENTS, addFloatingText } from '../state.js';
import { act, drawEnemy, populate } from './bestiary.js';
import { createOrdnance, overlaps, shotBox, steer } from './projectiles.js';
import { createFight, hurtboxes, spawnDragon } from './dragon.js';
import { drawDragon } from './wyrm.js';

function body(e) {
  return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
}

export function createEnemySystem(world, app, run) {
  const enemies = [],
    projectiles = [];
  const fx = createOrdnance(world, projectiles);
  let boss, fight;

  function reset() {
    fx.reset();
    enemies.length = 0;
    populate(enemies);
    boss = spawnDragon(run.bossMaxHp || 420);
    fight = createFight(boss, app, run, fx);
    Object.assign(run, {
      bossHp: boss.hp,
      bossMaxHp: boss.maxHp,
      bossPhase: 1,
      bossActive: false,
      bossDefeated: false,
    });
  }

  function damage(e, amount, knock) {
    const dragon = e === boss;
    const y = dragon ? e.y : e.y - e.h / 2;
    e.hp = Math.max(0, e.hp - amount);
    e.flash = 0.105;
    if (!dragon) e.vx = knock * (e.kind === 'sentinel' ? 0.4 : 1);
    run.damageDealt += amount;
    addFloatingText(run, e.x, y - e.h / 2, String(amount), 0xffdf7a, dragon);
    app.events.emit(EVENTS.ENEMY_HIT, { x: e.x, y, damage: amount, boss: dragon });
    if (!dragon && !e.hp) {
      run.gold += e.gold;
      run.slain++;
      fx.burst(e.x, y, 20);
      app.events.emit(EVENTS.ENEMY_KILL, { x: e.x, y, kind: e.kind });
    }
  }

  function update(dt, hero) {
    const { x, y } = hero.ctl.anim;
    const box = { x: x - 7, y: y - 22, w: 14, h: 22 };
    const atk = hero.getAttackHitbox();
    const shots = hero.combat.projectiles;
    for (const p of shots) if (p.target) steer(p);

    function receive(e, zones) {
      if (atk && atk.id !== e.hitId && zones.some((z) => overlaps(atk, z))) {
        e.hitId = atk.id;
        damage(e, atk.damage, (atk.facing ?? 1) * (atk.knockback ?? 0));
      }
      for (let j = shots.length - 1; j >= 0 && e.hp > 0; j--) {
        const p = shots[j];
        if (zones.some((z) => overlaps(shotBox(p), z))) {
          damage(e, p.damage, Math.sign(p.vx) * 60);
          shots.splice(j, 1);
        }
      }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.flash = Math.max(0, e.flash - dt);
      receive(e, [body(e)]);
      if (!e.hp) enemies.splice(i, 1);
      else act(e, dt, hero, box, fx);
    }
    if (!boss.dead) {
      boss.flash = Math.max(0, boss.flash - dt);
      if (boss.active && boss.state !== 'dying') {
        if (boss.hp > 0) receive(boss, hurtboxes(boss));
        fight.checkHealth(x);
      }
      fight.tick(dt, hero, box);
    }
    fx.update(dt, hero, box, boss);
  }

  function render(r) {
    for (const e of enemies) drawEnemy(r, e);
    if (!boss.dead) drawDragon(r, boss);
    fx.render(r);
    r.batch.resetStyle();
  }

  function boxes() {
    const out = enemies.map((e) => ({ name: e.id, state: e.state, ...body(e) }));
    if (!boss.dead)
      out.push({
        name: 'ignis_rex',
        state: boss.state,
        x: boss.x - (boss.facing > 0 ? 58 : 50),
        y: boss.y - 54,
        w: 108,
        h: 76,
      });
    return out;
  }

  reset();
  return { enemies, projectiles, getBoss: () => boss, reset, update, render, boxes };
}
