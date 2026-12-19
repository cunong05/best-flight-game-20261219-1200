// Keyboard and mouse flight controls.
// Mouse position steers pitch and bank, keys trim the same axes, W and S (or
// Shift and Ctrl) work the throttle. One-shot keys are queued as actions.

export function createInput(canvas) {
  const keys = new Set();
  const actions = [];
  const mouse = { x: 0.5, y: 0.5, active: false, lastMove: -10 };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
    }
    if (!event.repeat) actions.push(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) / rect.width;
    mouse.y = (event.clientY - rect.top) / rect.height;
    mouse.active = true;
    mouse.lastMove = performance.now() / 1000;
  });
  canvas.addEventListener('pointerdown', () => {
    actions.push('click');
  });

  return {
    takeActions() {
      return actions.splice(0, actions.length);
    },
    // Continuous flight controls for this frame.
    flightControls(nowSeconds) {
      let pitchInput = 0;
      let bankInput = 0;
      if (keys.has('arrowup')) pitchInput += 1;
      if (keys.has('arrowdown')) pitchInput -= 1;
      if (keys.has('a') || keys.has('arrowleft')) bankInput -= 1;
      if (keys.has('d') || keys.has('arrowright')) bankInput += 1;
      // Mouse steering fades out a few seconds after the last move so the
      // keyboard always wins when the pilot grabs it.
      const mouseFresh = mouse.active && nowSeconds - mouse.lastMove < 4;
      if (mouseFresh && pitchInput === 0 && bankInput === 0) {
        bankInput = clamp((mouse.x - 0.5) * 2.6, -1, 1);
        pitchInput = clamp((0.5 - mouse.y) * 2.4, -1, 1);
        if (Math.abs(bankInput) < 0.07) bankInput = 0;
        if (Math.abs(pitchInput) < 0.07) pitchInput = 0;
      }
      let throttleDelta = 0;
      if (keys.has('w') || keys.has('shift')) throttleDelta += 0.55;
      if (keys.has('s') || keys.has('control')) throttleDelta -= 0.55;
      return {
        pitchInput,
        bankInput,
        throttleDelta,
        brake: keys.has(' '),
      };
    },
    isDown(key) {
      return keys.has(key);
    },
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
