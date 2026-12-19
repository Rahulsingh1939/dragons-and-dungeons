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
  label(ui, r.bossName, 240, 237, gold, bold);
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

export function createHud(app) {
  let bossDisplayHp, previousHp, holdUntil, last = 0;
  // Older hero builds publish the current chain only on attack.
  let step = 0, expires = 0;
  app.events?.on?.(EVENTS.HERO_ATTACK, ({ combo }) => {
    step = combo;
    expires = app.sceneTick + 40;
  });
  return function drawVitals(ui, r, cam) {
    callouts(ui, r, cam);
    if (r.elapsed < last) step = 0;
    vitals(ui, r, r.comboCount ?? (app.sceneTick < expires ? step : 0));
    track(ui, r, app.scene?.inspect?.()?.x ?? cam.x + 240);
    zone(ui, r);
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
