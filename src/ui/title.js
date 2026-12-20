import { font } from '../../engine/pixelcore.js';
import { CLASSES } from '../state.js';
import { ink, gold, bronze, ivory, silver, tiny, body, bold, large, shade, diamond, rule, label, card, classes, clock, titleLayout, cardAt, moveSelection, icon, emblem } from './art.js';

const trophy = icon('.wwggggg./gbwgggbbg/g.wgggb.g/.gbggbbg./...bgb.../....g..../...ggb.../..wgggb..');
const blessings = Object.values(CLASSES);

function sky(ui, t) {
  shade(ui);
  const x = Math.round(420 - (t * 13 % 520)), y = Math.round(24 + 6 * Math.sin(t));
  const flap = Math.sin(t * 4);
  for (let i = 0; i < 19; i++) {
    const lift = Math.round(flap * i * 0.65);
    const h = 2 + Math.floor((18 - i) / 4) + (i % 6 === 0 ? 2 : 0);
    for (const s of [-1, 1]) ui.rect(x + s * i, y - lift - h, 1, h, ink);
  }
  ui.rect(x - 8, y - 3, 14, 4, ink);
  ui.rect(x - 11, y - 5, 6, 3, ink);
  ui.rect(x - 9, y - 4, 1, 1, 0xff6021);
  for (let i = 0; i < 14; i++) ui.rect(x + 4 + i, y + Math.round(2 * Math.sin(i / 3 + t)), 1, 2, ink);
  for (let i = 0; i < 64; i++) {
    const a = Math.round(i * 197 % 480 + 6 * Math.sin(t + i));
    const b = Math.floor(270 - (i * 83 + t * (8 + i % 13)) % 270);
    ui.rect(a, b, 1, i % 5 ? 1 : 2, i % 3 ? 0xff6524 : gold, 0.65 + 0.3 * Math.sin(i + t * 3));
  }
}

function crest(ui) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 36; i++) {
      const x = 240 + s * (4 + i), y = 17 - Math.floor(Math.sqrt(i) * 2);
      const h = Math.ceil((36 - i) / 4);
      ui.rect(x, y, 1, h, 0x7d2018);
      ui.rect(x, y, 1, 1, gold);
      if (i < 25) ui.rect(x, y + 3, 1, 1, 0xe37528);
      if (i < 15) ui.rect(x, y + 6, 1, 1, bronze);
    }
    rule(ui, 240 + 78 * s, 16, 39);
  }
  ui.rect(239, 2, 3, 10, bronze);
  diamond(ui, 240, 3, 2, gold);
  ui.rect(238, 12, 5, 14, bronze);
  ui.rect(239, 12, 2, 15, ivory);
  ui.rect(241, 12, 1, 14, gold);
  ui.rect(231, 10, 19, 2, gold);
  diamond(ui, 240, 11, 4, bronze);
  diamond(ui, 240, 11, 2, 0xff5824);
  diamond(ui, 240, 27, 1, gold);
}

function logo(ui) {
  crest(ui);
  const title = 'DRAGONS & DUNGEONS';
  font.draw(ui, title, 240, 36, { font: large, align: 'center', color: 0x8e3617, outline: ink });
  label(ui, title, 240, 33, 0xffa630, large);
  for (const [h, c] of [[10, gold], [5, ivory]]) {
    ui.clip(0, 33, 480, h);
    font.draw(ui, title, 240, 33, { font: large, align: 'center', color: c });
    ui.unclip();
  }
  for (const s of [-1, 1]) {
    rule(ui, 240 + 92 * s, 62, 37);
    diamond(ui, 240 + 49 * s, 62, 2, 0xff5523);
  }
  [...'EMBERKEEP'].forEach((ch, i) => {
    const x = 200 + i * 10;
    label(ui, ch, x, 60, 0xa01b10, bold);
    label(ui, ch, x, 58, 0xff8234, bold);
  });
}

