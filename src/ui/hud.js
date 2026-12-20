import { font, scaleFont } from '../../engine/pixelcore.js';
import { BIOMES, WORLD_W, RELICS, EVENTS } from '../state.js';
import { ink, gold, ivory, silver, bronze, tiny, body, bold, frame, diamond, rule, icon, emblem, label, clock } from './art.js';

const helm = icon(
  '.....rrrdd.../...rorrrrdd../..rrrd..ddd../..ddgg....d../..lwwglmm..../.lwllglmmm.../.wlllgmmmn.../lllllgmmmmn../mmiiigiiinn../.maaigiann.../.lllmglmmn.../.lilmglimn.../.mimggmimn.../..mmggmmn..../...mmgmn...../....ngn......');
const full = icon('.ggg./.bbb./.l.m./lwwwm/lorrd/wrrrd/lrddd/.mmd.');
const empty = icon('.mmm./.nnn./.l.m./lmmmn/l...n/l...n/m...n/.mmn.');
const coin = icon('..ggg../.gwggb./gwgbggb/gwgbggb/gggbggb/.bgggb./..bbb..');
const speaker = icon('...l...m/..wl.m../lwwl..m./lwwl..m./lwwl..m./..wl.m../...l...m');
const silent = icon('...l...../..wl...../lwwl.r.r./lwwl..r../lwwl.r.r./..wl...../...l.....');
const knight = icon('..gg./.wwl./wwwww/wiiiw/.lml./..w..');
export const relicIcons = [
  icon('....g..../.o..w..o./..ogwgo../..grorg../gwwowowwg/..grorg../..ogwgo../.o..w..o./....g....'),
  icon('.gg...gg./gwrg.grog/gwrrgrrrb/grrrwrrdb/.grwwwdb./.bdrwddb./..bdrdb../...bdb.../....b....'),
  icon('....a..../g..awa..g/wg.asn.gw/gggnsnggg/.gaswsag./.bnsasnb./.ggggggg./.bbbbbbb.'),
];

const sword = icon('.........ww/........wwa/.......wws./......wws../.....wws.../.g..wws..../..ggws...../...gg....../..b..g...../.b........./g..........');
const dash = icon('......o..../..r...go.../..ooo.wgo../....go.ogg./roogggwwwwg/....go.ogg./..ooo.wgo../..r...go.../......o....');
const aegis = icon('....g..../..ggwgg../ggsawasgg/gsnawanag/gsawwwasg/gsnawanag/.gsawasg./.bgsasgb./..bgggb../....b....');
const fire = icon('.....o.../....go.../...ggo.../.o.ogor../.oggwgo.o/rogwwggoo/rgwwwggor/.ogwwgor./..rooor..');
const frost = icon('....a..../.a.aws.a./..aswsa../.aswwwsa./awwawawwa/.aswwwsa./..aswsa../.a.aws.a./....a....');
const keys = ['J', 'K', 'L', 'U'];
const actions = ['attack', 'dash', 'guard', 'spell'];

