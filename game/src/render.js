// EMBER LANTERN — everything the eye sees.
// One job: draw the night garden, its creatures, the HUD and every screen
// (title, wave banner, pause, game over) on the canvas. No game logic here:
// render reads the game state and paints it.

import { CONFIG, PALETTE, VIEW_WIDTH, VIEW_HEIGHT, clamp } from './config.js';
import { playerHasShield, playerHasDouble, playerIsSlowed } from './entities.js';

let skyGradient = null;
let hillGradient = null;

function getSkyGradient(ctx) {
  if (!skyGradient) {
    skyGradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    skyGradient.addColorStop(0, PALETTE.skyTop);
    skyGradient.addColorStop(0.55, PALETTE.skyMid);
    skyGradient.addColorStop(1, PALETTE.skyBottom);
  }
  return skyGradient;
}

function getHillGradient(ctx) {
  if (!hillGradient) {
    hillGradient = ctx.createLinearGradient(0, VIEW_HEIGHT - 190, 0, VIEW_HEIGHT);
    hillGradient.addColorStop(0, PALETTE.hillFar);
    hillGradient.addColorStop(1, PALETTE.hillNear);
  }
  return hillGradient;
}

// Deterministic stars and petals, seeded once so the garden does not
// shimmer differently every frame.
const STARS = Array.from({ length: 90 }, (_, i) => ({
  x: ((i * 137.5) % VIEW_WIDTH) + 8,
  y: ((i * 89.3) % 300) + 6,
  r: 0.6 + ((i * 7) % 10) / 9,
  phase: (i * 0.7) % (Math.PI * 2),
}));
const PETALS = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 211.7) % VIEW_WIDTH,
  y: (i * 167.3) % VIEW_HEIGHT,
  size: 3 + ((i * 5) % 7),
  speed: 9 + ((i * 3) % 14),
  sway: 0.6 + ((i % 5) * 0.25),
  phase: (i * 1.3) % (Math.PI * 2),
}));

export function drawBackground(ctx, time, slowMo) {
  ctx.fillStyle = getSkyGradient(ctx);
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Stars, gently twinkling.
  for (const star of STARS) {
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + star.phase));
    ctx.globalAlpha = tw * 0.9;
    ctx.fillStyle = '#fff8dd';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The moon, high and warm.
  const moonX = VIEW_WIDTH - 170;
  const moonY = 96;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 120);
  moonGlow.addColorStop(0, PALETTE.moonGlow);
  moonGlow.addColorStop(1, 'rgba(245, 233, 200, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214, 196, 150, 0.5)';
  ctx.beginPath();
  ctx.arc(moonX - 12, moonY - 8, 9, 0, Math.PI * 2);
  ctx.arc(moonX + 14, moonY + 10, 6, 0, Math.PI * 2);
  ctx.fill();

  // Distant hills and a line of pine silhouettes.
  ctx.fillStyle = getHillGradient(ctx);
  ctx.beginPath();
  ctx.moveTo(0, VIEW_HEIGHT);
  ctx.lineTo(0, VIEW_HEIGHT - 120);
  ctx.quadraticCurveTo(320, VIEW_HEIGHT - 210, 640, VIEW_HEIGHT - 130);
  ctx.quadraticCurveTo(980, VIEW_HEIGHT - 190, VIEW_WIDTH, VIEW_HEIGHT - 110);
  ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, VIEW_HEIGHT - 46, VIEW_WIDTH, 46);
  drawPines(ctx);

  // Drifting petals, slower when slow-time is on.
  const petalSpeed = slowMo ? 0.45 : 1;
  for (const petal of PETALS) {
    const px = (petal.x + Math.sin(time * petal.sway + petal.phase) * 26 + VIEW_WIDTH) % VIEW_WIDTH;
    const py = (petal.y + time * petal.speed * petalSpeed) % VIEW_HEIGHT;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.sin(time + petal.phase) * 0.9);
    ctx.fillStyle = PETAL_FILL;
    ctx.beginPath();
    ctx.ellipse(0, 0, petal.size, petal.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  void slowMo;
}

const PETAL_FILL = PALETTE.petal;

function drawPines(ctx) {
  ctx.fillStyle = '#0d1526';
  for (let i = 0; i < 14; i += 1) {
    const x = 30 + i * 92 + ((i * 37) % 40);
    const h = 34 + ((i * 29) % 42);
    const base = VIEW_HEIGHT - 46;
    ctx.beginPath();
    ctx.moveTo(x, base - h);
    ctx.lineTo(x - 16, base);
    ctx.lineTo(x + 16, base);
    ctx.closePath();
    ctx.fill();
  }
}

