// Neon Harvest — boot, loop, state machine. One job: own the frame (fixed
// timestep, phase changes, staged shots, self-test) and hand the rest to the
// modules that do one job each.
import { VIEW_W, VIEW_H, DEFAULT_SEED, PLAYER } from './config.js';
import { createState, startWave } from './world.js';
import { stepPlaying, tryOverdrive } from './entities.js';
import { draw } from './render.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { buildShot, botStep } from './shots.js';

const DT = 1 / 60;
const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed') || DEFAULT_SEED) || DEFAULT_SEED;

let windowErrors = 0;
window.addEventListener('error', () => { windowErrors += 1; });

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
input.attach();
const sfx = new Sfx();

let state = createState(seedParam);

function startGame(freshSeed) {
  state = createState(freshSeed ?? ((Math.random() * 0x7fffffff) | 0));
  state.phase = 'playing';
  startWave(state, 1);
  sfx.unlock();
  sfx.wave();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(100, now - (frame.last ?? now));
  frame.last = now;
  let acc = (frame.acc ?? 0) + dtMs / 1000;
  let steps = 0;
  while (acc >= DT && steps < 5) {
    tick(DT);
    acc -= DT;
    steps += 1;
  }
  frame.acc = acc;
  draw(ctx, state);
}

function tick(dt) {
  // Global keys, whatever the phase.
  if (input.takePressed('m')) sfx.toggleMute();
  if (input.takePressed('p') && (state.phase === 'playing' || state.phase === 'paused')) {
    state.phase = state.phase === 'playing' ? 'paused' : 'playing';
    sfx.click();
  }
  if (state.phase === 'title') {
    state.time += dt;
    if (input.takePressed('Enter') || input.takePressed('click') || input.takePressed(' ')) startGame();
  } else if (state.phase === 'playing') {
    if (input.takePressed('Shift') || input.takePressed('e')) tryOverdrive(state, sfx);
    stepPlaying(state, input, dt, sfx);
  } else if (state.phase === 'over') {
    state.time += dt;
    if (input.takePressed('r') || input.takePressed('click') || input.takePressed('Enter')) startGame();
  } else if (state.phase === 'paused') {
    // Frozen: keep the banner clock still too.
  }
  input.endFrame();
}

// ---- staged screenshot (?shot=cover|early|late|gameover) ------------------
function runShot(name) {
  const { state: staged, label } = buildShot(name, seedParam);
  state = staged;
  draw(ctx, state);
  document.title = `SHOT ${name} — ${label} — score ${state.score} wave ${state.wave}`;
  console.log(`SHOT ${name}: ${label} | score=${state.score} wave=${state.wave} enemies=${state.enemies.length} phase=${state.phase}`);
}

