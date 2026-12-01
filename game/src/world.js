// Neon Harvest — game state and the world around it. One job: build a fresh
// run (seeded stars, player, empty field) and spawn each wave's enemies.
import {
  VIEW_W, VIEW_H, DEFAULT_SEED, PLAYER, ENEMIES,
  waveSize, spawnGap, pickKind,
} from './config.js';
import { mulberry32, range } from './random.js';

export function createState(seed = DEFAULT_SEED) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    rng,
    time: 0,
    phase: 'title', // title | playing | paused | over
    score: 0,
    best: 0,
    combo: 1,
    comboTimer: 0,
    lives: PLAYER.maxLives,
    wave: 0,
    kills: 0,
    cores: 0, // overdrive charge, 0..PLAYER.overdriveCores
    overdrive: 0, // seconds left, 0 = off
    shield: 0, // seconds left, 0 = none
    rapid: 0,
    spread: 0,
    invuln: 0,
    shake: 0,
    banner: null, // { text, sub, t, dur }
    waveBreak: 0, // pause between waves while the "cleared" banner shows
    spawnQueue: 0,
    spawnTimer: 0,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    pickups: [],
    particles: [],
    floats: [], // floating "+25" score texts
    stars: makeStars(rng),
    nebulas: makeNebulas(rng),
    player: {
      x: VIEW_W / 2,
      y: VIEW_H - 110,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fireTimer: 0,
      trail: [],
    },
  };
  try {
    state.best = Number(window.localStorage.getItem('neon-harvest-best') || 0) || 0;
  } catch {
    state.best = 0;
  }
  return state;
}

function makeStars(rng) {
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 46 - layer * 10;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * VIEW_W,
        y: rng() * VIEW_H,
        layer,
        size: layer === 0 ? 1 : layer === 1 ? 1.6 : 2.4,
        tw: rng() * Math.PI * 2,
      });
    }
  }
  return stars;
}

function makeNebulas(rng) {
  const hues = ['53, 224, 255', '157, 107, 255', '255, 79, 216', '125, 255, 176'];
  const nebulas = [];
  for (let i = 0; i < 4; i++) {
    nebulas.push({
      x: rng() * VIEW_W,
      y: rng() * VIEW_H,
      r: range(rng, 130, 230),
      hue: hues[i % hues.length],
      drift: range(rng, 2, 6) * (rng() < 0.5 ? -1 : 1),
    });
  }
  return nebulas;
}

export function showBanner(state, text, sub, dur = 2.2) {
  state.banner = { text, sub, t: 0, dur };
}

export function startWave(state, wave) {
  state.wave = wave;
  state.spawnQueue = waveSize(wave);
  state.spawnTimer = 0.4;
  showBanner(state, `WAVE ${wave}`, wave === 1
    ? 'Salvage the drift — watch the skies'
    : 'Hostiles incoming', 2.0);
}

export function spawnEnemy(state, kind, x, y) {
  const def = ENEMIES[kind];
  const e = {
    kind,
    x: x ?? range(state.rng, 30, VIEW_W - 30),
    y: y ?? -30,
    vx: 0,
    vy: range(state.rng, def.speed[0], def.speed[1]),
    hp: def.hp,
    maxHp: def.hp,
    radius: def.radius,
    score: def.score,
    color: def.color,
    t: range(state.rng, 0, Math.PI * 2), // behaviour clock
    state: 'enter', // enter | hunt | telegraph | dash
    stateT: 0,
    shootT: range(state.rng, 1.5, 3),
    seed: state.rng(),
  };
  state.enemies.push(e);
  return e;
}

// One trickle step: called every frame while a wave is spawning.
export function trickleSpawn(state, dt) {
  if (state.spawnQueue <= 0) return;
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  state.spawnTimer = spawnGap(state.wave);
  state.spawnQueue -= 1;
  const kind = pickKind(state.rng, state.wave);
  if (kind === 'dasher') {
    // Dashers slip in from a side edge, already lined up with the player.
    const left = state.rng() < 0.5;
    spawnEnemy(state, kind, left ? -24 : VIEW_W + 24, range(state.rng, 60, VIEW_H * 0.55));
  } else {
    spawnEnemy(state, kind);
  }
}

export function addScore(state, base) {
  const mult = state.overdrive > 0 ? state.combo * 2 : state.combo;
  const pts = base * mult;
  state.score += pts;
  return pts;
}

export function bumpCombo(state) {
  state.combo = Math.min(5, state.combo + 1);
  state.comboTimer = 3.0;
}

export function saveBest(state) {
  if (state.score <= state.best) return;
  state.best = state.score;
  try {
    window.localStorage.setItem('neon-harvest-best', String(state.best));
  } catch { /* best score is a nicety, not a requirement */ }
}
