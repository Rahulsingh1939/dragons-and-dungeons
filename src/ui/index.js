// @ts-check
import { createStore } from '../../engine/pixelcore.js';
import { RELICS, EVENTS } from '../state.js';
import { createFeedback, createHud } from './hud.js';
import { createTitle } from './title.js';
import { cardAt, moveSelection } from './art.js';
import { buttonAt, altar, pause, results } from './overlays.js';
import { browserControls, normalizeInput } from './touch.js';

/** @param {any} app @param {any} store */
export function createUiSystem(app, store) {
  // main.js currently passes a positional constructor to an options-based API.
  if (!store || (store.key == null && store.data == null)) {
    store = createStore({ key: 'emberkeep.save', defaults: { wins: 0, bestTime: null, bestGold: 0 } });
  }
  store.load();
  const sound = { muted: app.audio?.enabled ? app.audio.muted : false };
  const title = createTitle(app.param?.('class', 'vanguard'), store, app.opts?.canvas, sound);
  const drawVitals = createHud(app);
  const feedback = createFeedback(app);
  normalizeInput(app);
  const controls = browserControls(app);
  let selected = 0;
  let savedRun = null;

  // resetAll reuses the run object, but allocates a fresh relic list each time.
  function record(run) {
    if (!run.victory || savedRun === run.relics) return;
    savedRun = run.relics;
    const stats = store.data;
    store.set('bestTime', Math.min(stats.bestTime ?? Infinity, run.elapsed));
    store.set('bestGold', Math.max(stats.bestGold ?? 0, run.gold));
    store.set('wins', (stats.wins ?? 0) + 1);
    store.save();
  }

  function updateMute(input, clicked = false) {
    if (controls.takeMute() || clicked || (input.has?.('mute') !== false && input.pressed('mute'))) {
      sound.muted = !sound.muted;
      app.audio?.setMuted?.(sound.muted);
    }
  }

  function updateTitleInput(input, onStart) {
    updateMute(input);
    title.updateTitleInput(input, onStart);
  }

  function updateOverlayInput(input, run, onRestart, onTitle) {
    feedback.update(run, input);
    const p = input.pointer;
    const action = p?.pressed && (run.paused || run.victory || run.defeat) ? buttonAt(run, p) : undefined;
    updateMute(input, action === 'mute');
    run.muted = sound.muted;
    if (run.victory || run.defeat) {
      record(run);
      if (input.pressed('pause') || action === 'title') onTitle();
      else if (input.pressed('confirm') || input.pressed('restart') || input.pressed('jump') || action === 'restart') onRestart();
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
      if (input.pressed('confirm') || action === 'resume') run.paused = false;
      else if (input.pressed('restart') || action === 'restart') onRestart();
      return true;
    }
    return false;
  }

  function drawHud(ui, run, cam) {
    run = feedback.view(run);
    controls.show(!(run.victory || run.defeat || run.paused || run.altarMenuOpen));
    drawVitals(ui, run, cam);
    if (run.victory || run.defeat) {
      record(run);
      results(ui, run, store.data, app.input?.pointer);
    } else if (run.altarMenuOpen) altar(ui, selected);
    else if (run.paused) pause(ui, run, app.input?.pointer);
  }

  return { store, ...title, updateTitleInput, updateOverlayInput, drawHud };
}
