// input.js — keyboard and mouse controls for the Kestrel.
// Arrows / A,D bank and pitch, W/S work the throttle, the mouse steers while held,
// and single keys toggle gear, flaps, camera, palette, pause and sound.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { held: false, x: 0, y: 0 };
  const ctl = { pitch: 0, roll: 0, yaw: 0, throttle: 0 };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'g') hooks.onGear();
    else if (k === 'f') hooks.onFlaps();
    else if (k === 'c') hooks.onCamera();
    else if (k === 't') hooks.onPalette();
    else if (k === 'm') hooks.onMute();
    else if (k === 'p' || k === 'escape') hooks.onPause();
    else if (k === 'r') hooks.onRestart();
    else if (k === 'enter' || k === ' ') hooks.onConfirm();
    else if (k === '1' || k === '2' || k === '3') hooks.onMode(Number(k));
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    mouse.held = true; mouse.x = e.clientX; mouse.y = e.clientY;
    hooks.onPointer();
  });
  window.addEventListener('pointermove', (e) => { if (mouse.held) { mouse.x = e.clientX; mouse.y = e.clientY; } });
  window.addEventListener('pointerup', () => { mouse.held = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); hooks.onWheel(-Math.sign(e.deltaY)); }, { passive: false });

  // Sampled once per frame into a plain control object the flight model reads.
  function sample(width, height) {
    ctl.pitch = 0; ctl.roll = 0; ctl.yaw = 0; ctl.throttle = 0;
    if (keys.has('arrowup')) ctl.pitch -= 1;    // push stick: nose down
    if (keys.has('arrowdown')) ctl.pitch += 1;  // pull stick: nose up
    if (keys.has('arrowleft') || keys.has('a')) ctl.roll -= 1;
    if (keys.has('arrowright') || keys.has('d')) ctl.roll += 1;
    if (keys.has('q')) ctl.yaw -= 1;
    if (keys.has('e')) ctl.yaw += 1;
    if (keys.has('w') || keys.has('shift')) ctl.throttle += 1;
    if (keys.has('s') || keys.has('control')) ctl.throttle -= 1;
    if (mouse.held) {
      ctl.roll += Math.max(-1, Math.min(1, (mouse.x / width - 0.5) * 2.4));
      ctl.pitch += Math.max(-1, Math.min(1, (mouse.y / height - 0.5) * 2.2));
    }
    ctl.braking = keys.has('b') || keys.has(' ');
    return ctl;
  }
  return { sample, keys };
}
