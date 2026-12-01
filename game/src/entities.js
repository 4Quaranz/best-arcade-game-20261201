// Neon Harvest — everything that moves. One job: advance the simulation one
// fixed step (player, enemies, bullets, pickups, particles) and resolve hits.
import {
  VIEW_W, VIEW_H, PLAYER, ENEMIES, COMBO_WINDOW, COMBO_MAX,
  waveClearBonus,
} from './config.js';
import { range, chance } from './random.js';
import {
  startWave, spawnEnemy, showBanner, addScore, bumpCombo, saveBest, trickleSpawn,
} from './world.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const s = range(state.rng, speed * 0.3, speed);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: range(state.rng, 0.3, 0.7),
      maxLife: 0.7,
      size: range(state.rng, 1.5, 3.5),
      color,
    });
  }
}

export function floatText(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

function dropPickup(state, x, y) {
  const roll = state.rng();
  if (roll < 0.08) {
    // Rare power-up: shield, rapid fire, or spread shot.
    const kinds = ['shield', 'rapid', 'spread'];
    state.pickups.push({
      kind: kinds[Math.floor(state.rng() * kinds.length)],
      x, y, vx: 0, vy: 42, radius: 12, t: 0,
    });
  } else if (roll < 0.63) {
    // Common: a salvage core — points now, overdrive charge later.
    state.pickups.push({
      kind: 'core', x, y, vx: 0, vy: 55, radius: 9, t: 0,
    });
  }
}

function killEnemy(state, e, sfx) {
  const idx = state.enemies.indexOf(e);
  if (idx === -1) return;
  state.enemies.splice(idx, 1);
  state.kills += 1;
  bumpCombo(state);
  const pts = addScore(state, e.score);
  floatText(state, e.x, e.y, `+${pts}`, '#eaf2ff');
  burst(state, e.x, e.y, e.color, e.kind === 'splitter' ? 22 : 14, 190);
  if (sfx) sfx.boom(e.kind === 'hex' || e.kind === 'splitter');
  if (e.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const m = spawnEnemy(state, 'mote', e.x + (i === 0 ? -16 : 16), e.y);
      m.vy = range(state.rng, 70, 120);
      m.vx = (i === 0 ? -1 : 1) * range(state.rng, 40, 90);
    }
  }
  dropPickup(state, e.x, e.y);
}

function damagePlayer(state, sfx) {
  if (state.invuln > 0 || state.overdrive > 0) return;
  if (state.shield > 0) {
    state.shield = 0;
    state.invuln = 1.2;
    burst(state, state.player.x, state.player.y, '#6bd8ff', 18, 220);
    floatText(state, state.player.x, state.player.y - 26, 'SHIELD DOWN', '#6bd8ff');
    if (sfx) sfx.hit();
    return;
  }
  state.lives -= 1;
  state.combo = 1;
  state.comboTimer = 0;
  state.invuln = PLAYER.invulnSeconds;
  state.shake = 9;
  burst(state, state.player.x, state.player.y, '#ff4d5e', 26, 260);
  if (sfx) sfx.hit();
  if (state.lives <= 0) {
    state.phase = 'over';
    state.shake = 14;
    burst(state, state.player.x, state.player.y, '#35e0ff', 60, 320);
    saveBest(state);
    if (sfx) sfx.gameover();
  }
}

function updatePlayer(state, input, dt, sfx) {
  const p = state.player;
  const mx = input.moveX;
  const my = input.moveY;
  const len = Math.hypot(mx, my) || 1;
  p.vx = (mx / len) * PLAYER.speed * (mx || my ? 1 : 0);
  p.vy = (my / len) * PLAYER.speed * (mx || my ? 1 : 0);
  p.x = clamp(p.x + p.vx * dt, PLAYER.radius + 6, VIEW_W - PLAYER.radius - 6);
  p.y = clamp(p.y + p.vy * dt, PLAYER.radius + 44, VIEW_H - PLAYER.radius - 6);
  p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
  p.trail.push({ x: p.x, y: p.y, life: 0.22 });
  if (p.trail.length > 14) p.trail.shift();

  // Fire toward the mouse.
  p.fireTimer -= dt;
  const interval = PLAYER.fireInterval * (state.rapid > 0 ? 0.5 : 1) * (state.overdrive > 0 ? 0.45 : 1);
  if (input.firing && p.fireTimer <= 0) {
    p.fireTimer = interval;
    const spread = state.spread > 0 ? [-0.22, 0, 0.22] : [0];
    for (const off of spread) {
      const a = p.angle + off;
      state.bullets.push({
        x: p.x + Math.cos(a) * (PLAYER.radius + 6),
        y: p.y + Math.sin(a) * (PLAYER.radius + 6),
        vx: Math.cos(a) * PLAYER.bulletSpeed,
        vy: Math.sin(a) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius,
        damage: state.overdrive > 0 ? 2 : 1,
        life: 1.1,
      });
    }
    if (sfx) sfx.shoot();
  }
}

