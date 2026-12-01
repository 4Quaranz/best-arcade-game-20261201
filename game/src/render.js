// Neon Harvest — everything the eye sees. One job: draw one frame of the
// state (world, ships, HUD, banners, title / pause / game-over screens).
import { VIEW_W, VIEW_H, PLAYER, COLORS } from './config.js';

function heart(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 10, s / 10);
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.bezierCurveTo(-6, -3, -11, 2, -5, 8);
  ctx.bezierCurveTo(-2, 10, 0, 11, 0, 11);
  ctx.bezierCurveTo(0, 11, 2, 10, 5, 8);
  ctx.bezierCurveTo(11, 2, 6, -3, 0, 3);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function poly(ctx, x, y, r, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, COLORS.bgTop);
  g.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const n of state.nebulas) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, `rgba(${n.hue}, 0.10)`);
    rg.addColorStop(1, `rgba(${n.hue}, 0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  // Faint drift grid.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const off = (state.time * 12) % 48;
  ctx.beginPath();
  for (let x = -48 + off; x <= VIEW_W; x += 48) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIEW_H);
  }
  for (let y = -48 + off; y <= VIEW_H; y += 48) {
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
  }
  ctx.stroke();
  for (const s of state.stars) {
    const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.layer === 2 ? '#cfe9ff' : '#8fa3cc';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, state) {
  const p = state.player;
  if (state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0 && state.phase === 'playing') return; // blink
  // Engine trail.
  for (const t of p.trail) {
    ctx.globalAlpha = (t.life / 0.22) * 0.5;
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  if (state.overdrive > 0) {
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(state.time * 20);
    ctx.strokeStyle = '#ffe95e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Little harvester skiff: arrow hull, cockpit, twin prongs.
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.playerCore;
  ctx.beginPath();
  ctx.arc(3, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.player;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(-14, -13);
  ctx.moveTo(-8, 8);
  ctx.lineTo(-14, 13);
  ctx.stroke();
  ctx.restore();
  if (state.shield > 0) {
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(state.time * 6);
    ctx.strokeStyle = COLORS.shield;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawEnemies(ctx, state) {
  for (const e of state.enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.fillStyle = e.color;
    ctx.strokeStyle = e.color;
    if (e.kind === 'mote') {
      poly(ctx, 0, 0, e.radius, 3, e.t * 1.5);
      ctx.fill();
    } else if (e.kind === 'shard') {
      ctx.rotate(Math.PI / 4 + Math.sin(e.t * 2) * 0.2);
      ctx.fillRect(-e.radius * 0.7, -e.radius * 0.7, e.radius * 1.4, e.radius * 1.4);
    } else if (e.kind === 'splitter') {
      ctx.rotate(e.t * 0.8);
      ctx.strokeRect(-e.radius * 0.75, -e.radius * 0.75, e.radius * 1.5, e.radius * 1.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'hex') {
      poly(ctx, 0, 0, e.radius, 6, e.t * 0.6);
      ctx.fill();
      ctx.fillStyle = '#0b1030';
      poly(ctx, 0, 0, e.radius * 0.45, 6, -e.t * 0.6);
      ctx.fill();
    } else if (e.kind === 'dasher') {
      if (e.state === 'telegraph') {
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(state.time * 24);
      }
      poly(ctx, 0, 0, e.radius, 4, e.t * 3);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // HP pips for tough enemies.
    if (e.maxHp > 2 && e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(234, 242, 255, 0.75)';
      const w = e.radius * 1.6;
      ctx.fillRect(-w / 2, -e.radius - 9, w * (e.hp / e.maxHp), 3);
    }
    ctx.restore();
  }
}

function drawPickups(ctx, state) {
  for (const pk of state.pickups) {
    const bob = Math.sin(pk.t * 4) * 2;
    ctx.save();
    ctx.translate(pk.x, pk.y + bob);
    if (pk.kind === 'core') {
      ctx.rotate(pk.t * 2);
      ctx.fillStyle = COLORS.core;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = '#eafff1';
      ctx.fillRect(-2, -2, 4, 4);
    } else {
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = pk.kind === 'shield' ? COLORS.shield : pk.kind === 'rapid' ? COLORS.rapid : COLORS.spread;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#eaf2ff';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pk.kind === 'shield' ? 'S' : pk.kind === 'rapid' ? 'R' : 'W', 0, 0.5);
    }
    ctx.restore();
  }
}

function drawBullets(ctx, state) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of state.bullets) {
    ctx.fillStyle = COLORS.bullet;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe0';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of state.enemyBullets) {
    ctx.fillStyle = '#ff4d5e';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.font = 'bold 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state) {
  // Score — big, top centre.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 30px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW_W / 2, 40);
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('S C O R E', VIEW_W / 2, 56);
  if (state.combo >= 2 && state.phase !== 'over') {
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillStyle = '#ffe95e';
    ctx.fillText(`COMBO x${state.combo}`, VIEW_W / 2, 78);
  }
  // Lives — hearts, top left corner.
  ctx.textAlign = 'left';
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('LIVES', 18, 26);
  for (let i = 0; i < PLAYER.maxLives; i++) {
    heart(ctx, 30 + i * 28, 44, 11, i < state.lives ? '#ff5d7a' : 'rgba(143, 163, 204, 0.25)');
  }
  if (state.shield > 0 && state.phase !== 'over') {
    ctx.fillStyle = COLORS.shield;
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.fillText(`SHIELD ${Math.ceil(state.shield)}s`, 18, 72);
  }
  // Wave — top right corner.
  ctx.textAlign = 'right';
  ctx.font = 'bold 22px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`WAVE ${Math.max(1, state.wave)}`, VIEW_W - 18, 38);
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.dim;
  const left = state.enemies.length + state.spawnQueue;
  ctx.fillText(state.phase === 'playing' ? `HOSTILES ${left}` : `BEST ${state.best}`, VIEW_W - 18, 56);
  // Overdrive meter — bottom left.
  ctx.textAlign = 'left';
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(state.overdrive > 0 ? `OVERDRIVE ${state.overdrive.toFixed(1)}s` : 'OVERDRIVE — SHIFT WHEN FULL', 18, VIEW_H - 34);
  const mw = 150;
  ctx.fillStyle = 'rgba(143, 163, 204, 0.25)';
  ctx.fillRect(18, VIEW_H - 28, mw, 8);
  ctx.fillStyle = state.overdrive > 0 ? '#ffe95e' : '#7dffb0';
  ctx.fillRect(18, VIEW_H - 28, mw * (state.overdrive > 0 ? state.overdrive / PLAYER.overdriveSeconds : state.cores / PLAYER.overdriveCores), 8);
  for (let i = 1; i < PLAYER.overdriveCores; i++) {
    ctx.fillStyle = '#04050d';
    ctx.fillRect(18 + (mw / PLAYER.overdriveCores) * i - 1, VIEW_H - 28, 2, 8);
  }
  // Active power-ups — bottom right.
  ctx.textAlign = 'right';
  let py = VIEW_H - 34;
  ctx.font = 'bold 12px "Segoe UI", sans-serif';
  if (state.rapid > 0) { ctx.fillStyle = COLORS.rapid; ctx.fillText(`RAPID ${Math.ceil(state.rapid)}s`, VIEW_W - 18, py); py -= 18; }
  if (state.spread > 0) { ctx.fillStyle = COLORS.spread; ctx.fillText(`SPREAD ${Math.ceil(state.spread)}s`, VIEW_W - 18, py); py -= 18; }
  // Mute hint.
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(143, 163, 204, 0.6)';
  ctx.fillText('M mute · P pause', VIEW_W - 18, VIEW_H - 14);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const b = state.banner;
  const a = b.t < 0.25 ? b.t / 0.25 : b.t > b.dur - 0.4 ? Math.max(0, (b.dur - b.t) / 0.4) : 1;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(b.text, VIEW_W / 2, VIEW_H / 2 - 60);
  ctx.font = '15px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(b.sub, VIEW_W / 2, VIEW_H / 2 - 32);
  ctx.restore();
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(4, 5, 13, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitle(ctx, state) {
  overlay(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px "Segoe UI", sans-serif';
  ctx.fillStyle = '#35e0ff';
  ctx.fillText('NEON HARVEST', VIEW_W / 2, 168);
  ctx.font = '16px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Salvage the drift. Dodge the swarm. Fill the overdrive.', VIEW_W / 2, 200);
  const lines = [
    ['WASD / ARROWS', 'fly your skiff'],
    ['MOUSE + CLICK / SPACE', 'aim and fire'],
    ['CORES', 'salvage for points — 8 fill the overdrive'],
    ['SHIFT', 'trigger overdrive when the meter is full'],
    ['P / M', 'pause / mute'],
  ];
  ctx.font = '14px "Segoe UI", sans-serif';
  let y = 258;
  for (const [k, v] of lines) {
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(k, VIEW_W / 2 - 12, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(v, VIEW_W / 2 + 12, y);
    y += 28;
  }
  ctx.font = 'bold 20px "Segoe UI", sans-serif';
  ctx.fillStyle = '#ffe95e';
  const blink = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK OR PRESS ENTER TO START', VIEW_W / 2, 448);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`BEST ${state.best}`, VIEW_W / 2, 480);
  }
}

function drawPaused(ctx) {
  overlay(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.font = '15px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 24);
}

function drawGameOver(ctx, state) {
  overlay(ctx, 0.68);
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px "Segoe UI", sans-serif';
  ctx.fillStyle = '#ff4d5e';
  ctx.fillText('GAME OVER', VIEW_W / 2, 178);
  ctx.font = '15px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`The swarm takes the drift — you reached wave ${Math.max(1, state.wave)} with ${state.kills} kills.`, VIEW_W / 2, 210);
  ctx.font = '13px "Segoe UI", sans-serif';
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 268);
  ctx.font = 'bold 58px "Segoe UI", sans-serif';
  ctx.fillStyle = '#ffe95e';
  ctx.fillText(String(state.score), VIEW_W / 2, 332);
  ctx.font = '15px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`BEST ${state.best}`, VIEW_W / 2, 366);
  const blink = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 19px "Segoe UI", sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW_W / 2, 428);
  ctx.globalAlpha = 1;
}

export function draw(ctx, state) {
  ctx.save();
  if (state.shake > 0.3) {
    ctx.translate((state.rng() - 0.5) * state.shake, (state.rng() - 0.5) * state.shake);
  }
  drawBackground(ctx, state);
  drawPickups(ctx, state);
  drawEnemies(ctx, state);
  drawBullets(ctx, state);
  if (state.phase !== 'over') drawPlayer(ctx, state);
  drawParticles(ctx, state);
  if (state.phase === 'playing' || state.phase === 'paused' || state.phase === 'over') drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx);
  if (state.phase === 'over') drawGameOver(ctx, state);
  ctx.restore();
}
