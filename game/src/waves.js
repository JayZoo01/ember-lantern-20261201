// EMBER LANTERN — wave direction.
// One job: decide what each wave throws at the lantern and drip-feed it in.
// The director owns the spawn queue; the game owns what a spawn means.

import { waveDefinition } from './config.js';
import { spawnMoth } from './entities.js';

export class WaveDirector {
  constructor() {
    this.wave = 0;
    this.definition = null;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.active = false;
    this.mothsSpawned = 0;
  }

  startWave(wave, rng) {
    this.wave = wave;
    this.definition = waveDefinition(wave);
    const def = this.definition;
    this.spawnQueue = [];
    for (let i = 0; i < def.mothCount; i += 1) {
      const kind = def.kinds[Math.floor(rng() * def.kinds.length)];
      this.spawnQueue.push(kind);
    }
    this.spawnTimer = 0.4;
    this.active = true;
    this.mothsSpawned = 0;
    return def;
  }

  // Returns freshly spawned moths for this frame (possibly none).
  update(dt, rng, mothsAlive) {
    const spawned = [];
    if (!this.active) return spawned;
    this.spawnTimer -= dt;
    if (this.spawnQueue.length > 0 && this.spawnTimer <= 0) {
      // Keep at most a wave-sized crowd on screen at once.
      if (mothsAlive < 14) {
        const kind = this.spawnQueue.shift();
        spawned.push(
          spawnMoth(
            kind,
            this.wave,
            rng,
            this.definition.mothSpeed + (Math.random() - 0.5) * this.definition.mothSpeedSpread,
          ),
        );
        this.mothsSpawned += 1;
      }
      this.spawnTimer = this.definition.spawnIntervalSeconds;
    }
    return spawned;
  }

  // A wave is clear when everything queued has spawned and nothing hostile
  // is left flying. Fireflies and power-ups never block a clear.
  isWaveComplete(mothsAlive) {
    return this.active && this.spawnQueue.length === 0 && mothsAlive === 0;
  }

  finishWave() {
    this.active = false;
  }
}

// How many fireflies a wave's garden holds at once: busier waves, more light.
export function orbsAllowedForWave(wave) {
  return Math.min(9, 4 + Math.floor(wave / 2));
}