function updateEnemies(state, dt, sfx) {
  const p = state.player;
  for (const e of state.enemies) {
    e.t += dt;
    if (e.kind === 'mote') {
      e.y += e.vy * dt;
      e.x += Math.sin(e.t * 2.2 + e.seed * 9) * 26 * dt;
    } else if (e.kind === 'shard') {
      e.y += e.vy * dt;
      e.x += Math.sin(e.t * 3.1 + e.seed * 7) * 74 * dt;
      e.x += clamp(p.x - e.x, -1, 1) * 12 * dt;
    } else if (e.kind === 'splitter') {
      e.y += e.vy * dt;
      e.x += Math.cos(e.t * 1.4 + e.seed * 5) * 30 * dt;
    } else if (e.kind === 'hex') {
      e.y += e.vy * dt;
      e.x += Math.sin(e.t * 1.1 + e.seed * 4) * 44 * dt;
      e.shootT -= dt;
      if (e.shootT <= 0 && e.y > 10 && e.y < VIEW_H * 0.6) {
        e.shootT = 2.6;
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        state.enemyBullets.push({
          x: e.x, y: e.y,
          vx: Math.cos(a) * 155,
          vy: Math.sin(a) * 155,
          radius: 6, life: 5,
        });
        if (sfx) sfx.shoot();
      }
    } else if (e.kind === 'dasher') {
      if (e.state === 'enter') {
        e.x += (e.x < VIEW_W / 2 ? 1 : -1) * 90 * dt;
        e.y += Math.sin(e.t * 2) * 20 * dt;
        e.stateT += dt;
        if (e.stateT > 1.1) { e.state = 'telegraph'; e.stateT = 0; }
      } else if (e.state === 'telegraph') {
        e.stateT += dt;
        if (e.stateT > 0.7) {
          e.state = 'dash';
          e.stateT = 0;
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          e.vx = Math.cos(a) * 430;
          e.vy = Math.sin(a) * 430;
        }
      } else if (e.state === 'dash') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.stateT += dt;
        if (e.stateT > 0.55) { e.state = 'enter'; e.stateT = 0; e.vx = 0; e.vy = range(state.rng, 55, 75); }
      }
    }
    // Drifters that sail past the bottom wrap back to the top, angrier.
    if (e.y > VIEW_H + 40 && e.kind !== 'dasher') {
      e.y = -30;
      e.x = range(state.rng, 30, VIEW_W - 30);
      e.vy = Math.min(e.vy * 1.12, 210);
    }
    if (e.x < -60) e.x = VIEW_W + 50;
    if (e.x > VIEW_W + 60) e.x = -50;
  }
}

function updateBullets(state, dt) {
  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  state.bullets = state.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < VIEW_W + 20 && b.y > -20 && b.y < VIEW_H + 20);
  for (const b of state.enemyBullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  state.enemyBullets = state.enemyBullets.filter((b) => b.life > 0 && b.x > -20 && b.x < VIEW_W + 20 && b.y > -20 && b.y < VIEW_H + 20);
}

function updatePickups(state, dt, sfx) {
  const p = state.player;
  for (const pk of state.pickups) {
    pk.t += dt;
    const d2 = dist2(pk.x, pk.y, p.x, p.y);
    if (d2 < PLAYER.magnetRadius * PLAYER.magnetRadius) {
      const d = Math.sqrt(d2) || 1;
      const pull = 340 * (1 - d / PLAYER.magnetRadius) + 120;
      pk.x += ((p.x - pk.x) / d) * pull * dt;
      pk.y += ((p.y - pk.y) / d) * pull * dt;
    } else {
      pk.y += pk.vy * dt;
    }
    pk.x += Math.sin(pk.t * 3 + pk.y * 0.02) * 12 * dt;
    if (d2 < (PLAYER.collectRadius + pk.radius) * (PLAYER.collectRadius + pk.radius)) {
      pk.taken = true;
      if (pk.kind === 'core') {
        const pts = addScore(state, 25);
        floatText(state, pk.x, pk.y, `+${pts}`, '#7dffb0');
        state.cores = Math.min(PLAYER.overdriveCores, state.cores + 1);
        burst(state, pk.x, pk.y, '#7dffb0', 6, 90);
        if (sfx) sfx.pickup();
      } else {
        if (pk.kind === 'shield') state.shield = 20;
        if (pk.kind === 'rapid') state.rapid = 8;
        if (pk.kind === 'spread') state.spread = 8;
        floatText(state, pk.x, pk.y, pk.kind.toUpperCase() + '!', '#ffe95e');
        if (sfx) sfx.power();
      }
    }
    if (pk.y > VIEW_H + 30) pk.taken = true;
  }
  state.pickups = state.pickups.filter((pk) => !pk.taken);
}