export function createTitle(initial, store, canvas, sound) {
  let index = Math.max(0, blessings.findIndex(c => c.id === initial));
  const hover = blessings.map(() => 0);
  let held = -1, lastCard = -1, ticksLeft = 0;
  // Two fast mouse presses can land within a single pointer sample.
  let doubleClick = false, active = false;
  canvas?.addEventListener?.('dblclick', () => { doubleClick = active; });
  const getSelectedClass = () => blessings[index].id;

  function updateTitleInput(input, onStart) {
    active = true;
    const p = input.pointer;
    const previous = index;
    index = moveSelection(input, index);
    if (previous !== index || --ticksLeft <= 0) lastCard = -1;
    const hit = cardAt(p, titleLayout);
    hover.forEach((value, i) => {
      const over = p?.inside !== false && p?.type !== 'touch' && hit === i;
      hover[i] = Math.max(0, Math.min(1, value + (over ? 0.18 : -0.12)));
    });
    let descend = doubleClick && hit >= 0;
    doubleClick = false;
    if (descend) index = hit;
    if (p?.pressed) {
      held = hit;
      descend ||= (hit >= 0 && hit === lastCard) ||
        (Math.abs(p.x - 240) < 120 && p.y >= 226 && p.y < 246);
      lastCard = hit;
      ticksLeft = 21;
      if (held >= 0) index = held;
    }
    if (!p?.down) held = -1;
    if (input.pressed('confirm') || (input.pressed('jump') && !input.pressed('up')) ||
        input.pressed('attack') || descend) {
      active = false;
      hover.fill(0);
      held = lastCard = -1;
      onStart(getSelectedClass());
    }
  }

  function drawTitle(ui, t) {
    sky(ui, t);
    logo(ui);
    if (sound) label(ui, sound.muted ? '[M] UNMUTE' : '[M] MUTE', 470, 9, silver, tiny, 'right');
    label(ui, '<  A    CHOOSE YOUR BLESSING    D  >', 240, 78, ivory, body);
    blessings.forEach((cls, i) => {
      const { x, y } = card(ui, i, cls.name, classes[i], i === index, held === i, titleLayout);
      if (hover[i]) {
        ui.rect(x - 54, y + 2, 108, titleLayout.height - 4, gold, 0.12 * hover[i]);
        for (const edge of [y, y + titleLayout.height - 1]) {
          ui.rect(x - 54, edge, 108, 1, gold, hover[i]);
        }
        for (const side of [-56, 55]) ui.rect(x + side, y + 2, 1, titleLayout.height - 4, gold, hover[i]);
      }
      label(ui, cls.desc.split(' · ').slice(1).join(' · '), x, y + 50, silver);
      const stats = [cls.maxHp / 130, cls.maxMana / 130, cls.speedMult / 1.14];
      stats.forEach((v, j) => {
        const top = y + 58 + j * 6;
        label(ui, ['HP', 'MANA', 'SPD'][j], x - 41, top, silver, tiny, 'left');
        ui.rect(x - 19, top + 1, 60, 3, 0x393246);
        ui.rect(x - 19, top + 1, Math.round(v * 60), 3, [0xf45249, 0x49b6ff, 0x64d6a5][j]);
        for (let k = 1; k < 10; k++) ui.rect(x - 19 + k * 6, top + 1, 1, 3, ink);
      });
    });
    const beat = Math.sin(t * 4);
    for (const s of [-1, 1]) diamond(ui, 240 + s * (113 + Math.round(beat * 2)), 235, 2, gold);
    label(ui, 'PRESS ENTER OR SPACE TO DESCEND', 240, 232, ivory, bold, 'center', 0.88 + beat * 0.12);
    const { wins, bestTime, bestGold } = store.data;
    if (wins) {
      const record = 'VICTORIES: ' + wins + '  ·  BEST TIME: ' + clock(bestTime) + '  ·  BEST GOLD: ' + bestGold;
      emblem(ui, trophy, 234 - Math.round(font.measure(record, tiny) / 2), 250);
      label(ui, record, 246, 248, gold);
    }
    ui.rect(0, 256, 480, 14, ink, 0.7);
    label(ui, 'A/D MOVE   SPACE JUMP   J SLASH   K DASH   L PARRY   U SPELL   H HEAL   E USE   ESC PAUSE', 240, 260, silver);
  }
  return { getSelectedClass, updateTitleInput, drawTitle };
}
