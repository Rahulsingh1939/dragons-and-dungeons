// @ts-check
import { createStore } from '../../engine/pixelcore.js';
import { RELICS, EVENTS } from '../state.js';
import { createHud } from './hud.js';
import { createTitle } from './title.js';
import { cardAt, moveSelection } from './art.js';
import { altar, pause, results } from './overlays.js';
import { browserControls, normalizeInput } from './touch.js';

/** @param {any} app @param {any} store */
export function createUiSystem(app, store) {
  // main.js currently passes a positional constructor to an options-based API.
  if (store.key == null && store.data == null) {
    store = createStore({ key: 'emberkeep.save', defaults: { wins: 0, bestTime: null, bestGold: 0 } });
  }
  store.load();
  const title = createTitle(app.param?.('class', 'vanguard'), store);
  const drawVitals = createHud(app);
  normalizeInput(app);
  const controls = browserControls(app);
  let selected = 0;
  let savedRun = null;

  // resetAll reuses the run object, but allocates a fresh relic list each time.
  function record(run) {
    if (!run.victory || savedRun === run.relics) return;
    savedRun = run.relics;
    const stats = store.data;
    stats.bestTime = Math.min(stats.bestTime ?? Infinity, run.elapsed);
    stats.bestGold = Math.max(stats.bestGold ?? 0, run.gold);
    store.set('wins', (stats.wins ?? 0) + 1);
    store.save();
  }

  function updateOverlayInput(input, run, onRestart, onTitle) {
    const p = input.pointer;
    const footer = p?.pressed && p.y >= 207 && p.y < 235 && p.x >= 55 && p.x < 425;
    const mute = controls.takeMute() || (input.has?.('mute') && input.pressed('mute'));
    if (run.victory || run.defeat) {
      record(run);
      if (input.pressed('pause') || (footer && p.x >= 240)) onTitle();
      else if (input.pressed('confirm') || input.pressed('restart') || input.pressed('jump') || footer) onRestart();
      return true;
    }
    if (run.altarMenuOpen) {
      const clicked = p?.pressed ? cardAt(p) : -1;
      selected = clicked >= 0 ? clicked : moveSelection(input, selected);
      if (clicked >= 0 || input.pressed('confirm') || input.pressed('attack') || input.pressed('interact') ||
          (input.pressed('jump') && !input.pressed('up'))) {
        const relic = RELICS[selected];
        relic.apply(run);
        selected = 0;
        run.altarMenuOpen = false;
        app.events.emit(EVENTS.RELIC_PICK, { relic: relic.id });
      }
      return true;
    }
    if (input.pressed('pause')) {
      run.paused = !run.paused;
      return true;
    }
    if (run.paused) {
      if (input.pressed('confirm') || (footer && p.x < 180)) run.paused = false;
      else if (input.pressed('restart') || (footer && p.x < 301)) onRestart();
      else if (mute || (footer && p.x >= 301)) {
        run.muted = !(app.audio?.muted ?? run.muted);
        app.audio?.setMuted(run.muted);
      }
      return true;
    }
    return false;
  }

  function drawHud(ui, run, cam) {
    controls.show(!(run.victory || run.defeat || run.paused || run.altarMenuOpen));
    drawVitals(ui, run, cam);
    if (run.victory || run.defeat) {
      record(run);
      results(ui, run);
    } else if (run.altarMenuOpen) altar(ui, selected);
    else if (run.paused) {
      run.muted = app.audio?.muted ?? run.muted;
      pause(ui, run);
    }
  }

  return { store, ...title, updateOverlayInput, drawHud };
}
