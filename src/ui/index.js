// @ts-check
/**
 * src/ui/index.js — Title Screen, Class Selection, Diegetic Pixel HUD, Relic Altar, Victory/Defeat
 * Owner: Agent 4 (codex-main)
 */
import { createStore, font, FONT_UI, FONT_BOLD, FONT_TINY } from '../../engine/pixelcore.js';
import { VIEW_W, VIEW_H, CLASSES, RELICS, EVENTS } from '../state.js';

import { createHud } from './hud.js';
import { createTitle } from './title.js';

/**
 * Create UI system handling title overlay, gameplay HUD, relic modal, pause, victory/defeat, and touch buttons.
 * @param {any} app
 * @param {any} store
 */
export function createUiSystem(app, store) {
  // The scene currently uses the legacy positional store constructor.
  if (store.key == null && store.data == null) {
    store = createStore({ key: 'emberkeep.save', defaults: { wins: 0, bestTime: null, bestGold: 0 } });
  }
  store.load();
  const title = createTitle(app.param?.('class', 'vanguard'), store);
  let selectedRelicIdx = 0;

  const drawVitals = createHud(app);

  function updateOverlayInput(input, run, onRestart, onTitle) {
    if (run.altarMenuOpen) {
      if (input.pressed('left') || input.pressed('up')) selectedRelicIdx = (selectedRelicIdx + RELICS.length - 1) % RELICS.length;
      if (input.pressed('right') || input.pressed('down')) selectedRelicIdx = (selectedRelicIdx + 1) % RELICS.length;
      if (input.pressed('confirm') || input.pressed('jump') || input.pressed('attack') || input.pressed('interact')) {
        const relic = RELICS[selectedRelicIdx];
        relic.apply(run);
        run.altarMenuOpen = false;
        app.events.emit(EVENTS.RELIC_PICK, { relic: relic.id });
      }
      return true;
    }
    if (input.pressed('pause') && !run.victory && !run.defeat) {
      run.paused = !run.paused;
      return true;
    }
    if (run.paused) {
      if (input.pressed('confirm')) run.paused = false;
      if (input.pressed('restart')) onRestart();
      return true;
    }
    if (run.victory || run.defeat) {
      if (input.pressed('confirm') || input.pressed('restart') || input.pressed('jump')) onRestart();
      if (input.pressed('pause')) onTitle();
      return true;
    }
    return false;
  }

  function drawHud(ui, run, cam) {
    drawVitals(ui, run, cam);
    // Overlays
    if (run.altarMenuOpen) {
      ui.rect(60, 56, VIEW_W - 120, 152, 0x0a0b12, 0.92);
      font.draw(ui, 'RELIC ALTAR OF SUNFIRE', VIEW_W / 2, 68, { font: FONT_BOLD, color: 0xffd260, align: 'center' });
      RELICS.forEach((rel, i) => {
        const y = 96 + i * 32;
        if (i === selectedRelicIdx) ui.rect(74, y - 4, VIEW_W - 148, 26, 0x3c2214, 0.9);
        font.draw(ui, rel.name, VIEW_W / 2, y, { font: FONT_UI, color: i === selectedRelicIdx ? 0xffe694 : 0xc0c4d0, align: 'center' });
        font.draw(ui, rel.desc, VIEW_W / 2, y + 11, { font: FONT_TINY, color: 0x9aa4b8, align: 'center' });
      });
    } else if (run.paused) {
      ui.rect(120, 82, VIEW_W - 240, 102, 0x0a0b12, 0.90);
      font.draw(ui, 'PAUSED', VIEW_W / 2, 96, { font: FONT_BOLD, color: 0xffd260, align: 'center' });
      font.draw(ui, 'ESC RESUME   R RESTART', VIEW_W / 2, 132, { font: FONT_TINY, color: 0xd8dce8, align: 'center' });
    } else if (run.victory) {
      ui.rect(76, 56, VIEW_W - 152, 152, 0x0a0b12, 0.92);
      font.draw(ui, 'IGNIS REX VANQUISHED!', VIEW_W / 2, 72, { font: FONT_BOLD, color: 0xffd868, align: 'center' });
      font.draw(ui, `GOLD: ${run.gold}   SLAIN: ${run.slain}   PARRIES: ${run.parries}`, VIEW_W / 2, 112, { font: FONT_TINY, color: 0xe6e8f0, align: 'center' });
      font.draw(ui, 'PRESS ENTER TO PLAY AGAIN', VIEW_W / 2, 166, { font: FONT_UI, color: 0xffb866, align: 'center' });
    } else if (run.defeat) {
      ui.rect(96, 76, VIEW_W - 192, 118, 0x10080a, 0.92);
      font.draw(ui, 'FALLEN IN EMBERKEEP', VIEW_W / 2, 96, { font: FONT_BOLD, color: 0xff4c3c, align: 'center' });
      font.draw(ui, 'PRESS ENTER TO RISE AGAIN', VIEW_W / 2, 146, { font: FONT_UI, color: 0xffe0b8, align: 'center' });
    }
  }

  return { store, ...title, updateOverlayInput, drawHud };
}
