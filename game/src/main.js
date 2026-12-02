// EMBER LANTERN — entry point.
// One job: size the canvas to the window, build the game, and run its loop.
// All game logic lives in game.js; this file only wires things together.

import { VIEW_WIDTH, VIEW_HEIGHT } from './config.js';
import { Game } from './game.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);

function fitCanvasToWindow() {
  const scale = Math.min(
    window.innerWidth / VIEW_WIDTH,
    window.innerHeight / VIEW_HEIGHT,
  );
  canvas.style.width = `${Math.floor(VIEW_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_HEIGHT * scale)}px`;
}

window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();
game.start();
