// EMBER LANTERN — the things that live in the garden.
// One job: create, move and retire the player lantern, shadow moths,
// fireflies, power-ups and particles. Collisions and scoring live in game.js.

import { CONFIG, VIEW_WIDTH, VIEW_HEIGHT, clamp } from './config.js';

export function createPlayer() {
  return {
    x: VIEW_WIDTH / 2,
    y: VIEW_HEIGHT - 150,
    vx: 0,
    vy: 0,
    radius: CONFIG.playerRadius,
    angle: -Math.PI / 2,
    flamePhase: Math.random() * Math.PI * 2,
    trailTimer: 0,
    invulnerableUntil: 0,
    shieldUntil: 0,
    doubleUntil: 0,
    slowUntil: 0,
    pulseCooldownUntil: 0,
    pulseRing: 0, // 0 = no ring showing; 1..0 = ring expanding and fading
    pulseRingX: 0,
    pulseRingY: 0,
  };
}

export function playerHasShield(player, now) {
  return now < player.shieldUntil;
}

export function playerHasDouble(player, now) {
  return now < player.doubleUntil;
}

export function playerIsSlowed(player, now) {
  return now < player.slowUntil;
}

// Move the lantern: keyboard acceleration, or glide toward the mouse when
// the mouse has moved recently and no key is held. Same-frame response.
export function updatePlayer(player, input, dt, now, time) {
  const move = input.moveVector();
  if (input.hasMoveInput()) {
    player.vx += move.x * CONFIG.playerAccel * dt;
    player.vy += move.y * CONFIG.playerAccel * dt;
  } else if (input.mouseInside && input.mouseDown) {
    const dx = input.mouseX - player.x;
    const dy = input.mouseY - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 6) {
      const pull = Math.min(1, dist / 90);
      player.vx += (dx / dist) * CONFIG.playerAccel * pull * dt;
      player.vy += (dy / dist) * CONFIG.playerAccel * pull * dt;
    }
  }
  const friction = Math.exp(-CONFIG.playerFriction * dt);
  player.vx *= friction;
  player.vy *= friction;
  const speed = Math.hypot(player.vx, player.vy);
  const maxSpeed = CONFIG.playerSpeed;
  if (speed > maxSpeed) {
    player.vx = (player.vx / speed) * maxSpeed;
    player.vy = (player.vy / speed) * maxSpeed;
  }
  player.x = clamp(player.x + player.vx * dt, player.radius + 6, VIEW_WIDTH - player.radius - 6);
  player.y = clamp(player.y + player.vy * dt, 96, VIEW_HEIGHT - player.radius - 6);
  if (speed > 24) player.angle = Math.atan2(player.vy, player.vx);
  player.flamePhase += dt * 7;
  if (player.pulseRing > 0) player.pulseRing = Math.max(0, player.pulseRing - dt * 2.4);
  player.trailTimer -= dt;
  return player.trailTimer <= 0;
}

export function resetPlayerTrailTimer(player) {
  player.trailTimer = 0.045;
}

// --- Shadow moths ---------------------------------------------------------

const MOTH_KINDS = {
  drifter: { radius: 20, score: 150, wing: 1.0, hue: 0 },
  weaver: { radius: 18, score: 200, wing: 1.25, hue: 1 },
  swooper: { radius: 22, score: 250, wing: 1.1, hue: 2 },
  dasher: { radius: 16, score: 300, wing: 1.5, hue: 3 },
};

