import { BOSS_ARENA as arena, EVENTS, addFloatingText } from '../state.js';
import { clamp } from './bestiary.js';
import { overlaps } from './projectiles.js';

export const slamX = (b) => b.x - b.facing * 51;
export const slamWarning = 0.55;
const ground = arena.floorY - 21;
const bound = (x) => clamp(x, arena.minX + 31, arena.maxX - 31);
// Wing tips, shoulders, throat, then the heart. Times are seconds after the killing hit.
const collapse = [
  [0, -36, -21], [0.14, 18, -30], [0.28, -24, -16], [0.42, 10, -20],
  [0.56, -14, -5], [0.7, 26, -13], [0.85, -8, 2], [1, 12, -6], [1.18, 5, 0],
];
const patterns = {
  1: ['breath', 'swoop'],
  2: ['volley', 'slam', 'breath', 'swoop'],
  3: ['swoop', 'breath', 'breath', 'rain'],
};

export function spawnDragon(hp) {
  return {
    name: 'IGNIS REX',
    x: arena.bossSpawnX,
    y: ground,
    w: 52,
    h: 40,
    hp,
    maxHp: hp,
    poise: 0,
    phase: 1,
    active: false,
    dead: false,
    hitId: -1,
    flash: 0,
    state: 'perch',
    timer: 0,
    wingPhase: 0,
    facing: -1,
    cycle: 0,
    charge: 0,
  };
}

// Neck, hurtbox and projectile sockets share the same skull pose.
export function skull(b) {
  const dive = b.state === 'dive';
  const u = 30 + b.charge * 3 + (dive ? 5 : 0);
  let droop = 0;
  if (b.state === 'dying') droop = 30 * Math.min(1, (b.timer / 1.15) ** 2);
  if (b.state === 'staggered') droop = 30 * Math.min(1, b.timer / 0.25);
  const v = droop - 21 + Math.sin(b.wingPhase * 0.6) * 2 + b.charge * 9 + (dive ? 14 : 0);
  return { u, v, x: b.x + u * b.facing, y: b.y + v };
}

export function hurtboxes(b) {
  const head = skull(b);
  return [
    { x: b.x - 22, y: b.y - 14, w: 44, h: 36 },
    {
      x: Math.min(head.x, b.x + 9 * b.facing) - 9,
      y: head.y - 6,
      w: Math.abs(head.u - 9) + 18,
      h: 12 - Math.min(0, head.v),
    },
  ];
}

