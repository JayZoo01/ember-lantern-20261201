// EMBER LANTERN — the game itself.
// One job: the state machine (title / playing / wave-clear / paused /
// game over), scoring, combos, lives, collisions and the main loop's update.
// Rendering lives in render.js, spawning rules in waves.js and entities.js.

import { CONFIG, PALETTE, VIEW_WIDTH, VIEW_HEIGHT, clamp, distanceSquared, makeRng } from './config.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import {
  addFloatingText,
  burst,
  createFloatingTexts,
  createParticles,
  createPlayer,
  playerHasDouble,
  playerHasShield,
  playerIsSlowed,
  resetPlayerTrailTimer,
  spawnOrb,
  spawnPowerup,
  sparkleTrail,
  updateFloatingTexts,
  updateMoth,
  updateOrb,
  updateParticles,
  updatePlayer,
  updatePowerup,
  POWERUP_KINDS,
} from './entities.js';
import { WaveDirector, orbsAllowedForWave } from './waves.js';
import {
  drawBackground,
  drawFloatingTexts,
  drawGameOverScreen,
  drawHUD,
  drawMoth,
  drawOrb,
  drawParticles,
  drawPausedScreen,
  drawPlayer,
  drawPowerup,
  drawTitleScreen,
  drawWaveBanner,
} from './render.js';

const BEST_KEY = 'ember-lantern-best-score';

export function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const value = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode or no storage: the best score simply does not persist.
  }
}

