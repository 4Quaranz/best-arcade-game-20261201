// Neon Harvest — staged scenes for screenshots and the scripted bot that
// plays them. One job: take a fresh state to a chosen moment, deterministically
// (same seed -> same frame), so the screenshots are real renders of the game.
import { VIEW_W, VIEW_H, PLAYER } from './config.js';
import { createState, startWave } from './world.js';
import { stepPlaying, tryOverdrive } from './entities.js';

const DT = 1 / 60;

// A simple bot: drift in a slow circle low in the arena, aim at the nearest
// enemy, hold fire. Good enough to rack up a real score and fill the screen.
export function botStep(state, input) {
  const p = state.player;
  const cx = VIEW_W / 2 + Math.cos(state.time * 0.5) * 180;
  const cy = VIEW_H - 150 + Math.sin(state.time * 0.8) * 60;
  const dx = cx - p.x;
  const dy = cy - p.y;
  input.scriptMove(Math.abs(dx) > 12 ? Math.sign(dx) : 0, Math.abs(dy) > 12 ? Math.sign(dy) : 0);
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bestD) { bestD = d; best = e; }
  }
  if (best) input.scriptAim(best.x, best.y);
  else input.scriptAim(p.x, p.y - 200);
  input.scriptFire(true);
}

function simulate(state, input, seconds, bot = true) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    if (bot) botStep(state, input);
    stepPlaying(state, input, DT, null);
    if (state.phase === 'over') break;
    input.endFrame();
  }
  state.shake = 0;
  state.banner = null;
  return state;
}

export const SHOTS = {
  cover: {
    label: 'Wave 5 mid-battle — the cover',
    build(state, input) {
      startWave(state, 5);
      simulate(state, input, 15);
      return state;
    },
  },
  early: {
    label: 'Wave 1 — first contact',
    build(state, input) {
      startWave(state, 1);
      simulate(state, input, 7);
      return state;
    },
  },
  late: {
    label: 'Wave 8 with overdrive burning',
    build(state, input) {
      startWave(state, 8);
      simulate(state, input, 17);
      state.cores = PLAYER.overdriveCores;
      tryOverdrive(state, null);
      state.shield = 14;
      state.rapid = 6;
      return state;
    },
  },
  gameover: {
    label: 'Game over — final score',
    build(state, input) {
      startWave(state, 6);
      simulate(state, input, 13);
      state.lives = 0;
      state.phase = 'over';
      state.shake = 0;
      return state;
    },
  },
};

export function buildShot(name, seed = 20261201) {
  const shot = SHOTS[name];
  if (!shot) throw new Error(`unknown shot: ${name}`);
  const state = createState(seed);
  state.phase = 'playing';
  // A throwaway input object with the scripted interface (no DOM listeners).
  const input = {
    keys: new Set(),
    mouseX: VIEW_W / 2,
    mouseY: 200,
    mouseDown: false,
    get moveX() {
      return (this.keys.has('d') ? 1 : 0) - (this.keys.has('a') ? 1 : 0);
    },
    get moveY() {
      return (this.keys.has('s') ? 1 : 0) - (this.keys.has('w') ? 1 : 0);
    },
    get firing() { return this.mouseDown; },
    endFrame() {},
    scriptMove(x, y) {
      this.keys.clear();
      if (x < 0) this.keys.add('a');
      if (x > 0) this.keys.add('d');
      if (y < 0) this.keys.add('w');
      if (y > 0) this.keys.add('s');
    },
    scriptAim(x, y) { this.mouseX = x; this.mouseY = y; },
    scriptFire(on) { this.mouseDown = on; },
  };
  shot.build(state, input);
  return { state, label: shot.label };
}
