import { createVirtualInput } from '../../engine/pixelcore.js';
import { EVENTS, RELICS } from '../state.js';

export function showcase(ctl, world, app, run, c) {
  const input = createVirtualInput(['left','right','up','down','jump','attack','spell','dash','heal','guard','interact']);
  let hold = 0, lastTarget, aim;
  function reset() {
    input.reset();
    hold = 0;
    lastTarget = aim = null;
  }

  function update(dt) {
    const { x, y, grounded } = ctl.anim;
    const speed = 154 * run.speedMult;
    input.releaseAll();
    let dir = 1;
    hold = Math.max(0, hold - dt);
    if (run.hp < run.maxHp * 0.53) input.hold('heal');

    // Take off early enough to clear solid platform edges on the ascent.
    const ahead = tx => tx > x && tx - x <= speed * 0.71;
    const climb = world.chests.some(ch => !ch.opened && ch.y < y - 28 && ahead(ch.x))
      || (!world.altar.used && ahead(world.altar.x) && y > world.altar.y + 28);
    const pit = world.lavaZones.some(z => z.x - x < speed*0.28 && x < z.x + z.w - 8);
    if (grounded && (climb || pit)) hold = 0.44;
    // Knockback off the second bridge can put the knight below the dais lip.
    const altarGap = world.altar.x - x;
    if (!world.altar.used && !grounded && c.airJump && hold === 0 &&
        altarGap > 60 && altarGap < 118 && y > world.altar.y - 6) hold = 0.32;
    if (!run.gateOpen && x > world.lever.x + 12 && x < world.portcullis.x) dir = -1;

    // Scene boxes are world coordinates and follow live foes, including flyers.
    let nearest, range = Infinity;
    for (const b of app.scene?.boxes?.(app) ?? []) {
      if (b.role === 'hero' || b.name === 'hero') continue;
      const boss = b.name === 'ignis_rex';
      if (boss !== run.bossActive) continue;
      const tx = b.x + b.w/2, ty = b.y + b.h/2;
      const dist = Math.hypot(tx-x, ty-y+14);
      if (dist < range && (boss || tx >= x-12)) {
        nearest = { x: tx, y: ty, name: b.name, boss };
        range = dist;
      }
    }
    aim = nearest;
    if (nearest) {
      const dx = nearest.x-x, dy = nearest.y-y+14;
      const boss = nearest.boss;
      if (boss) {
        dir = Math.abs(dx) > 48 ? Math.sign(dx) : 0;
        if (grounded && dy < -26 && Math.abs(dx) < 165) hold = 0.44;
        if (range < 42 && c.dashCooldown <= 0 && (grounded || c.airDash)) {
          dir = dx < 0 ? 1 : -1;
          input.hold('dash');
        }
        // Lead the wyrm briefly, limiting prediction across phase changes.
        if (lastTarget?.name === nearest.name) {
          const lead = Math.min(0.27, range/350);
          aim = { x: nearest.x + (nearest.x-lastTarget.x)*lead/dt,
                  y: nearest.y + (nearest.y-lastTarget.y)*lead/dt };
        }
      }
      if (range < (boss ? 58 : 36) && c.attackCooldown <= dt) input.hold('attack');
      if (range < (boss ? 185 : 132) && c.spellCooldown <= dt && run.mana >= 18) input.hold('spell');
      if (!boss && range < 23 && !c.invulnTimer) input.hold('guard');
      if (boss && !dir && !c.attackTimer && !c.dashTimer) c.facing = Math.sign(dx) || c.facing;
    }
    lastTarget = nearest;
    if (dir) input.hold(dir > 0 ? 'right' : 'left');
    if (hold > 0) input.hold('jump');
    input.update();
  }

  function interact(x, y) {
    if (world.tryInteract(x, y) === 'altar' && run.altarMenuOpen) {
      // The coordinator pauses simulation while the altar menu is open.
      const relic = RELICS.find(item => item.id === 'sunfire_edge');
      relic.apply(run);
      run.altarMenuOpen = false;
      app.events.emit(EVENTS.RELIC_PICK, { relic: relic.id });
    }
  }

  return { input, reset, update, interact, get aim() { return aim; } };
}
