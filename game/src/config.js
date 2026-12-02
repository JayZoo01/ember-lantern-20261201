// EMBER LANTERN — tuning, palette and the seeded random source.
// One job: every number the game balances on lives here, so a wave or a
// colour can be retuned without touching the game logic.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The night garden palette: deep indigo sky, warm amber light, teal accents.
export const PALETTE = {
  skyTop: '#0b1030',
  skyMid: '#1a2350',
  skyBottom: '#2c2a55',
  horizonGlow: '#57408a',
  moon: '#f5e9c8',
  moonGlow: 'rgba(245, 233, 200, 0.35)',
  lanternCore: '#ffd97a',
  lanternGlow: 'rgba(255, 190, 90, 0.55)',
  lanternFlame: '#ff9d3c',
  firefly: '#ffe98a',
  fireflyGlow: 'rgba(255, 233, 138, 0.5)',
  mothBody: '#3a3350',
  mothWing: '#6b5a8f',
  mothEye: '#ff5d7a',
  mothGlow: 'rgba(255, 93, 122, 0.35)',
  petal: 'rgba(255, 183, 197, 0.55)',
  grass: '#16283a',
  hillFar: '#1c2140',
  hillNear: '#121a2e',
  hudText: '#fdf3d0',
  hudDim: 'rgba(253, 243, 208, 0.62)',
  comboBar: '#ffb347',
  danger: '#ff5d7a',
  shield: '#7fe7ff',
  slow: '#b79bff',
  double: '#ffd94d',
};

export const CONFIG = {
  // Player lantern.
  playerRadius: 22,
  playerSpeed: 340,
  playerAccel: 2600,
  playerFriction: 6.5,
  invulnerableSeconds: 2.0,
  // Light pulse: the lantern's only attack. Banishes moths in a ring.
  pulseRadius: 150,
  pulseCooldownSeconds: 1.6,
  pulseBanishScore: 150,
  // Fireflies (points).
  orbBaseScore: 50,
  orbFallSpeed: 55,
  orbSway: 46,
  orbSpawnSeconds: 0.9,
  orbLifetimeSeconds: 9,
  // Combo: chained pickups inside the window raise the multiplier.
  comboWindowSeconds: 3.5,
  comboMax: 8,
  nearMissRadius: 74,
  nearMissScore: 40,
  // Lives and waves.
  startLives: 3,
  maxLives: 5,
  waveClearBonus: 250,
  waveBreakSeconds: 2.6,
  // Power-ups.
  powerupChancePerWave: 0.9,
  shieldSeconds: 12,
  doubleSeconds: 10,
  slowSeconds: 6,
  slowFactor: 0.45,
  // Feel.
  shakeOnHit: 14,
  shakeOnBanish: 5,
  shakeDecay: 26,
  // Scoring for the screenshot demo states.
  demoPlayScore: 2450,
  demoGameOverScore: 12480,
  demoGameOverWave: 7,
};

// Wave table: each wave grows the garden darker and busier. `kinds` lists the
// moth patterns that may appear from that wave on.
export function waveDefinition(wave) {
  const n = Math.max(1, Math.floor(wave));
  const kinds = ['drifter'];
  if (n >= 2) kinds.push('weaver');
  if (n >= 3) kinds.push('swooper');
  if (n >= 5) kinds.push('dasher');
  return {
    wave: n,
    mothCount: 6 + n * 3,
    spawnIntervalSeconds: Math.max(0.35, 1.15 - n * 0.07),
    mothSpeed: 62 + n * 9,
    mothSpeedSpread: 26,
    kinds,
    orbSpawnSeconds: Math.max(0.45, CONFIG.orbSpawnSeconds - n * 0.04),
    banner: waveBanner(n),
  };
}

export function waveBanner(wave) {
  const names = [
    'First Light',
    'Moth Hour',
    'Drifting Wings',
    'The Swarm Stirs',
    'Midnight Garden',
    'Lantern Storm',
    'Ember Tide',
    'The Long Night',
  ];
  const name = names[Math.min(wave - 1, names.length - 1)];
  return `WAVE ${wave} — ${name.toUpperCase()}`;
}

// mulberry32: a tiny deterministic random source. The game uses Math.random
// for live play and this one for the fixed screenshot scenes, so a demo
// frame is the same every time it loads.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distanceSquared(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
