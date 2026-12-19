import { font, FONT_TINY, FONT_UI, FONT_BOLD, scaleFont, drawIcon, makeIcon, scaleIcon } from '../../engine/pixelcore.js';

export const ink = 0x09080e, gold = 0xffce68, ivory = 0xffefc6, silver = 0xc3cade, bronze = 0xa26530;
export const tiny = FONT_TINY, body = FONT_UI, bold = FONT_BOLD, large = scaleFont(bold, 2);

export function label(ui, str, x, y, color = ivory, face = tiny, align = 'center', alpha = 1) {
  font.draw(ui, str, x, y, { font: face, color, shadow: ink, align, alpha });
}

export function diamond(ui, x, y, r, color, alpha = 1) {
  for (let i = -r; i <= r; i++) {
    const d = r - Math.abs(i);
    ui.rect(x - d, y + i, 2 * d + 1, 1, color, alpha);
  }
}

export function rule(ui, x, y, half, alpha = 1) {
  ui.rect(x - half, y, half * 2, 1, bronze, alpha);
  ui.rect(x - (half >> 1), y, half | 1, 1, gold, alpha);
  for (const s of [-1, 1]) diamond(ui, x + half * s, y, 1, gold, alpha);
}

export function frame(ui, x, y, w, h, active = false) {
  const edge = active ? gold : 0x716075;
  const cut = (inset, c) => {
    ui.rect(x + inset + 2, y + inset, w - 4 - 2 * inset, h - 2 * inset, c);
    ui.rect(x + inset, y + inset + 2, w - 2 * inset, h - 4 - 2 * inset, c);
  };
  cut(-1, active ? 0x703419 : ink);
  cut(0, edge);
  cut(1, active ? 0x56301f : 0x292635);
  cut(2, active ? 0x23151b : 0x10111e);
  for (const dx of [0, w - 1]) for (const dy of [0, h - 1]) {
    const a = x + dx, b = y + dy;
    const c = active ? ivory : 0xb4a1a1;
    ui.rect(dx ? a - 9 : a, b, 10, 1, c);
    ui.rect(a, dy ? b - 8 : b, 1, 9, c);
    diamond(ui, a + (dx ? -3 : 3), b + (dy ? -3 : 3), 1, edge);
  }
}

export function shade(ui, red = false) {
  ui.rect(0, 0, 480, 270, ink, red ? 0.62 : 0.35);
  for (let i = 0; i < 12; i++) {
    const c = red ? 0x890d17 : ink;
    ui.rect(0, 0, i * 6, 270, c, 0.07);
    ui.rect(480 - i * 6, 0, i * 6, 270, c, 0.07);
    ui.rect(0, 0, 480, i * 3, c, 0.07);
    ui.rect(0, 270 - i * 3, 480, i * 3, c, 0.07);
  }
}

const colors = {
  w: 0xfff9db, g: gold, b: bronze, r: 0xea3732, d: 0x87202a, o: 0xff8024,
  a: 0x78edff, s: 0x4197d6, n: 0x324470, i: ink, l: 0xb0c3df, m: 0x627190,
};
export const icon = art => makeIcon(art, colors);
export function emblem(ui, img, x, y) {
  drawIcon(ui, img, x - (img.w >> 1), y - (img.h >> 1), 1);
}

const shield = icon(
  '.....wg....../...wwgggb..../.wwggrdgggb../wgggrrrddggb./wgrrrwrddddb./wgrrgwgdddbb./wgrggwggddbb./.grrgwgdddb../.bgrrwdddbb../..bgrgddbb.../...bggdbb..../....bgbb...../.....b.......');
const flame = icon(
  '......r....../......or...../.....oor...../....ogoor..../...roggoor.../...rogggor.r./.rroggwgooorr/.roogwwgggor./.roggwwwggor./.roggwwwwgor./..roggwwgor../...rogggor.../....rrror....');
const daggers = icon(
  'wa.........aw/.was.....saw./.awas...sawa./..swas.saws../...swasaws.../....swaws..../.....sws...../...g.sas.g.../....gsiog..../...s.g.g.s.../..s.g...g.s../.g.........g.');

export const classes = [shield, flame, daggers].map(img => scaleIcon(img, 2));
export const cardX = i => 240 + (i - 1) * 122;
const altarLayout = { y: 108, height: 91, inset: 0 };
export const titleLayout = { y: 95, height: 80, inset: 4 };
export function cardAt(p, layout = altarLayout) {
  if (!p || p.y < layout.y || p.y >= layout.y + layout.height) return -1;
  return classes.findIndex((_, i) => p.x >= cardX(i) - 56 && p.x < cardX(i) + 56);
}
export function card(ui, i, name, img, active, pressed, layout = altarLayout) {
  const x = cardX(i), y = layout.y + Number(pressed);
  frame(ui, x - 56, y, 112, layout.height, active);
  const c = active ? gold : 0x82748a;
  if (active) {
    diamond(ui, x, y, 5, bronze);
    diamond(ui, x, y, 3, gold);
    diamond(ui, x, y, 1, ivory);
  }
  const top = y - layout.inset;
  for (const s of [-1, 1]) {
    diamond(ui, x + s * 23, top + 20, 1, c);
    ui.rect(x + (s < 0 ? -42 : 27), top + 20, 15, 1, c);
  }
  emblem(ui, img, x, top + 21);
  label(ui, name, x, top + 39, active ? gold : ivory, bold);
  ui.rect(x - 43, top + 50, 86, 1, active ? bronze : 0x38334a);
  return { x, y };
}

export function moveSelection(input, index) {
  if (input.pressed('left') || input.pressed('up')) return (index + 2) % 3;
  if (input.pressed('right') || input.pressed('down')) return (index + 1) % 3;
  return index;
}

export function clock(seconds) {
  const pad = n => String(Math.floor(n)).padStart(2, '0');
  return pad(seconds / 60) + ':' + pad(seconds % 60);
}