export function spawnMoth(kind, wave, rng, speedBase) {
  const def = MOTH_KINDS[kind] || MOTH_KINDS.drifter;
  const side = Math.floor(rng() * 4);
  let x;
  let y;
  if (side === 0) {
    x = 40 + rng() * (VIEW_WIDTH - 80);
    y = -30;
  } else if (side === 1) {
    x = -30;
    y = 120 + rng() * (VIEW_HEIGHT - 220);
  } else if (side === 2) {
    x = VIEW_WIDTH + 30;
    y = 120 + rng() * (VIEW_HEIGHT - 220);
  } else {
    x = 40 + rng() * (VIEW_WIDTH - 80);
    y = VIEW_HEIGHT + 30;
  }
  const speed = speedBase * (0.85 + rng() * 0.5);
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: def.radius,
    score: def.score,
    wing: def.wing,
    hue: def.hue,
    speed,
    baseSpeed: speed,
    phase: rng() * Math.PI * 2,
    state: 'enter',
    stateTimer: 0.4 + rng() * 0.8,
    diveX: 0,
    diveY: 0,
    nearMissed: false,
    dead: false,
    age: 0,
  };
}

// Steer one moth for a frame. `player` is the lantern; `slowFactor` is 1
// normally and CONFIG.slowFactor while slow-time is active.
export function updateMoth(moth, player, dt, time, slowFactor) {
  moth.age += dt;
  moth.phase += dt * 6;
  const speed = moth.baseSpeed * slowFactor;
  if (moth.kind === 'drifter') {
    // Lazy diagonal drift with a slow weave.
    if (moth.state === 'enter') {
      moth.stateTimer -= dt;
      const tx = VIEW_WIDTH / 2 + Math.sin(moth.phase * 0.3) * 300;
      const ty = VIEW_HEIGHT / 2;
      steerToward(moth, tx, ty, speed * 0.6, dt);
      if (moth.stateTimer <= 0) moth.state = 'drift';
    } else {
      moth.vx += Math.sin(moth.phase) * 26 * dt;
      moth.vy += 14 * dt;
      moth.x += moth.vx * dt;
      moth.y += moth.vy * dt;
    }
  } else if (moth.kind === 'weaver') {
    // Sine-wave patrol across the garden.
    moth.x += (moth.vx || (moth.x < VIEW_WIDTH / 2 ? speed : -speed)) * dt;
    if (moth.vx === 0) moth.vx = moth.x < VIEW_WIDTH / 2 ? speed : -speed;
    moth.y += Math.sin(moth.phase * 1.4) * 60 * dt;
    moth.y += 10 * dt;
    if (moth.x < 30 || moth.x > VIEW_WIDTH - 30) moth.vx = -moth.vx;
  } else if (moth.kind === 'swooper') {
    if (moth.state === 'enter' || moth.state === 'hover') {
      moth.stateTimer -= dt;
      steerToward(moth, player.x, player.y - 180, speed * 0.5, dt);
      if (moth.stateTimer <= 0) {
        moth.state = 'dive';
        moth.diveX = player.x;
        moth.diveY = player.y;
        moth.stateTimer = 0.9;
      }
    } else if (moth.state === 'dive') {
      moth.stateTimer -= dt;
      steerToward(moth, moth.diveX, moth.diveY, speed * 2.4, dt);
      if (moth.stateTimer <= 0) {
        moth.state = 'hover';
        moth.stateTimer = 0.9 + Math.random() * 0.9;
      }
    }
  } else {
    // dasher: fast straight dashes, pausing between them.
    if (moth.state === 'enter' || moth.state === 'hover') {
      moth.stateTimer -= dt;
      moth.vx *= 0.94;
      moth.vy *= 0.94;
      moth.x += moth.vx * dt;
      moth.y += moth.vy * dt;
      if (moth.stateTimer <= 0) {
        moth.state = 'dive';
        const angle = Math.atan2(player.y - moth.y, player.x - moth.x);
        moth.vx = Math.cos(angle) * speed * 3.1;
        moth.vy = Math.sin(angle) * speed * 3.1;
        moth.stateTimer = 0.45;
      }
    } else {
      moth.stateTimer -= dt;
      moth.x += moth.vx * dt;
      moth.y += moth.vy * dt;
      if (moth.stateTimer <= 0) {
        moth.state = 'hover';
        moth.stateTimer = 0.7 + Math.random() * 0.8;
      }
    }
  }
  // Moths that drift off the bottom re-enter from the top; off the sides
  // they wrap, so the garden always feels full.
  if (moth.y > VIEW_HEIGHT + 50) {
    moth.y = -30;
    moth.x = 60 + Math.random() * (VIEW_WIDTH - 120);
  }
  if (moth.x < -60) moth.x = VIEW_WIDTH + 50;
  if (moth.x > VIEW_WIDTH + 60) moth.x = -50;
  return moth;
}