function dock(ui, r, input) {
  const y = r.bossActive ? 215 : 241;
  const pyro = r.classId === 'pyromancer';
  const images = [sword, dash, aegis, pyro ? fire : frost];
  const pulse = 0.6 + 0.4 * Math.sin(r.elapsed * 16);
  for (let i = 0; i < 4; i++) {
    const x = 9 + i * 26;
    const cooldown = i === 1 ? r.dashCooldownFrac : i === 3 ? r.spellCooldownFrac : 0;
    const dim = (i === 1 && r.stamina < 22) || (i === 3 && r.mana < 18);
    const warn = i === 1 && r.staminaWarnTimer > 0;
    const bound = input?.has?.(actions[i]) !== false;
    const guard = i === 2 && (r.parryActive || r.guarding || (bound && input?.down?.('guard')));
    const combo = i === 0 && r.comboCount > 0;
    const pressed = bound && input?.pressed?.(actions[i]);
    const accent = warn ? 0xff4924 : guard ? 0x80faff : gold;
    const glow = warn || combo ? pulse : guard || pressed ? 1 : 0;
    ui.rect(x - 1, y - 1, 22, 22, ink, 0.9);
    ui.rect(x, y, 20, 20, dim || cooldown ? 0x524455 : bronze);
    if (glow) ui.rect(x, y, 20, 20, accent, glow);
    ui.rect(x + 1, y + 1, 18, 18, 0x161324);
    if (glow) ui.rect(x + 1, y + 1, 18, 18, accent, 0.32 * glow);
    for (const dx of [0, 18]) for (const dy of [0, 18]) {
      ui.rect(x + dx, y + dy, 2, 2, dim || cooldown ? silver : gold);
    }
    emblem(ui, images[i], x + 10, y + 8 + Number(pressed));
    if (dim) ui.rect(x + 1, y + 1, 18, 18, ink, 0.65);
    if (cooldown > 0) {
      const h = Math.ceil(18 * Math.min(1, cooldown));
      ui.rect(x + 1, y + 1, 18, h, ink, 0.78);
      ui.rect(x + 1, y + h, 18, 1, silver, 0.65);
    }
    if (pressed) ui.rect(x + 1, y + 1, 18, 18, ivory, 0.4);
    ui.rect(x + 3, y + 15, 14, 8, ink);
    label(ui, '[' + keys[i] + ']', x + 10, y + 16, warn ? 0xff7536 : dim || cooldown ? silver : gold);
  }
}

function edges(ui, inset, width, color, alpha) {
  for (const y of [inset, 270 - inset - width]) ui.rect(inset, y, 480 - inset * 2, width, color, alpha);
  for (const x of [inset, 480 - inset - width]) ui.rect(x, inset + width, width, 270 - 2 * (inset + width), color, alpha);
}

function vignette(ui, r) {
  if (r.hurtVignette > 0) {
    for (let i = 0; i < 6; i++) edges(ui, i * 3, 3, 0xc30c26, (6 - i) * 0.075 * r.hurtVignette);
  }
  if (r.hp > 0 && r.hp <= r.maxHp * 0.25) {
    const beat = 0.5 + 0.5 * Math.pow((1 + Math.sin(r.elapsed * 7)) / 2, 3);
    for (let i = 0; i < 4; i++) {
      const w = 64 - i * 14, a = beat * (4 - i) / 5;
      for (const x of [0, 480 - w]) for (const y of [i, 269 - i]) ui.rect(x, y, w, 1, 0xef2138, a);
      for (const x of [i, 479 - i]) for (const y of [0, 270 - w]) ui.rect(x, y, 1, w, 0xef2138, a);
    }
    ui.rect(96, 36, 34, 10, 0x690d24, beat);
    label(ui, 'LOW HP', 113, 39, 0xff9081, tiny, 'center', beat);
  }
  if (r.parryFlash > 0) {
    edges(ui, 0, 1, ivory, r.parryFlash);
    edges(ui, 1, 2, gold, 0.85 * r.parryFlash);
    edges(ui, 3, 3, gold, 0.25 * r.parryFlash);
  }
}

function phaseRibbon(ui, text, alpha) {
  const half = Math.ceil(font.measure(text, bold) / 2) + 16;
  for (const side of [-1, 1]) {
    const x = 240 + side * half;
    for (let i = 0; i < 17; i++) {
      const w = 9 + Math.abs(8 - i);
      ui.rect(side < 0 ? x - w : x, 20 + i, w, 1, 0x8e2030, alpha);
    }
  }
  ui.rect(240 - half, 12, half * 2, 22, ink, alpha);
  ui.rect(242 - half, 14, half * 2 - 4, 18, 0x570e20, alpha);
  for (const y of [12, 33]) rule(ui, 240, y, half, alpha);
  for (const side of [-1, 1]) {
    const x = 240 + side * (half - 5);
    diamond(ui, x, 22, 4, gold, alpha);
    diamond(ui, x, 22, 2, 0xed4925, alpha);
  }
  label(ui, text, 240, 19, ivory, bold, 'center', alpha);
}