// ?shot=title | play | gameover — fixed scenes for screenshots, rendered by
// the game's own code. No parameter means the normal title screen.
export function readShotMode() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return shot === 'title' || shot === 'play' || shot === 'gameover' ? shot : null;
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sound = new SoundEngine();
    this.mode = 'title';
    this.modeBeforePause = 'playing';
    this.time = 0;
    this.now = 0;
    this.score = 0;
    this.best = loadBestScore();
    this.isNewBest = false;
    this.lives = CONFIG.startLives;
    this.wave = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.player = createPlayer();
    this.moths = [];
    this.orbs = [];
    this.powerups = [];
    this.particles = createParticles();
    this.floatingTexts = createFloatingTexts();
    this.director = new WaveDirector();
    this.waveBreakTimer = 0;
    this.waveBreakTotal = 1;
    this.orbTimer = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.muted = false;
    this.shotMode = readShotMode();
    this._lastTimestamp = 0;
    this._raf = 0;
    if (this.shotMode) this.applyShotMode(this.shotMode);
  }

  // --- fixed screenshot scenes -------------------------------------------

  applyShotMode(shot) {
    const rng = makeRng(20261202);
    if (shot === 'title') {
      this.mode = 'title';
      return;
    }
    if (shot === 'play') {
      // A busy mid-game frame: wave 3, a healthy score, a live combo,
      // moths of three kinds, fireflies and a power-up on screen.
      this.mode = 'playing';
      this.score = CONFIG.demoPlayScore;
      this.wave = 3;
      this.lives = 3;
      this.combo = 4;
      this.comboTimer = CONFIG.comboWindowSeconds * 0.6;
      this.player.x = VIEW_WIDTH / 2;
      this.player.y = VIEW_HEIGHT - 190;
      this.player.invulnerableUntil = 0;
      this.director.startWave(3, rng);
      this.director.spawnQueue = [];
      const kinds = ['drifter', 'weaver', 'swooper', 'drifter', 'weaver', 'swooper', 'dasher'];
      for (let i = 0; i < kinds.length; i += 1) {
        const moth = this._spawnDemoMoth(kinds[i], rng, i);
        this.moths.push(moth);
      }
      for (let i = 0; i < 6; i += 1) {
        const orb = spawnOrb(rng);
        orb.x = 180 + rng() * (VIEW_WIDTH - 360);
        orb.y = 150 + rng() * 320;
        this.orbs.push(orb);
      }
      const powerup = spawnPowerup('double', rng);
      powerup.x = VIEW_WIDTH - 260;
      powerup.y = 250;
      this.powerups.push(powerup);
      burst(this.particles, this.player.x, this.player.y - 40, 'rgba(255, 214, 130, 0.9)', 14, 120);
      addFloatingText(this.floatingTexts, this.player.x + 60, this.player.y - 80, '+200', '#ffe98a', 22);
      addFloatingText(this.floatingTexts, VIEW_WIDTH - 320, 320, 'NEAR MISS +40', '#7fe7ff', 18);
      return;
    }
    if (shot === 'gameover') {
      this.mode = 'gameover';
      this.score = CONFIG.demoGameOverScore;
      this.wave = CONFIG.demoGameOverWave;
      this.lives = 0;
      this.best = Math.max(this.best, CONFIG.demoGameOverScore);
      this.isNewBest = false;
    }
  }

  _spawnDemoMoth(kind, rng, index) {
    const def = this.director.definition;
    const moth = {
      kind,
      x: 200 + index * 140 + rng() * 60,
      y: 170 + (index % 3) * 110 + rng() * 40,
      vx: 0,
      vy: 0,
      radius: kind === 'dasher' ? 16 : kind === 'swooper' ? 22 : 19,
      score: 200,
      wing: 1.1,
      hue: index % 4,
      speed: def.mothSpeed,
      baseSpeed: def.mothSpeed,
      phase: rng() * Math.PI * 2,
      state: 'drift',
      stateTimer: 2,
      diveX: 0,
      diveY: 0,
      nearMissed: index % 2 === 0,
      dead: false,
      age: 1,
    };
    return moth;
  }

  // --- flow ----------------------------------------------------------------

  start() {
    const loop = (timestamp) => {
      this._raf = requestAnimationFrame(loop);
      const dt = this._frameDelta(timestamp);
      this.update(dt);
      this.render();
      this.input.endFrame();
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this._raf);
  }

  _frameDelta(timestamp) {
    if (!this._lastTimestamp) this._lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0.0001, (timestamp - this._lastTimestamp) / 1000));
    this._lastTimestamp = timestamp;
    return dt;
  }

  startGame() {
    this.score = 0;
    this.isNewBest = false;
    this.lives = CONFIG.startLives;
    this.combo = 0;
    this.comboTimer = 0;
    this.moths = [];
    this.orbs = [];
    this.powerups = [];
    this.particles = createParticles();
    this.floatingTexts = createFloatingTexts();
    this.player = createPlayer();
    this.shake = 0;
    this.mode = 'playing';
    this.startWave(1);
    this.sound.ensureContext();
    this.sound.startMusic();
    this.sound.waveStart();
  }

  startWave(wave) {
    this.wave = wave;
    const def = this.director.startWave(wave, Math.random);
    this.waveBreakTimer = CONFIG.waveBreakSeconds;
    this.waveBreakTotal = CONFIG.waveBreakSeconds;
    this.mode = 'waveclear';
    this.bannerText = def.banner;
    this.orbTimer = 0;
    this.sound.waveStart();
  }

  endWave() {
    this.director.finishWave();
    const bonus = CONFIG.waveClearBonus * this.wave;
    this.addScore(bonus, VIEW_WIDTH / 2, 300, `WAVE BONUS +${bonus}`);
    this.sound.waveClear();
    if (Math.random() < CONFIG.powerupChancePerWave) {
      const kind = POWERUP_KINDS[Math.floor(Math.random() * POWERUP_KINDS.length)];
      this.powerups.push(spawnPowerup(kind, Math.random));
    }
    this.startWave(this.wave + 1);
  }

  gameOver() {
    this.mode = 'gameover';
    this.isNewBest = this.score > this.best;
    if (this.isNewBest) {
      this.best = this.score;
      saveBestScore(this.score);
    }
    this.sound.gameOver();
    burst(this.particles, this.player.x, this.player.y, 'rgba(255, 157, 60, 0.9)', 40, 260);
  }

  togglePause() {
    if (this.mode === 'playing' || this.mode === 'waveclear') {
      this.modeBeforePause = this.mode;
      this.mode = 'paused';
    } else if (this.mode === 'paused') {
      this.mode = this.modeBeforePause;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.sound.setMuted(this.muted);
  }

  // --- scoring ---------------------------------------------------------------

  addScore(base, x, y, label = null) {
    const multiplier = this.combo > 0 ? this.combo : 1;
    const doubled = playerHasDouble(this.player, this.now) ? 2 : 1;
    const gained = base * multiplier * doubled;
    this.score += gained;
    addFloatingText(
      this.floatingTexts,
      x,
      y,
      label || `+${gained}`,
      doubled > 1 ? '#ffd94d' : '#ffe98a',
      20,
    );
    return gained;
  }

  registerPickup(x, y) {
    this.combo = Math.min(CONFIG.comboMax, this.combo + 1);
    this.comboTimer = CONFIG.comboWindowSeconds;
    this.addScore(CONFIG.orbBaseScore, x, y);
    this.sound.pickup(this.combo);
    burst(this.particles, x, y, 'rgba(255, 233, 138, 0.95)', 10, 130);
  }

  loseLife(moth) {
    if (this.now < this.player.invulnerableUntil) return;
    if (playerHasShield(this.player, this.now)) {
      this.player.shieldUntil = 0;
      this.player.invulnerableUntil = this.now + 1.2;
      this.sound.hit();
      burst(this.particles, this.player.x, this.player.y, 'rgba(127, 231, 255, 0.9)', 22, 200);
      addFloatingText(this.floatingTexts, this.player.x, this.player.y - 50, 'SHIELD!', '#7fe7ff', 22);
      this.shake = Math.max(this.shake, CONFIG.shakeOnHit * 0.6);
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.player.invulnerableUntil = this.now + CONFIG.invulnerableSeconds;
    this.shake = CONFIG.shakeOnHit;
    this.sound.hit();
    burst(this.particles, this.player.x, this.player.y, 'rgba(255, 93, 122, 0.9)', 30, 240);
    if (moth) {
      moth.dead = true;
      burst(this.particles, moth.x, moth.y, 'rgba(107, 90, 143, 0.9)', 16, 180);
    }
    if (this.lives <= 0) {
      this.lives = 0;
      this.gameOver();
    }
  }

  firePulse() {
    if (this.now < this.player.pulseCooldownUntil) return;
    this.player.pulseCooldownUntil = this.now + CONFIG.pulseCooldownSeconds;
    this.player.pulseRing = 1;
    this.player.pulseRingX = this.player.x;
    this.player.pulseRingY = this.player.y;
    this.sound.pulse();
    this.shake = Math.max(this.shake, CONFIG.shakeOnBanish);
    const radiusSq = CONFIG.pulseRadius * CONFIG.pulseRadius;
    let banished = 0;
    for (const moth of this.moths) {
      if (moth.dead) continue;
      if (distanceSquared(moth.x, moth.y, this.player.x, this.player.y) <= radiusSq) {
        moth.dead = true;
        banished += 1;
        burst(this.particles, moth.x, moth.y, 'rgba(255, 214, 130, 0.95)', 18, 200);
        this.addScore(moth.score + CONFIG.pulseBanishScore, moth.x, moth.y - 10);
      }
    }
    if (banished > 0) this.sound.banish();
  }

  // --- update ------------------------------------------------------------------

  update(dt) {
    this.time += dt;
    if (this.mode !== 'paused') this.now += dt;
    updateParticles(this.particles, dt);
    updateFloatingTexts(this.floatingTexts, dt);
    this.shake = Math.max(0, this.shake - CONFIG.shakeDecay * dt);
    this.shakeX = (Math.random() - 0.5) * this.shake;
    this.shakeY = (Math.random() - 0.5) * this.shake;

    const input = this.input;
    if (input.wasPressed('KeyM')) this.toggleMute();

    if (this.mode === 'title') {
      if (input.wasPressed('Enter') || input.wasPressed('Space') || input.mouseClicked) {
        this.sound.click();
        this.startGame();
      }
      return;
    }
    if (this.mode === 'gameover') {
      if (input.wasPressed('KeyR') || input.mouseClicked) {
        this.sound.click();
        this.startGame();
      } else if (input.wasPressed('Enter')) {
        this.mode = 'title';
      }
      return;
    }
    if (this.mode === 'paused') {
      if (input.wasPressed('KeyP') || input.wasPressed('Escape')) this.togglePause();
      return;
    }

    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      this.togglePause();
      return;
    }
    if (input.wasPressed('KeyR')) {
      this.startGame();
      return;
    }

    // Combo decay.
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    // Wave-clear intermission: the banner shows, then play resumes.
    if (this.mode === 'waveclear') {
      this.waveBreakTimer -= dt;
      this._updateAmbient(dt);
      if (this.waveBreakTimer <= 0) this.mode = 'playing';
      return;
    }

    // --- playing ---
    const slowFactor = playerIsSlowed(this.player, this.now) ? CONFIG.slowFactor : 1;
    if (updatePlayer(this.player, input, dt, this.now, this.time)) {
      sparkleTrail(this.particles, this.player.x, this.player.y);
      resetPlayerTrailTimer(this.player);
    }
    if (input.wasPressed('Space') || input.mouseClicked) this.firePulse();

    // Moth spawns and movement.
    const fresh = this.director.update(dt, Math.random, this.moths.length);
    this.moths.push(...fresh);
    for (const moth of this.moths) {
      if (!moth.dead) updateMoth(moth, this.player, dt, this.time, slowFactor);
    }

    // Fireflies drift in.
    this.orbTimer -= dt;
    const orbsAllowed = orbsAllowedForWave(this.wave);
    if (this.orbTimer <= 0 && this.orbs.length < orbsAllowed) {
      this.orbs.push(spawnOrb(Math.random));
      this.orbTimer = this.director.definition
        ? this.director.definition.orbSpawnSeconds
        : CONFIG.orbSpawnSeconds;
    }
    for (const orb of this.orbs) {
      if (!orb.dead) updateOrb(orb, dt, this.time);
    }
    for (const powerup of this.powerups) {
      if (!powerup.dead) updatePowerup(powerup, dt, this.time);
    }

    this._handleCollisions();
    this.moths = this.moths.filter((m) => !m.dead);
    this.orbs = this.orbs.filter((o) => !o.dead);
    this.powerups = this.powerups.filter((p) => !p.dead);

    if (this.mode === 'playing' && this.director.isWaveComplete(this.moths.length)) this.endWave();
  }

  _updateAmbient(dt) {
    // During the wave break the lantern still drifts and fireflies fall.
    updatePlayer(this.player, this.input, dt, this.now, this.time);
    for (const orb of this.orbs) {
      if (!orb.dead) updateOrb(orb, dt, this.time);
    }
    this.orbs = this.orbs.filter((o) => !o.dead);
  }

  _handleCollisions() {
    const player = this.player;
    const playerRadiusSq = (player.radius + 4) * (player.radius + 4);
    for (const moth of this.moths) {
      if (moth.dead) continue;
      const touchSq = (player.radius + moth.radius - 6) * (player.radius + moth.radius - 6);
      const dSq = distanceSquared(moth.x, moth.y, player.x, player.y);
      if (dSq <= touchSq) {
        this.loseLife(moth);
        if (this.mode === 'gameover') return;
        continue;
      }
      // Near miss: a moth that skimmed past the lantern pays for the risk.
      if (!moth.nearMissed && dSq <= CONFIG.nearMissRadius * CONFIG.nearMissRadius) {
        moth.nearMissed = true;
        const gained = CONFIG.nearMissScore * (this.combo > 0 ? this.combo : 1);
        this.score += gained;
        addFloatingText(this.floatingTexts, moth.x, moth.y - 24, `NEAR MISS +${gained}`, '#7fe7ff', 17);
        this.sound.nearMiss();
        this.combo = Math.min(CONFIG.comboMax, this.combo + 1);
        this.comboTimer = CONFIG.comboWindowSeconds;
      }
    }
    for (const orb of this.orbs) {
      if (orb.dead) continue;
      const touchSq = (player.radius + orb.radius) * (player.radius + orb.radius);
      if (distanceSquared(orb.x, orb.y, player.x, player.y) <= touchSq) {
        orb.dead = true;
        this.registerPickup(orb.x, orb.y);
      }
    }
    for (const powerup of this.powerups) {
      if (powerup.dead) continue;
      const touchSq = (player.radius + powerup.radius) * (player.radius + powerup.radius);
      if (distanceSquared(powerup.x, powerup.y, player.x, player.y) <= touchSq) {
        powerup.dead = true;
        this._applyPowerup(powerup.kind);
      }
    }
  }

  _applyPowerup(kind) {
    const player = this.player;
    if (kind === 'shield') {
      player.shieldUntil = this.now + CONFIG.shieldSeconds;
      addFloatingText(this.floatingTexts, player.x, player.y - 50, 'SHIELD!', '#7fe7ff', 22);
    } else if (kind === 'double') {
      player.doubleUntil = this.now + CONFIG.doubleSeconds;
      addFloatingText(this.floatingTexts, player.x, player.y - 50, 'DOUBLE LIGHT!', '#ffd94d', 22);
    } else {
      player.slowUntil = this.now + CONFIG.slowSeconds;
      addFloatingText(this.floatingTexts, player.x, player.y - 50, 'SLOW TIME!', '#b79bff', 22);
    }
    this.sound.powerup();
    burst(this.particles, player.x, player.y, 'rgba(255, 255, 255, 0.9)', 16, 160);
  }

  // --- render ------------------------------------------------------------------

  _hudState() {
    const activeEffects = [];
    if (playerHasShield(this.player, this.now)) {
      activeEffects.push(['SHIELD', this.player.shieldUntil, PALETTE.shield]);
    }
    if (playerHasDouble(this.player, this.now)) {
      activeEffects.push(['DOUBLE LIGHT', this.player.doubleUntil, PALETTE.double]);
    }
    if (playerIsSlowed(this.player, this.now)) {
      activeEffects.push(['SLOW TIME', this.player.slowUntil, PALETTE.slow]);
    }
    const cooldownLeft = Math.max(0, this.player.pulseCooldownUntil - this.now);
    return {
      mode: this.mode,
      score: this.score,
      best: this.best,
      lives: this.lives,
      wave: Math.max(1, this.wave),
      combo: this.combo,
      comboTimer: this.comboTimer,
      now: this.now,
      activeEffects,
      pulseReady: 1 - cooldownLeft / CONFIG.pulseCooldownSeconds,
    };
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (this.shake > 0.2) ctx.translate(this.shakeX, this.shakeY);
    drawBackground(ctx, this.time, playerIsSlowed(this.player, this.now));
    drawParticles(ctx, this.particles);

    if (this.mode === 'title') {
      drawTitleScreen(ctx, { best: this.best }, this.time);
      ctx.restore();
      return;
    }

    for (const orb of this.orbs) drawOrb(ctx, orb, this.time);
    for (const powerup of this.powerups) drawPowerup(ctx, powerup, this.time);
    for (const moth of this.moths) drawMoth(ctx, moth, this.time);
    drawPlayer(ctx, this.player, this.now, this.time);
    drawFloatingTexts(ctx, this.floatingTexts);
    drawHUD(ctx, this._hudState());

    if (this.mode === 'waveclear') {
      const progress = 1 - this.waveBreakTimer / this.waveBreakTotal;
      drawWaveBanner(ctx, this.bannerText || `WAVE ${this.wave}`, progress);
    } else if (this.mode === 'paused') {
      drawPausedScreen(ctx);
    } else if (this.mode === 'gameover') {
      drawGameOverScreen(ctx, {
        score: this.score,
        wave: Math.max(1, this.wave),
        best: this.best,
        isNewBest: this.isNewBest,
      }, this.time);
    }
    ctx.restore();
  }
}