// --- Creatures ------------------------------------------------------------

export function drawPlayer(ctx, player, now, time) {
  const blink = now < player.invulnerableUntil && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  const glow = ctx.createRadialGradient(
    player.x, player.y, 4,
    player.x, player.y, 86,
  );
  glow.addColorStop(0, PALETTE.lanternGlow);
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 86, 0, Math.PI * 2);
  ctx.fill();

  // Paper lantern body.
  const flicker = 1 + Math.sin(player.flamePhase) * 0.04;
  ctx.translate(player.x, player.y);
  ctx.scale(flicker, 1 / flicker);
  const body = ctx.createLinearGradient(0, -24, 0, 24);
  body.addColorStop(0, '#ffe9ad');
  body.addColorStop(0.5, PALETTE.lanternCore);
  body.addColorStop(1, '#f7a94b');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(146, 74, 20, 0.55)';
  ctx.lineWidth = 1.5;
  for (const offset of [-12, 0, 12]) {
    ctx.beginPath();
    ctx.ellipse(0, offset * 0.4, 23 - Math.abs(offset) * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Cap and tassel.
  ctx.fillStyle = '#8a4b1d';
  ctx.fillRect(-9, -27, 18, 6);
  ctx.fillStyle = '#ff5d7a';
  ctx.beginPath();
  ctx.moveTo(-3, 24);
  ctx.lineTo(3, 24);
  ctx.lineTo(0, 38 + Math.sin(player.flamePhase * 1.3) * 3);
  ctx.closePath();
  ctx.fill();
  // The little flame face: two warm eyes and a smile.
  ctx.fillStyle = '#7a3a10';
  ctx.beginPath();
  ctx.arc(-8, -3, 2.6, 0, Math.PI * 2);
  ctx.arc(8, -3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a3a10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 4, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // Shield ring.
  if (playerHasShield(player, now)) {
    ctx.save();
    ctx.strokeStyle = PALETTE.shield;
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Expanding pulse ring.
  if (player.pulseRing > 0) {
    const progress = 1 - player.pulseRing;
    const radius = 30 + progress * CONFIG.pulseRadius;
    ctx.save();
    ctx.globalAlpha = player.pulseRing * 0.9;
    ctx.strokeStyle = '#ffe9ad';
    ctx.lineWidth = 5 * player.pulseRing + 1;
    ctx.beginPath();
    ctx.arc(player.pulseRingX, player.pulseRingY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawMoth(ctx, moth, time) {
  const flap = Math.sin(moth.phase) * 0.9;
  ctx.save();
  ctx.translate(moth.x, moth.y);
  const angle = Math.atan2(moth.vy, moth.vx);
  if (Math.abs(moth.vx) + Math.abs(moth.vy) > 12) ctx.rotate(angle + Math.PI / 2);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
  glow.addColorStop(0, PALETTE.mothGlow);
  glow.addColorStop(1, 'rgba(255, 93, 122, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  const wingColor = moth.kind === 'dasher' ? '#8f7fc0' : moth.kind === 'swooper' ? '#7a5aa8' : PALETTE.mothWing;
  // Wings.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * flap * 0.55);
    ctx.fillStyle = wingColor;
    ctx.beginPath();
    ctx.ellipse(side * 16, -4, 17, 9, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 233, 240, 0.25)';
    ctx.beginPath();
    ctx.ellipse(side * 18, -6, 7, 3.5, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Fuzzy body.
  ctx.fillStyle = PALETTE.mothBody;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Antennae.
  ctx.strokeStyle = '#4a4266';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-3, -13);
  ctx.quadraticCurveTo(-8, -22, -12, -24);
  ctx.moveTo(3, -13);
  ctx.quadraticCurveTo(8, -22, 12, -24);
  ctx.stroke();
  // Glowing eyes — the nearest threat, kept high-contrast.
  ctx.fillStyle = PALETTE.mothEye;
  ctx.beginPath();
  ctx.arc(-4, -8, 2.8, 0, Math.PI * 2);
  ctx.arc(4, -8, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOrb(ctx, orb, time) {
  const pulse = 0.75 + 0.25 * Math.sin(orb.twinkle);
  const glow = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, 34 * pulse);
  glow.addColorStop(0, PALETTE.fireflyGlow);
  glow.addColorStop(1, 'rgba(255, 233, 138, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, 34 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.firefly;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.radius * 0.62 * pulse + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  ctx.arc(orb.x - 2, orb.y - 2, 3, 0, Math.PI * 2);
  ctx.fill();
  // Fading edge as its light dies.
  if (orb.life < 2) {
    ctx.globalAlpha = clamp(orb.life / 2, 0.15, 1);
    ctx.strokeStyle = 'rgba(255, 233, 138, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

const POWERUP_STYLE = {
  shield: { color: PALETTE.shield, label: 'SHIELD', glyph: '◈' },
  double: { color: PALETTE.double, label: 'DOUBLE LIGHT', glyph: '✦' },
  slow: { color: PALETTE.slow, label: 'SLOW TIME', glyph: '❄' },
};

export function drawPowerup(ctx, powerup, time) {
  const style = POWERUP_STYLE[powerup.kind];
  const bob = Math.sin(powerup.phase) * 4;
  const blink = powerup.life < 2 && Math.floor(time * 6) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.4;
  const glow = ctx.createRadialGradient(
    powerup.x, powerup.y + bob, 2,
    powerup.x, powerup.y + bob, 44,
  );
  glow.addColorStop(0, style.color + '66');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(powerup.x, powerup.y + bob, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10, 14, 40, 0.85)';
  ctx.strokeStyle = style.color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(powerup.x, powerup.y + bob, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = style.color;
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(style.glyph, powerup.x, powerup.y + bob + 1);
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.fillText(style.label, powerup.x, powerup.y + bob + 32);
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawFloatingTexts(ctx, texts) {
  for (const t of texts) {
    ctx.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
    ctx.fillStyle = t.color;
    ctx.font = `bold ${t.size}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

// --- HUD ------------------------------------------------------------------

function drawLanternIcon(ctx, x, y, scale, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (!lit) ctx.globalAlpha = 0.22;
  const body = ctx.createLinearGradient(0, -13, 0, 13);
  body.addColorStop(0, '#ffe9ad');
  body.addColorStop(0.5, PALETTE.lanternCore);
  body.addColorStop(1, '#f7a94b');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a4b1d';
  ctx.fillRect(-5, -15, 10, 3.5);
  ctx.fillStyle = '#ff5d7a';
  ctx.beginPath();
  ctx.moveTo(-2, 12);
  ctx.lineTo(2, 12);
  ctx.lineTo(0, 19);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawHUD(ctx, state) {
  const { score, lives, wave, combo, comboTimer, best } = state;
  ctx.textBaseline = 'alphabetic';

  // Top bar: a soft dark band so the score reads at a glance.
  ctx.fillStyle = 'rgba(8, 10, 30, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, 74);

  // Wave, top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('WAVE', 28, 26);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.fillText(String(wave), 28, 58);

  // Score, top-center — the biggest number on the screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('S C O R E', VIEW_WIDTH / 2, 26);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 38px "Trebuchet MS", sans-serif';
  ctx.fillText(score.toLocaleString('en-US'), VIEW_WIDTH / 2, 60);

  // Combo meter under the score.
  if (combo > 1) {
    const width = 170;
    const frac = clamp(comboTimer / CONFIG.comboWindowSeconds, 0, 1);
    ctx.fillStyle = 'rgba(253, 243, 208, 0.18)';
    ctx.fillRect(VIEW_WIDTH / 2 - width / 2, 66, width, 6);
    ctx.fillStyle = PALETTE.comboBar;
    ctx.fillRect(VIEW_WIDTH / 2 - width / 2, 66, width * frac, 6);
    ctx.fillStyle = PALETTE.comboBar;
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText(`COMBO ×${combo}`, VIEW_WIDTH / 2, 92);
  }

  // Lives as lantern icons, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('LIVES', VIEW_WIDTH - 28, 26);
  for (let i = 0; i < CONFIG.maxLives; i += 1) {
    drawLanternIcon(ctx, VIEW_WIDTH - 40 - i * 34, 48, 1, i < lives);
  }

  // Best score, small, under the lives.
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillText(`BEST ${best.toLocaleString('en-US')}`, VIEW_WIDTH - 28, 92);

  // Active power-up timers, bottom-left.
  let slot = 0;
  for (const [label, until, color] of state.activeEffects) {
    const left = Math.max(0, until - state.now);
    const y = VIEW_HEIGHT - 24 - slot * 26;
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.fillText(`${label} ${left.toFixed(0)}s`, 24, y);
    slot += 1;
  }

  // Pulse cooldown, bottom-center.
  if (state.pulseReady < 1) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(253, 243, 208, 0.35)';
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('LIGHT PULSE RECHARGING…', VIEW_WIDTH / 2, VIEW_HEIGHT - 20);
  } else if (state.mode === 'playing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(253, 243, 208, 0.55)';
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('SPACE / CLICK — LIGHT PULSE  ·  P — PAUSE  ·  M — MUTE', VIEW_WIDTH / 2, VIEW_HEIGHT - 20);
  }
}

// --- Screens ---------------------------------------------------------------

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(6, 8, 26, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

function bigTitle(ctx, text, y, size, color) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
  ctx.fillText(text, VIEW_WIDTH / 2, y);
}

export function drawTitleScreen(ctx, state, time) {
  dimScreen(ctx, 0.45);
  const bob = Math.sin(time * 1.4) * 8;
  // A hero lantern, large and glowing, above the title.
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2, 168 + bob);
  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 150);
  glow.addColorStop(0, PALETTE.lanternGlow);
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 150, 0, Math.PI * 2);
  ctx.fill();
  drawLanternIcon(ctx, 0, 0, 3.4, true);
  ctx.restore();

  bigTitle(ctx, 'EMBER LANTERN', 330, 74, PALETTE.hudText);
  ctx.fillStyle = PALETTE.comboBar;
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A NIGHT-GARDEN ARCADE GAME', VIEW_WIDTH / 2, 368);

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '20px "Trebuchet MS", sans-serif';
  ctx.fillText('Guide your little lantern through the dark garden.', VIEW_WIDTH / 2, 424);
  ctx.fillText('Gather fireflies to build a combo — dodge the shadow moths,', VIEW_WIDTH / 2, 452);
  ctx.fillText('or banish them with a burst of light. Near misses pay extra.', VIEW_WIDTH / 2, 480);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
  ctx.fillText('WASD / ARROWS or HOLD MOUSE — MOVE      SPACE / CLICK — LIGHT PULSE', VIEW_WIDTH / 2, 534);
  ctx.fillText('P — PAUSE      M — MUTE      R — RESTART', VIEW_WIDTH / 2, 562);

  const blink = Math.floor(time * 1.6) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.lanternCore;
    ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW_WIDTH / 2, 626);
  }
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.fillText(`BEST SCORE  ${state.best.toLocaleString('en-US')}`, VIEW_WIDTH / 2, 668);
  }
}

export function drawWaveBanner(ctx, text, progress) {
  // Slides in, holds, slides out; progress runs 0..1 across the break.
  const slideIn = clamp(progress / 0.18, 0, 1);
  const slideOut = clamp((1 - progress) / 0.18, 0, 1);
  const alpha = Math.min(slideIn, slideOut);
  const x = VIEW_WIDTH / 2 + (1 - slideIn) * 260;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(8, 10, 30, 0.72)';
  ctx.fillRect(0, 300, VIEW_WIDTH, 96);
  ctx.fillStyle = PALETTE.comboBar;
  ctx.fillRect(0, 300, VIEW_WIDTH, 3);
  ctx.fillRect(0, 393, VIEW_WIDTH, 3);
  bigTitle(ctx, text, 362, 46, PALETTE.hudText);
  ctx.restore();
}

export function drawPausedScreen(ctx) {
  dimScreen(ctx, 0.6);
  bigTitle(ctx, 'PAUSED', 330, 64, PALETTE.hudText);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press P to keep playing', VIEW_WIDTH / 2, 384);
}

export function drawGameOverScreen(ctx, state, time) {
  dimScreen(ctx, 0.62);
  bigTitle(ctx, 'GAME OVER', 218, 72, PALETTE.danger);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE LANTERN’S LIGHT FADES…', VIEW_WIDTH / 2, 268);

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText('F I N A L   S C O R E', VIEW_WIDTH / 2, 336);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 76px "Trebuchet MS", sans-serif';
  ctx.fillText(state.score.toLocaleString('en-US'), VIEW_WIDTH / 2, 420);

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText(`WAVE REACHED  ${state.wave}`, VIEW_WIDTH / 2, 474);
  ctx.fillText(
    `BEST  ${state.best.toLocaleString('en-US')}${state.isNewBest ? '  —  NEW BEST!' : ''}`,
    VIEW_WIDTH / 2,
    508,
  );
  if (state.isNewBest) {
    ctx.fillStyle = PALETTE.comboBar;
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
    ctx.fillText('★ A NEW BEST — THE GARDEN REMEMBERS ★', VIEW_WIDTH / 2, 544);
  }

  const blink = Math.floor(time * 1.6) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.lanternCore;
    ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW_WIDTH / 2, 614);
  }
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText('ENTER — TITLE SCREEN', VIEW_WIDTH / 2, 652);
}