function meter(ui, x, y, w, h, fraction, ramp, trail = 0) {
  const size = v => Math.round(w * Math.max(0, Math.min(1, v)));
  const fill = size(fraction);
  ui.rect(x - 1, y - 1, w + 2, h + 2, ink);
  ui.rect(x, y, w, h, 0x332332);
  if (trail > fraction) {
    ui.rect(x, y, size(trail), h, ivory);
    ui.rect(x, y + h - 2, size(trail), 2, gold);
  }
  if (!fill) return;
  ui.rect(x, y, fill, h, ramp[0]);
  ui.rect(x, y, fill, h - 1, ramp[1]);
  ui.rect(x, y, fill, 1, ramp[2]);
  ui.rect(x + fill - 1, y, 1, h - 1, ivory);
}

function vitals(ui, r, combo) {
  frame(ui, 8, 8, 122, 26);
  diamond(ui, 21, 21, 11, bronze);
  diamond(ui, 21, 21, 10, ink);
  emblem(ui, helm, 22, 20);
  meter(ui, 35, 11, 91, 8, r.hp / r.maxHp, [0x781429, 0xcf2634, 0xff7861], r.displayHp / r.maxHp);
  label(ui, Math.ceil(r.hp) + ' / ' + r.maxHp, 80, 12);
  meter(ui, 35, 21, 81, 5, r.mana / r.maxMana, [0x214391, 0x267dda, 0x79deff]);
  const glint = Math.floor(r.elapsed * 34 % 130);
  if (glint + 2 < 81 * r.mana / r.maxMana) diamond(ui, 35 + glint, 22, 1, 0xdcffff);
  meter(ui, 35, 28, 72, 3, r.stamina / r.maxStamina, [0x1b7956, 0x49bd77, 0xc3eb88]);
  label(ui, '[H]', 10, 39, silver, tiny, 'left');
  for (let i = 0; i < r.maxFlasks; i++) emblem(ui, i < r.flasks ? full : empty, 26 + 7 * i, 41);
  emblem(ui, coin, 72, 41);
  label(ui, String(r.gold), 79, 39, gold, tiny, 'left');
  r.relics.forEach((name, i) => {
    const idx = RELICS.findIndex(rel => rel.name === name);
    if (idx < 0) return;
    const x = 8 + i * 48;
    ui.rect(x, 48, 46, 13, ink, 0.8);
    emblem(ui, relicIcons[idx], x + 7, 54);
    label(ui, name.split(' ')[0], x + 15, 52, gold, tiny, 'left');
  });
  if (combo >= 2) {
    const y = r.relics.length ? 65 : 49;
    const pulse = 0.8 + 0.2 * Math.sin(r.elapsed * 14);
    const text = combo + (combo === 3 ? 'x EMBER SLAM!' : 'x COMBO');
    ui.rect(8, y, font.measure(text, bold) + 12, 14, ink, 0.75);
    ui.rect(8, y, 2, 14, 0xff6524, pulse);
    label(ui, text, 14, y + 3, combo === 3 ? 0xff9034 : gold, bold, 'left', pulse);
  }
}

function track(ui, r, heroX) {
  frame(ui, 388, 8, 84, 26);
  for (const b of BIOMES) {
    const start = Math.round(72 * b.startX / WORLD_W);
    const end = Math.round(72 * b.endX / WORLD_W);
    ui.rect(394 + start, 15, end - start - 1, 3, [0x628db7, 0xe37528, 0xbb3333][b.index]);
  }
  emblem(ui, knight, 394 + Math.round(71 * Math.min(1, Math.max(0, heroX / WORLD_W))), 15);
  label(ui, clock(r.elapsed), 395, 23, ivory, tiny, 'left');
  emblem(ui, r.muted ? silent : speaker, 432, 41);
  label(ui, r.muted ? 'MUTED' : '[M] MUTE', 471, 39, r.muted ? gold : silver, tiny, 'right');
  label(ui, 'SLAIN ' + r.slain, 465, 23, gold, tiny, 'right');
}

