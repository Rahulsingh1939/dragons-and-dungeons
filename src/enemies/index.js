import { EVENTS, addFloatingText } from '../state.js';
import { act, drawEnemy, populate } from './bestiary.js';
import { createOrdnance, overlaps, shotBox, steer } from './projectiles.js';
import { createFight, hurtboxes, spawnDragon } from './dragon.js';
import { drawDrops, scatter, updateDrops } from './loot.js';
import { drawDragon } from './wyrm.js';

function body(e) {
  return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
}

export function createEnemySystem(world, app, run) {
  const enemies = [],
    drops = [],
    projectiles = [];
  const fx = createOrdnance(world, projectiles);
  let boss, fight;

  function reset() {
    fx.reset();
    enemies.length = drops.length = 0;
    populate(enemies);
    boss = spawnDragon(run.bossMaxHp || 420);
    fight = createFight(boss, app, run, fx);
    Object.assign(run, {
      bossHp: boss.hp,
      bossMaxHp: boss.maxHp,
      bossPhase: 1,
      bossActive: false,
      bossDefeated: false,
      bossStaggered: false,
      bossStaggerTimer: 0,
      bossPhaseBanner: '',
      bossPhaseBannerTimer: 0,
    });
  }

  function breakGuard(e) {
    e.state = 'stunned';
    e.timer = 0;
    const x = e.x + e.dir * 9, y = e.y - 15;
    fx.burst(x, y, 14, true);
    addFloatingText(run, e.x, e.y - 52, 'GUARD BREAK!', 0xffdf7a, true);
    app.events.emit(EVENTS.GUARD_BREAK, { x, y, kind: e.kind });
  }

  function damage(e, amount, knock, { step, plunge, shot, sourceX }) {
    const dragon = e === boss;
    const y = dragon ? e.y : e.y - e.h / 2;
    const heavy = step === 3 || Math.abs(knock) >= 150;
    if (dragon) {
      if (run.bossStaggered) amount = Math.round(amount * 1.35);
      else {
        const gain = shot ? (shot.target === boss ? 50 : 0) : heavy ? 22 : 10;
        e.poise = Math.min(100, e.poise + gain);
      }
    } else {
      const lightweight = e.kind === 'skeleton' || e.kind === 'goblin';
      if (e.state === 'stunned') amount = Math.round(amount * 1.25);
      const blocked = e.state === 'guard' && !heavy && !plunge && !shot && (sourceX - e.x) * e.dir >= 0;
      if (e.state === 'guard' && (heavy || plunge || shot)) breakGuard(e);
      if (blocked) {
        amount = Math.max(1, Math.round(amount * 0.4));
        knock *= 0.2;
        fx.burst(e.x + e.dir * 10, y, 7, true);
        addFloatingText(run, e.x, e.y - 42, 'GUARDED', 0xe2f9ff);
      } else if (lightweight && (step === 2 || Math.abs(knock) >= 110)) {
        e.vy = -155;
      }
      e.vx = knock * (e.kind === 'sentinel' ? 0.4 : 1);
    }
    e.hp = Math.max(0, e.hp - amount);
    e.flash = 0.105;
    run.damageDealt += amount;
    addFloatingText(run, e.x, y - e.h / 2, String(amount), 0xffdf7a, dragon);
    app.events.emit(EVENTS.ENEMY_HIT, { x: e.x, y, damage: amount, boss: dragon });
    if (!e.hp) scatter(drops, e, y, run.slain % 2 ? 'mana' : 'health');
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
    updateDrops(drops, dt, hero.ctl.anim, run, app);
    const atk = hero.getAttackHitbox();
    const shots = hero.combat.projectiles;
    for (const p of shots) if (p.target) steer(p);

    function receive(e, zones) {
      if (atk && atk.id !== e.hitId && zones.some((z) => overlaps(atk, z))) {
        e.hitId = atk.id;
        const step = atk.comboStep ?? hero.combat.comboStep;
        const plunge = atk.plunge || hero.combat.plunging || (hero.combat.aerial && step !== 2);
        damage(e, atk.damage, (atk.facing ?? 1) * (atk.knockback ?? 0), { step, plunge, sourceX: x });
      }
      for (let j = shots.length - 1; j >= 0 && e.hp > 0; j--) {
        const p = shots[j];
        if (zones.some((z) => overlaps(shotBox(p), z))) {
          damage(e, p.damage, Math.sign(p.vx) * 60, { shot: p });
          shots.splice(j, 1);
        }
      }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.flash = Math.max(0, e.flash - dt);
      receive(e, [body(e)]);
      if (!e.hp) enemies.splice(i, 1);
      else act(e, dt, hero, box, fx, breakGuard);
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
    drawDrops(r, drops);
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
  return { enemies, projectiles, drops, getBoss: () => boss, reset, update, render, boxes };
}
