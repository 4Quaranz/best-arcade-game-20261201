// Neon Harvest — tuning constants. One job: every number the game balances on.
export const VIEW_W = 960;
export const VIEW_H = 600;
export const DEFAULT_SEED = 20261201;

export const PLAYER = {
  radius: 13,
  speed: 340,
  fireInterval: 0.14,
  bulletSpeed: 640,
  bulletRadius: 4,
  maxLives: 3,
  invulnSeconds: 2.0,
  overdriveSeconds: 5,
  overdriveCores: 8,
  magnetRadius: 96,
  collectRadius: 24,
};

export const COMBO_WINDOW = 3.0;
export const COMBO_MAX = 5;

export const COLORS = {
  bgTop: '#070a1d',
  bgBottom: '#04050d',
  grid: 'rgba(64, 110, 220, 0.07)',
  player: '#35e0ff',
  playerCore: '#eafcff',
  bullet: '#ffe95e',
  mote: '#35e0ff',
  shard: '#ff4fd8',
  splitter: '#ffb020',
  hex: '#9d6bff',
  dasher: '#ff4d5e',
  core: '#7dffb0',
  shield: '#6bd8ff',
  rapid: '#ffe95e',
  spread: '#ff9de2',
  text: '#eaf2ff',
  dim: '#8fa3cc',
};

// Enemy kinds: hp, speed range, score, radius, colour, first wave they appear in.
export const ENEMIES = {
  mote:     { hp: 1, speed: [55, 95],  score: 10, radius: 11, color: COLORS.mote,     minWave: 1 },
  shard:    { hp: 2, speed: [70, 115], score: 25, radius: 14, color: COLORS.shard,    minWave: 2 },
  splitter: { hp: 3, speed: [42, 60],  score: 40, radius: 20, color: COLORS.splitter, minWave: 3 },
  hex:      { hp: 4, speed: [36, 52],  score: 50, radius: 18, color: COLORS.hex,      minWave: 4 },
  dasher:   { hp: 2, speed: [55, 75],  score: 60, radius: 13, color: COLORS.dasher,   minWave: 6 },
};

export const ENEMY_ORDER = ['mote', 'shard', 'splitter', 'hex', 'dasher'];

export function waveSize(wave) {
  return 6 + 3 * wave;
}

export function waveClearBonus(wave) {
  return 100 + 50 * wave;
}

// Seconds between spawns inside a wave; waves get denser as they go on.
export function spawnGap(wave) {
  return Math.max(0.32, 1.05 - 0.06 * wave);
}

// Pick a kind for this wave: early waves are motes, later waves mix everything unlocked.
export function pickKind(rng, wave) {
  const unlocked = ENEMY_ORDER.filter((k) => ENEMIES[k].minWave <= wave);
  const weights = unlocked.map((k) => {
    if (k === 'mote') return Math.max(1, 7 - wave);
    if (k === 'shard') return 4;
    if (k === 'splitter') return 2.5;
    if (k === 'hex') return 2;
    return 1.5; // dasher
  });
  let total = 0;
  for (const w of weights) total += w;
  let roll = rng() * total;
  for (let i = 0; i < unlocked.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return unlocked[i];
  }
  return unlocked[unlocked.length - 1];
}