function zone(ui, r) {
  const t = r.biomeBannerTimer;
  if (t <= 0) return;
  const a = Math.min(1, t / 0.8, (3.2 - t) / 0.4);
  const title = BIOMES[r.biomeIndex].roman + ' · ' + r.biomeName;
  const half = Math.ceil(font.measure(title, bold) / 2) + 10;
  ui.rect(240 - half, 12, half * 2, 19, ink, 0.65 * a);
  rule(ui, 240, 12, half, a);
  rule(ui, 240, 30, half, a);
  label(ui, title, 240, 18, ivory, bold, 'center', a);
}

function boss(ui, r, trail) {
  const heat = r.bossPhase >= 3 ? 0.65 + 0.35 * Math.sin(r.elapsed * 7) : 0;
  if (r.bossStaggered) {
    const pulse = 0.75 + 0.25 * Math.sin(r.elapsed * 15);
    ui.rect(155, 231, 170, 15, ink);
    ui.rect(156, 232, 168, 13, gold, pulse);
    font.draw(ui, 'STAGGERED — STRIKE NOW!', 240, 235, { font: bold, align: 'center', color: ink });
  } else label(ui, r.bossName, 240, 237, gold, bold);
  frame(ui, 78, 248, 324, 13, true);
  meter(ui, 81, 251, 318, 7, r.bossHp / r.bossMaxHp, [0x791321, 0xcb311f, 0xff8c32], trail);
  if (heat) {
    for (const side of [-1, 1]) {
      ui.rect(78, side < 0 ? 246 : 261, 324, 2, 0xff4010, heat);
      ui.rect(78, 254 + side * 6, 324, 1, 0xffb52d, heat);
      ui.rect(239 + side * 162, 248, 2, 13, 0xff6524, heat);
    }
  }
  for (const pct of [0.30, 0.65]) {
    const x = 81 + Math.round(318 * pct);
    ui.rect(x, 251, 1, 7, ink);
    diamond(ui, x, 249, 2, gold);
    diamond(ui, x, 259, 2, gold);
  }
  for (const x of [78, 402]) {
    diamond(ui, x, 254, 8, bronze);
    diamond(ui, x, 254, 6, gold);
    diamond(ui, x, 254, 5, ink);
    diamond(ui, x, 254, 3, 0xff5921);
    diamond(ui, x, 253, 1, ivory);
  }
}

const pop = scaleFont(tiny, 2);
function callouts(ui, r, cam) {
  for (const f of r.floatingTexts) {
    const x = Math.round(f.x - cam.x), y = Math.round(f.y - cam.y);
    const life = f.life / f.maxLife;
    const face = f.big ? (life > 0.78 ? pop : bold) : (life > 0.8 ? body : tiny);
    font.draw(ui, f.text, x, y, { font: face, outline: ink, color: f.color, align: 'center', alpha: Math.min(1, life * 4) });
  }
  if (r.promptText) {
    const half = Math.ceil(font.measure(r.promptText, body) / 2) + 10;
    const y = r.bossActive ? 211 : 232;
    frame(ui, 240 - half, y, half * 2, 17, true);
    label(ui, r.promptText, 240, y + 5, ivory, body, 'center', 0.87 + Math.sin(r.elapsed * 5) * 0.13);
  }
}

