import { scaleIcon, font } from '../../engine/pixelcore.js';
import { RELICS } from '../state.js';
import { gold, ivory, silver, tiny, bold, body, large, shade, card, rule, label, clock, frame, emblem } from './art.js';
import { relicIcons } from './hud.js';

const altarIcons = relicIcons.map(img => scaleIcon(img, 3));
export function altar(ui, index) {
  shade(ui);
  label(ui, 'RELIC ALTAR OF SUNFIRE', 240, 48, gold, large);
  rule(ui, 240, 73, 125);
  label(ui, 'CHOOSE ONE BLESSING FOR THIS RUN', 240, 85, ivory, body);
  RELICS.forEach((rel, i) => {
    const { x, y } = card(ui, i, rel.name, altarIcons[i], i === index, false);
    const lines = rel.desc.split(/, | & /);
    lines.forEach((line, j) => label(ui, line, x, y + 67 - 5 * (lines.length - 1) + j * 10, i === index ? ivory : silver));
  });
  label(ui, 'A / D  SELECT     ENTER  CLAIM     OR TAP A RELIC', 240, 222, gold, body);
}

const controls = [
  ['MOVE', 'A / D  OR  LEFT / RIGHT'], ['DOUBLE JUMP', 'SPACE / W / UP'],
  ['SLASH', 'J / Z'], ['DASH', 'K / X / SHIFT'], ['GUARD / PARRY', 'L / C'],
  ['SPELL', 'U / Q / F'], ['FLASK', 'H / R'], ['INTERACT', 'E'],
  ['PAUSE', 'ESC / P'],
];

function stats(ui, r, x, y) {
  const values = [['CLASS', r.className], ['TIME', clock(r.elapsed)], ['SLAIN', r.slain],
    ['PEAK COMBO', r.peakCombo], ['CHECKPOINTS', r.checkpointsLit],
    ['PARRIES', r.parries], ['GOLD', r.gold], ['DAMAGE TAKEN', Math.ceil(r.damageTaken)]];
  values.forEach(([key, value], i) => {
    label(ui, key, x, y + 12 * i, silver, body, 'left');
    label(ui, String(value), x + 157, y + 12 * i, ivory, body, 'right');
  });
}

function relics(ui, r, y) {
  label(ui, 'RELICS   ' + (r.relics.join('  ·  ') || 'NONE'), 240, y, gold, body);
}

export function pause(ui, r, pointer) {
  shade(ui);
  frame(ui, 42, 30, 396, 210, true);
  label(ui, 'PAUSED', 240, 44, gold, large);
  rule(ui, 240, 67, 175);
  controls.forEach(([name, keys], i) => {
    label(ui, name, 64, 81 + i * 11, silver, tiny, 'left');
    label(ui, keys, 217, 81 + i * 11, ivory, tiny, 'right');
  });
  ui.rect(240, 79, 1, 97, 0x684229);
  stats(ui, r, 260, 81);
  label(ui, r.biomeName, 338, 177, gold);
  relics(ui, r, 188);
  rule(ui, 240, 204, 175);
  buttons(ui, r, pointer);
}

const pauseButtons = [
  ['resume', 118, 110, '[ESC] RESUME'], ['restart', 240, 110, '[R] RESTART'],
  ['mute', 362, 110, '[M] MUTE'],
];
const resultButtons = [
  ['restart', 171, 130, '[ENTER] RETRY'], ['title', 319, 130, '[ESC] TITLE'],
];
const menu = r => r.victory || r.defeat ? resultButtons : pauseButtons;

export function buttonAt(r, p) {
  if (!p || p.y < 210 || p.y >= 231) return;
  return menu(r).find(([, x, w]) => p.x >= x - w / 2 && p.x < x + w / 2)?.[0];
}

function buttons(ui, r, pointer) {
  const hovered = buttonAt(r, pointer);
  for (const [action, x, w, text] of menu(r)) {
    const hot = action === hovered;
    const caption = action === 'mute' && r.muted ? '[M] UNMUTE'
      : action === 'restart' && r.victory ? '[ENTER] NEW RUN' : text;
    frame(ui, x - w / 2, 210, w, 21, hot);
    label(ui, caption, x, 217, hot ? gold : ivory, bold);
  }
}

function rank(r) {
  // A perfect run earns six points, with equal weight for each discipline.
  const points = (r.elapsed < 120 ? 2 : r.elapsed < 240 ? 1 : 0)
    + (r.parries >= 5 ? 2 : r.parries >= 2 ? 1 : 0)
    + (r.damageTaken <= 30 ? 2 : r.damageTaken <= 100 ? 1 : 0);
  return points >= 5 ? 'S' : points >= 4 ? 'A' : points >= 2 ? 'B' : 'C';
}

export function results(ui, r, records, pointer) {
  const win = r.victory;
  shade(ui, !win);
  frame(ui, 65, 31, 350, 208, win);
  label(ui, win ? 'IGNIS REX VANQUISHED!' : 'FALLEN IN EMBERKEEP', 240, 48, win ? gold : 0xff6353, large);
  rule(ui, 240, 73, 145);
  stats(ui, r, 98, 83);
  frame(ui, 286, 87, 94, 83, win);
  if (win) {
    emblem(ui, altarIcons[2], 333, 107);
    label(ui, 'RUN RANK', 333, 128, gold);
    label(ui, rank(r), 333, 142, ivory, large);
  } else {
    label(ui, 'REACHED', 333, 99, silver);
    const lines = font.wrap(r.biomeName, 80, body);
    label(ui, lines.join('\n'), 333, 112, ivory, body);
    const hp = Math.ceil(100 * r.bossHp / r.bossMaxHp);
    label(ui, r.bossActive ? 'WYRM HP ' + hp + '%' : 'ZONE ' + (r.biomeIndex + 1), 333, 148, 0xff8064);
  }
  relics(ui, r, win ? 178 : 186);
  if (win) label(ui, `WINS ${records.wins}   ·   BEST TIME ${clock(records.bestTime)}   ·   BEST GOLD ${records.bestGold}`, 240, 191, silver);
  rule(ui, 240, 203, 145);
  buttons(ui, r, pointer);
}
