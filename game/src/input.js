// Neon Harvest — keyboard + mouse. One job: turn DOM events into a small,
// testable input state (held keys, mouse position, edge-triggered presses).
import { VIEW_W, VIEW_H } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered: consumed by takePressed()
    this.mouseX = VIEW_W / 2;
    this.mouseY = VIEW_H / 2 - 120;
    this.mouseDown = false;
    this._onKeyDown = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    };
    this._onKeyUp = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.keys.delete(k);
    };
    this._onMouse = (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * VIEW_W;
      this.mouseY = ((e.clientY - r.top) / r.height) * VIEW_H;
    };
    this._onDown = (e) => {
      this._onMouse(e);
      this.mouseDown = true;
      this.pressed.add('click');
    };
    this._onUp = () => { this.mouseDown = false; };
    this._onBlur = () => { this.keys.clear(); this.mouseDown = false; };
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousemove', this._onMouse);
    this.canvas.addEventListener('mousedown', this._onDown);
    window.addEventListener('mouseup', this._onUp);
  }

  // True once for the frame the key/click went down; call once per frame.
  takePressed(name) {
    if (this.pressed.has(name)) {
      this.pressed.delete(name);
      return true;
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
  }

  get moveX() {
    const l = this.keys.has('a') || this.keys.has('ArrowLeft') ? 1 : 0;
    const r = this.keys.has('d') || this.keys.has('ArrowRight') ? 1 : 0;
    return r - l;
  }

  get moveY() {
    const u = this.keys.has('w') || this.keys.has('ArrowUp') ? 1 : 0;
    const d = this.keys.has('s') || this.keys.has('ArrowDown') ? 1 : 0;
    return d - u;
  }

  get firing() {
    return this.mouseDown || this.keys.has(' ');
  }

  // Scripted input for staged screenshots / self-test: drives the player
  // without a real keyboard or mouse.
  scriptMove(x, y) {
    this.keys.clear();
    if (x < 0) this.keys.add('a');
    if (x > 0) this.keys.add('d');
    if (y < 0) this.keys.add('w');
    if (y > 0) this.keys.add('s');
  }

  scriptAim(x, y) {
    this.mouseX = x;
    this.mouseY = y;
  }

  scriptFire(on) {
    this.mouseDown = on;
  }
}