// Earlier combat systems emit cues without publishing timers. Keep these
// estimates local to the HUD and retire each as soon as its live value arrives.
export function createFeedback(app) {
  let run, relics, peak = 0, phaseAt = -Infinity;
  const timers = new Map();
  const live = new Set();
  function watch(event, field, duration) {
    app.events?.on?.(event, () => {
      if (run && !live.has(field)) timers.set(field, { start: run.elapsed, duration });
    });
  }
  watch(EVENTS.HERO_DASH, 'dashCooldownFrac', 0.45);
  watch(EVENTS.HERO_SPELL, 'spellCooldownFrac', 0.42);
  watch(EVENTS.HERO_HURT, 'hurtVignette', 1 / 2.4);
  watch(EVENTS.HERO_PARRY, 'parryFlash', 1 / 3);
  app.events?.on?.(EVENTS.BOSS_PHASE, () => {
    if (run) phaseAt = run.elapsed;
  });

  function update(r, input) {
    run = r;
    if (relics !== r.relics) {
      relics = r.relics;
      timers.clear();
      live.clear();
      phaseAt = -Infinity;
      peak = 0;
    }
    peak = Math.max(peak, r.comboCount);
    if (!r.paused && r.stamina < 22 && input.has?.('dash') !== false && input.pressed('dash')) {
      timers.set('staminaWarnTimer', { start: r.elapsed, duration: 0.35 });
    }
  }

  function view(r) {
    const hud = { ...r, peakCombo: r.peakCombo || peak };
    for (const [field, { start, duration }] of timers) {
      if (r[field] > 0) live.add(field);
      const left = 1 - (r.elapsed - start) / duration;
      if (left <= 0 || live.has(field)) timers.delete(field);
      else hud[field] = left;
    }
    if (r.bossPhaseBannerTimer > 0) phaseAt = -Infinity;
    if (r.bossActive && r.elapsed - phaseAt < 2) {
      hud.bossPhaseBanner = r.bossPhase === 3 ? 'PHASE III · CINDER FURY' : 'PHASE II · MOLTEN WRATH';
      hud.bossPhaseBannerTimer = 2 - (r.elapsed - phaseAt);
    }
    return hud;
  }
  return { update, view };
}

export function createHud(app) {
  let bossDisplayHp, previousHp, holdUntil, last = 0;
  let phaseEnd = 0, phaseDuration = 0;
  // Older hero builds publish the current chain only on attack.
  let step = 0, expires = 0;
  app.events?.on?.(EVENTS.HERO_ATTACK, ({ combo }) => {
    step = combo;
    expires = app.sceneTick + 40;
  });
  return function drawVitals(ui, r, cam) {
    vignette(ui, r);
    callouts(ui, r, cam);
    dock(ui, r, app.input);
    if (r.elapsed < last) step = 0;
    vitals(ui, r, r.comboCount ?? (app.sceneTick < expires ? step : 0));
    track(ui, r, app.scene?.inspect?.()?.x ?? cam.x + 240);
    const timer = r.bossPhaseBannerTimer;
    if (timer > 0 && r.bossPhaseBanner) {
      if (r.elapsed < last || Math.abs(r.elapsed + timer - phaseEnd) > 0.001) {
        phaseEnd = r.elapsed + timer;
        phaseDuration = timer;
      }
      const alpha = Math.min(1, timer / 0.35, (phaseDuration - timer + 1 / 60) / 0.18);
      phaseRibbon(ui, r.bossPhaseBanner, alpha);
    } else zone(ui, r);
    if (r.bossActive && !r.bossDefeated) {
      const hp = r.bossHp;
      if (bossDisplayHp == null || r.elapsed < last || hp > previousHp) {
        bossDisplayHp = hp;
        holdUntil = r.elapsed;
      } else if (hp < previousHp) {
        holdUntil = r.elapsed + 0.14;
      }
      const dt = Math.max(0, r.elapsed - Math.max(last, holdUntil));
      bossDisplayHp = hp + (bossDisplayHp - hp) * Math.exp(-5 * dt);
      previousHp = hp;
      boss(ui, r, bossDisplayHp / r.bossMaxHp);
    } else bossDisplayHp = null;
    last = r.elapsed;
  };
}
