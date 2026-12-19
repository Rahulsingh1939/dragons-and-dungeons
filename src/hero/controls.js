import { createInput } from '../../engine/pixelcore.js';

// A scene can be rebuilt on the same canvas. Bind the devices once per input.
const devices = new WeakMap();

export function heroControls(app) {
  const input = app.input;
  if (!input) return {};
  if (devices.has(input)) return devices.get(input);
  const device = { right: false, tap: false, keyboard: null };
  devices.set(input, device);

  // The original coordinator supplies action -> codes. PixelCore takes an
  // action list and the reverse mapping. Leave a configured Input untouched.
  if (input.actions && !Array.isArray(input.actions)) {
    const keys = {};
    for (const [action, codes] of Object.entries(input.actions)) {
      for (const code of codes) (keys[code] ??= []).push(action);
    }
    device.keyboard = createInput({ actions: Object.keys(input.actions), keys });
  }
  const canvas = app.opts?.canvas;
  if (input.pointer && canvas?.addEventListener) {
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('mousedown', e => {
      if (e.button === 2) device.tap = device.right = true;
    });
    globalThis.addEventListener?.('mouseup', e => {
      if (e.button === 2) device.right = false;
    });
    const cancel = () => { device.tap = device.right = false; };
    canvas.addEventListener('pointercancel', cancel);
    globalThis.addEventListener?.('blur', cancel);
  }
  return device;
}
