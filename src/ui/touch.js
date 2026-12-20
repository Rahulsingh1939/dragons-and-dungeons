import { createInput } from '../../engine/pixelcore.js';

// Accept the scene's action -> codes shorthand until the coordinator supplies
// PixelCore's actions array and code -> actions map directly.
export function normalizeInput(app) {
  const input = app.input;
  if (!input?.actions || Array.isArray(input.actions)) return;
  const bindings = { ...input.actions, mute: ['KeyM'] };
  const keys = {};
  for (const [action, codes] of Object.entries(bindings)) {
    for (const code of codes) (keys[code] ??= []).push(action);
  }
  input.detach?.();
  input.pointer?.detach?.();
  const next = createInput({ actions: Object.keys(bindings), keys });
  const canvas = app.opts?.canvas;
  if (canvas?.addEventListener && app.renderer?.clientToView) {
    next.pointer.attach(canvas, (x, y) => app.renderer.clientToView(x, y));
  }
  // The engine loop retains the original input reference. Forward live fields
  // as well as methods so axis, recording, and scripted controls stay in sync.
  for (const key of Object.keys(next)) {
    Object.defineProperty(input, key, {
      configurable: true, enumerable: true,
      get: () => next[key], set: value => { next[key] = value; },
    });
  }
  input.held = next.down;
}

// Latch M for hosts without a bound mute action.
export function browserControls(app) {
  let mute = false;
  const controls = {
    takeMute() {
      const pressed = mute;
      mute = false;
      return pressed;
    },
    show(visible) {},
  };
  if (!globalThis.document?.getElementById || !globalThis.window?.addEventListener) return controls;
  if (!app.input?.has?.('mute')) window.addEventListener('keydown', e => {
    if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) mute = true;
  });
  const root = document.getElementById('touch-controls');
  if (!root?.replaceChildren || !(window.matchMedia?.('(pointer: coarse)')?.matches ||
      window.location?.search?.includes('touch=1'))) return controls;

  root.replaceChildren();
  const held = new Map();
  function key(code, down) {
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
  }
  function release(id) {
    const button = held.get(id);
    if (!button) return;
    held.delete(id);
    if ([...held.values()].includes(button)) return;
    button.classList.remove('pressed');
    key(button.dataset.code, false);
  }
  function releaseAll() {
    for (const id of held.keys()) release(id);
  }
  window.addEventListener('blur', releaseAll);
  root.oncontextmenu = e => e.preventDefault();
  function cluster(side, buttons) {
    const group = document.createElement('div');
    group.className = 'tc-cluster tc-' + side;
    const size = 'clamp(36px, min(13vw, 13vh), 60px)';
    Object.assign(group.style, {
      gap: '5px', display: 'grid', gridTemplateColumns: 'repeat(' + Math.min(4, buttons.length) + ', ' + size + ')',
      maxWidth: 'none', bottom: 'max(8px, env(safe-area-inset-bottom))',
      [side]: '8px',
    });
    for (const [label, code] of buttons) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tc-btn';
      button.textContent = label;
      button.dataset.code = code;
      Object.assign(button.style, { width: size, height: size, padding: '0', fontSize: 'clamp(10px, 2.5vw, 13px)' });
      button.onpointerdown = e => {
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        held.set(e.pointerId, button);
        button.classList.add('pressed');
        key(code, true);
      };
      button.onpointerup = button.onpointercancel = button.onlostpointercapture = e => release(e.pointerId);
      group.appendChild(button);
    }
    root.appendChild(group);
  }
  cluster('left', [['◀', 'KeyA'], ['▶', 'KeyD']]);
  cluster('right', [['II', 'KeyP'], ['Heal', 'KeyH'], ['Use', 'KeyE'], ['Spell', 'KeyU'],
    ['Parry', 'KeyL'], ['Dash', 'KeyK'], ['Slash', 'KeyJ'], ['Jump', 'Space']]);
  controls.show = visible => {
    if (root.classList.contains('active') === visible) return;
    if (!visible) releaseAll();
    root.classList.toggle('active', visible);
    root.setAttribute('aria-hidden', String(!visible));
  };
  return controls;
}
