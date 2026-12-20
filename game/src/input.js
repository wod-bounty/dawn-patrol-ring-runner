// input.js — keyboard and mouse flight controls.
// Arrows / A,D bank and pitch; W,S (or Shift/Ctrl) work the throttle;
// the mouse steers by pointing where the nose should go. P pauses,
// R restarts, C swaps chase/cockpit camera, M mutes, Enter/Space starts.

export class FlightInput {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, active: false };
    this.onAction = onAction;
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === 'p' || k === 'escape') onAction('pause');
        else if (k === 'r') onAction('restart');
        else if (k === 'c') onAction('camera');
        else if (k === 'm') onAction('mute');
        else if (k === 'enter' || k === ' ') onAction('start');
      }
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      this.mouse.active = true;
    });
    canvas.addEventListener('pointerdown', () => onAction('start'));
    canvas.addEventListener('pointerleave', () => { this.mouse.active = false; });
  }

  /** Current control demands, each in [-1, 1] (throttle is a rate). */
  read() {
    const k = this.keys;
    let roll = (k.has('arrowright') || k.has('d') ? 1 : 0)
             - (k.has('arrowleft') || k.has('a') ? 1 : 0);
    let pitch = (k.has('arrowup') ? 1 : 0) - (k.has('arrowdown') ? 1 : 0);
    let throttle = (k.has('w') || k.has('shift') ? 1 : 0)
                 - (k.has('s') || k.has('control') ? 1 : 0);
    if (roll === 0 && pitch === 0 && this.mouse.active) {
      roll = clamp(this.mouse.x * 1.4, -1, 1);
      pitch = clamp(-this.mouse.y * 1.2, -1, 1);
      if (Math.abs(roll) < 0.08) roll = 0;
      if (Math.abs(pitch) < 0.08) pitch = 0;
    }
    return { roll, pitch, throttle };
  }
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