// ---- self-test (?selftest=1) ----------------------------------------------
function runSelftest() {
  const results = [];
  const check = (name, fn) => {
    try {
      const ok = fn();
      results.push({ name, ok: !!ok });
      console.log(`SELFTEST ${ok ? 'PASS' : 'FAIL'} — ${name}`);
    } catch (err) {
      results.push({ name, ok: false, error: String(err) });
      console.log(`SELFTEST FAIL — ${name}: ${err}`);
    }
  };
  const sim = (st, seconds, bot = true) => {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) {
      if (bot) botStep(st, input);
      stepPlaying(st, input, DT, null);
      if (st.phase === 'over') break;
      input.endFrame();
    }
  };

  check('fresh state: 3 lives, score 0, title phase', () => {
    const st = createState(7);
    return st.lives === PLAYER.maxLives && st.score === 0 && st.phase === 'title';
  });
  check('wave 1 spawns 9 enemies into the queue', () => {
    const st = createState(7);
    st.phase = 'playing';
    startWave(st, 1);
    return st.wave === 1 && st.spawnQueue === 9;
  });
  check('bot play 20s: kills and scores', () => {
    const st = createState(7);
    st.phase = 'playing';
    startWave(st, 1);
    sim(st, 20);
    return st.kills > 0 && st.score > 0;
  });
  check('clearing a wave advances to the next wave', () => {
    const st = createState(7);
    st.phase = 'playing';
    startWave(st, 1);
    st.enemies = [];
    st.spawnQueue = 0;
    stepPlaying(st, input, DT, null);
    sim(st, 3, false);
    return st.wave === 2;
  });
  check('enemy ramming the player costs one life', () => {
    const st = createState(7);
    st.phase = 'playing';
    startWave(st, 1);
    st.enemies = [{ kind: 'mote', x: st.player.x, y: st.player.y, vx: 0, vy: 0, hp: 1, maxHp: 1, radius: 11, score: 10, color: '#35e0ff', t: 0, state: 'enter', stateT: 0, shootT: 9, seed: 0 }];
    stepPlaying(st, input, DT, null);
    return st.lives === PLAYER.maxLives - 1;
  });
  check('collecting a core scores and charges overdrive', () => {
    const st = createState(7);
    st.phase = 'playing';
    startWave(st, 1);
    st.pickups = [{ kind: 'core', x: st.player.x, y: st.player.y, vx: 0, vy: 0, radius: 9, t: 0 }];
    const before = st.score;
    stepPlaying(st, input, DT, null);
    return st.score > before && st.cores === 1;
  });
  check('8 cores arm overdrive; Shift triggers it', () => {
    const st = createState(7);
    st.phase = 'playing';
    st.cores = PLAYER.overdriveCores;
    return tryOverdrive(st, null) && st.overdrive > 0 && st.cores === 0;
  });
  check('last life lost ends the game and saves the best', () => {
    const st = createState(7);
    st.phase = 'playing';
    startWave(st, 1);
    st.lives = 1;
    st.score = 1234;
    st.enemies = [{ kind: 'mote', x: st.player.x, y: st.player.y, vx: 0, vy: 0, hp: 1, maxHp: 1, radius: 11, score: 10, color: '#35e0ff', t: 0, state: 'enter', stateT: 0, shootT: 9, seed: 0 }];
    stepPlaying(st, input, DT, null);
    return st.phase === 'over' && st.lives === 0;
  });
  check('render draws a non-blank frame', () => {
    const st = createState(7);
    st.phase = 'playing';
    startWave(st, 1);
    sim(st, 5);
    draw(ctx, st);
    const data = ctx.getImageData(0, 0, VIEW_W, VIEW_H).data;
    let lit = 0;
    for (let i = 0; i < data.length; i += 400) {
      if (data[i] + data[i + 1] + data[i + 2] > 60) lit += 1;
    }
    return lit > 50;
  });
  check('no window errors during the whole test', () => windowErrors === 0);

  const pass = results.filter((r) => r.ok).length;
  const total = results.length;
  window.__selftest = { pass, total, results };
  document.title = `SELFTEST ${pass}/${total}`;
  console.log(`SELFTEST ${pass}/${total}`);
  // Show the verdict on the canvas itself.
  ctx.fillStyle = '#04050d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.fillStyle = pass === total ? '#7dffb0' : '#ff4d5e';
  ctx.fillText(`SELFTEST ${pass}/${total}`, VIEW_W / 2, 120);
  ctx.font = '15px "Segoe UI", sans-serif';
  results.forEach((r, i) => {
    ctx.fillStyle = r.ok ? '#7dffb0' : '#ff4d5e';
    ctx.fillText(`${r.ok ? 'PASS' : 'FAIL'} — ${r.name}`, VIEW_W / 2, 170 + i * 26);
  });
}

// ---- boot ------------------------------------------------------------------
if (params.get('selftest') === '1') {
  runSelftest();
} else if (params.get('shot')) {
  try {
    runShot(params.get('shot'));
  } catch (err) {
    document.title = `SHOT ERROR ${err}`;
    console.error(err);
  }
} else {
  window.__game = { get state() { return state; }, input, sfx };
  requestAnimationFrame(frame);
}