export function createFight(b, app, run, fx) {
  function emit(type) {
    app.events.emit(type, { x: b.x, y: b.y, phase: b.phase });
  }
  function enter(state, duration) {
    b.state = state;
    b.duration = duration;
    b.timer = 0;
    b.fromX = b.x;
    b.fromY = b.y;
  }
  function banner(text) {
    run.bossPhaseBanner = text;
    run.bossPhaseBannerTimer = 2;
  }
  function roar() {
    enter('roar', 0.95);
    emit(EVENTS.BOSS_ROAR);
  }
  function rain(x, kind) {
    for (let i = -3; i <= 3; i++) {
      const px = x + i * 58;
      if (px < arena.minX || px > arena.maxX) continue;
      fx.fire(b, kind, px, 19, 0, 45, kind === 'meteor' ? 18 : 15, 295, 0.6);
    }
  }
  function checkHealth(hx) {
    run.bossHp = b.hp;
    if (b.hp <= 0) {
      run.bossStaggered = false;
      run.bossStaggerTimer = b.poise = 0;
      enter('dying', 1.6);
      emit(EVENTS.BOSS_ROAR);
      b.explosions = 0;
      fx.reset();
      return;
    }
    const ratio = b.hp / b.maxHp;
    const phase = ratio <= 0.3 ? 3 : ratio <= 0.65 ? 2 : 1;
    if (phase <= b.phase) return;
    run.bossPhase = b.phase = phase;
    b.cycle = 0;
    banner(phase === 2 ? 'PHASE II · MOLTEN WRATH' : 'PHASE III · CINDER FURY');
    emit(EVENTS.BOSS_PHASE);
    if (run.bossStaggered || b.poise >= 100) b.pendingRoar = true;
    else phaseRoar(hx);
  }
  function phaseRoar(hx) {
    b.pendingRoar = false;
    roar();
    rain(hx, 'spike');
  }
  function approach(hx) {
    const pattern = patterns[b.phase];
    b.move = pattern[b.cycle++ % pattern.length];
    b.facing = hx < b.x ? -1 : 1;
    const distance = b.move === 'slam' ? 66 : 112;
    b.toX = bound(hx - b.facing * distance);
    if (Math.abs(b.toX - hx) < distance * 0.6) {
      b.facing *= -1;
      b.toX = bound(hx - b.facing * distance);
    }
    enter('hover', Math.max(b.phase === 3 ? 0.42 : 0.78, Math.abs(b.toX - b.x) / 240));
  }
  function fire(angle, speed, kind) {
    const head = skull(b);
    fx.fire(
      b,
      kind,
      head.x + b.facing * 11,
      head.y + 5,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      kind === 'meteor' ? 17 : 12,
    );
  }
  function tick(dt, hero, box) {
    const hx = box.x + box.w / 2;
    b.timer += dt;
    if (b.active && b.hp > 0 && b.poise >= 100 && !run.bossStaggered) {
      enter('staggered', 2);
      b.poise = b.charge = 0;
      run.bossStaggered = true;
      run.bossStaggerTimer = b.duration;
      emit(EVENTS.BOSS_STAGGER);
      addFloatingText(run, b.x, b.y - 42, 'STAGGERED!', 0xffdf7a, true);
    }
    b.wingPhase += dt * (run.bossStaggered ? 1 : !b.active ? 1.7 : b.phase === 3 ? 10 : 5.5);
    if (!b.active) {
      if (hx < arena.triggerX) return;
      run.bossActive = b.active = true;
      banner('IGNIS REX AWAKENS');
      emit(EVENTS.BOSS_WAKE);
      roar();
    }
    const t = b.timer + 1e-9 >= b.duration ? 1 : b.timer / b.duration;
    const smooth = t * t * (3 - 2 * t);
    const glide = (y) => {
      b.y = b.fromY + (y - b.fromY) * smooth;
    };
    const fury = b.phase === 3;
    b.charge = Math.max(0, b.charge - 5 * dt);
    switch (b.state) {
      case 'staggered':
        b.y = b.fromY + (ground - b.fromY) * Math.min(1, (b.timer / 0.25) ** 2);
        run.bossStaggerTimer = Math.max(0, b.duration - b.timer);
        if (t === 1) {
          run.bossStaggered = false;
          run.bossStaggerTimer = 0;
          if (b.pendingRoar) phaseRoar(hx);
          else approach(hx);
        }
        break;
      case 'roar':
        hero.ctl.body.moveX(Math.sign(hx - b.x) * 45 * dt);
        b.charge = Math.sin(Math.PI * t);
        b.x = b.fromX + (bound(hx + Math.sign(b.fromX - hx) * 154) - b.fromX) * smooth;
        glide(145);
        if (t === 1) approach(hx);
        break;
      case 'hover':
        b.x = b.fromX + (b.toX - b.fromX) * smooth;
        glide(184);
        b.y += 3 * Math.sin(b.wingPhase) * Math.sin(Math.PI * t);
        if (t === 1) {
          b.facing = hx < b.x ? -1 : 1;
          b.aim = hx;
          enter(b.move, b.move === 'slam' ? 0.8 : b.move === 'breath' ? 0.5 : 0.6);
        }
        break;
      case 'breath':
      case 'volley':
      case 'rain':
        b.charge = t;
        if (t === 1) {
          emit(EVENTS.BOSS_FIRE);
          if (b.move === 'breath') {
            b.fired = 0;
            b.scorched = false;
            b.sweepDir = fury && b.cycle % 2 ? -b.facing : b.facing;
            enter('stream', fury ? 0.66 : 0.92);
          } else {
            if (b.move === 'rain') rain(b.aim, 'meteor');
            else {
              const head = skull(b);
              const angle = Math.atan2(box.y + 10 - head.y - 5, b.aim - head.x - b.facing * 11);
              for (let i = -2; i <= 2; i++) fire(angle + i * 0.23, 154, 'meteor');
            }
            enter('recover', fury ? 0.32 : 0.65);
          }
        }
        break;
      case 'stream':
        b.charge = 1;
        while (b.fired < 10 && b.fired / 10 <= t) {
          const head = skull(b);
          const sweep = (b.fired++ / 9 - 0.5) * 156;
          const dx = b.aim + sweep * b.sweepDir - head.x - b.facing * 11;
          fire(Math.atan2(arena.floorY - 11 - head.y - 5, dx), 212, 'breath');
        }
        if (t === 1) enter('recover', fury ? 0.22 : 0.6);
        break;
      case 'swoop':
        glide(149);
        if (t === 1) {
          b.toX = bound(b.aim + b.facing * 40);
          b.struck = false;
          enter('dive', Math.max(fury ? 0.62 : 0.85, Math.abs(b.toX - b.x) / 315));
        }
        break;
      case 'dive':
        b.x = b.fromX + (b.toX - b.fromX) * smooth;
        glide(ground - 2);
        b.y += 10 * Math.sin(Math.PI * t);
        if (!b.struck && overlaps(box, { x: b.x + b.facing * 12 - 16, y: b.y + 2, w: 32, h: 18 })) {
          hero.takeDamage(20, b.x);
          b.struck = true;
        }
        if (t === 1) enter('recover', fury ? 0.68 : 1.15);
        break;
      case 'slam':
        glide(ground);
        if (t === 1) {
          fx.waves(b, slamX(b), arena.floorY, 21);
          emit(EVENTS.BOSS_SLAM);
          enter('recover', 1.2);
        }
        break;
      case 'recover':
        if (t === 1) approach(hx);
        break;
      case 'dying':
        b.charge = Math.max(0, 1 - t * 2);
        b.y = b.fromY + (ground - b.fromY) * Math.min(1, (t / 0.7) ** 2);
        while (b.explosions < collapse.length && b.timer >= collapse[b.explosions][0]) {
          const [, u, v] = collapse[b.explosions++];
          const finale = b.explosions === collapse.length;
          b.flash = finale ? 0.12 : 0.05;
          fx.burst(b.x + u * b.facing, b.y + v, finale ? 60 : 20, true);
        }
        if (t === 1) {
          b.active = run.bossActive = false;
          b.dead = run.bossDefeated = run.victory = true;
          run.gold += 500;
          emit(EVENTS.BOSS_DEFEAT);
        }
    }
  }
  return { tick, checkHealth };
}