function steerToward(moth, tx, ty, speed, dt) {
  const dx = tx - moth.x;
  const dy = ty - moth.y;
  const dist = Math.hypot(dx, dy) || 1;
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  moth.vx += (wantX - moth.vx) * Math.min(1, 3.2 * dt);
  moth.vy += (wantY - moth.vy) * Math.min(1, 3.2 * dt);
  moth.x += moth.vx * dt;
  moth.y += moth.vy * dt;
}

// --- Fireflies ------------------------------------------------------------

export function spawnOrb(rng) {
  return {
    x: 50 + rng() * (VIEW_WIDTH - 100),
    y: -20,
    radius: 11,
    phase: rng() * Math.PI * 2,
    speed: CONFIG.orbFallSpeed * (0.8 + rng() * 0.5),
    sway: CONFIG.orbSway * (0.6 + rng() * 0.8),
    value: CONFIG.orbBaseScore,
    life: CONFIG.orbLifetimeSeconds,
    twinkle: rng() * Math.PI * 2,
    dead: false,
  };
}

export function updateOrb(orb, dt, time) {
  orb.y += orb.speed * dt;
  orb.x += Math.sin(time * 1.6 + orb.phase) * orb.sway * dt;
  orb.twinkle += dt * 5;
  orb.life -= dt;
  if (orb.y > VIEW_HEIGHT + 24 || orb.life <= 0) orb.dead = true;
  return orb;
}

// --- Power-ups ------------------------------------------------------------

export const POWERUP_KINDS = ['shield', 'double', 'slow'];

export function spawnPowerup(kind, rng) {
  return {
    kind,
    x: 90 + rng() * (VIEW_WIDTH - 180),
    y: 140 + rng() * (VIEW_HEIGHT - 300),
    radius: 18,
    phase: rng() * Math.PI * 2,
    life: 8,
    dead: false,
  };
}

export function updatePowerup(powerup, dt, time) {
  powerup.phase += dt * 3;
  powerup.life -= dt;
  if (powerup.life <= 0) powerup.dead = true;
  return powerup;
}

// --- Particles and floating text ------------------------------------------

export function createParticles() {
  return [];
}

export function burst(particles, x, y, color, count, speed = 160) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 30,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 2 + Math.random() * 3.5,
      color,
      gravity: 60,
    });
  }
  return particles;
}

export function sparkleTrail(particles, x, y) {
  particles.push({
    x: x + (Math.random() - 0.5) * 14,
    y: y + (Math.random() - 0.5) * 14 + 8,
    vx: (Math.random() - 0.5) * 20,
    vy: 26 + Math.random() * 30,
    life: 0.55,
    maxLife: 0.55,
    size: 1.5 + Math.random() * 2,
    color: 'rgba(255, 214, 130, 0.8)',
    gravity: -20,
  });
  return particles;
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  return particles;
}

export function createFloatingTexts() {
  return [];
}

export function addFloatingText(texts, x, y, text, color = '#fdf3d0', size = 20) {
  texts.push({ x, y, text, color, size, life: 1.1, maxLife: 1.1 });
  return texts;
}

export function updateFloatingTexts(texts, dt) {
  for (let i = texts.length - 1; i >= 0; i -= 1) {
    const t = texts[i];
    t.life -= dt;
    t.y -= 42 * dt;
    if (t.life <= 0) texts.splice(i, 1);
  }
  return texts;
}