function resolveCollisions(state, sfx) {
  const p = state.player;
  // Player bullets vs enemies.
  for (const b of state.bullets) {
    for (const e of [...state.enemies]) {
      if (dist2(b.x, b.y, e.x, e.y) < (b.radius + e.radius) * (b.radius + e.radius)) {
        b.life = 0;
        e.hp -= b.damage;
        burst(state, b.x, b.y, e.color, 4, 120);
        if (e.hp <= 0) killEnemy(state, e, sfx);
        break;
      }
    }
  }
  state.bullets = state.bullets.filter((b) => b.life > 0);
  // Enemies vs player.
  if (state.invuln <= 0 && state.overdrive <= 0) {
    for (const e of state.enemies) {
      if (dist2(e.x, e.y, p.x, p.y) < (e.radius + PLAYER.radius - 2) * (e.radius + PLAYER.radius - 2)) {
        damagePlayer(state, sfx);
        // The enemy that rammed you breaks apart too.
        killEnemy(state, e, null);
        break;
      }
    }
  }
  // Enemy orbs vs player.
  if (state.invuln <= 0 && state.overdrive <= 0) {
    for (const b of state.enemyBullets) {
      if (dist2(b.x, b.y, p.x, p.y) < (b.radius + PLAYER.radius - 2) * (b.radius + PLAYER.radius - 2)) {
        b.life = 0;
        damagePlayer(state, sfx);
        break;
      }
    }
    state.enemyBullets = state.enemyBullets.filter((b) => b.life > 0);
  }
}

function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.985;
    pt.vy *= 0.985;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
  for (const t of state.player.trail) t.life -= dt;
  state.player.trail = state.player.trail.filter((t) => t.life > 0);
}

// One fixed simulation step while playing. Pure-ish: no DOM, no canvas.
export function stepPlaying(state, input, dt, sfx) {
  state.time += dt;
  state.invuln = Math.max(0, state.invuln - dt);
  state.shield = Math.max(0, state.shield - dt);
  state.rapid = Math.max(0, state.rapid - dt);
  state.spread = Math.max(0, state.spread - dt);
  state.overdrive = Math.max(0, state.overdrive - dt);
  state.shake = Math.max(0, state.shake - dt * 22);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t >= state.banner.dur) state.banner = null;
  }
  for (const s of state.stars) s.tw += dt * 2;
  for (const n of state.nebulas) {
    n.x += n.drift * dt;
    if (n.x < -n.r) n.x = VIEW_W + n.r;
    if (n.x > VIEW_W + n.r) n.x = -n.r;
  }

  if (state.waveBreak > 0) {
    state.waveBreak -= dt;
    if (state.waveBreak <= 0) startWave(state, state.wave + 1);
  } else {
    trickleSpawn(state, dt);
  }
  updatePlayer(state, input, dt, sfx);
  updateEnemies(state, dt, sfx);
  updateBullets(state, dt);
  updatePickups(state, dt, sfx);
  resolveCollisions(state, sfx);
  updateParticles(state, dt);

  // Wave cleared: no enemies left and nothing left to spawn.
  if (state.spawnQueue <= 0 && state.enemies.length === 0 && state.phase === 'playing' && state.waveBreak <= 0) {
    const bonus = waveClearBonus(state.wave);
    state.score += bonus;
    showBanner(state, `WAVE ${state.wave} CLEARED`, `Bonus +${bonus}`, 2.2);
    if (sfx) sfx.wave();
    state.waveBreak = 2.4;
  }
}

export function tryOverdrive(state, sfx) {
  if (state.phase !== 'playing') return false;
  if (state.cores < PLAYER.overdriveCores || state.overdrive > 0) return false;
  state.cores = 0;
  state.overdrive = PLAYER.overdriveSeconds;
  state.shake = Math.max(state.shake, 4);
  burst(state, state.player.x, state.player.y, '#ffe95e', 30, 280);
  floatText(state, state.player.x, state.player.y - 30, 'OVERDRIVE!', '#ffe95e');
  if (sfx) sfx.overdrive();
  return true;
}
