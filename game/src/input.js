// EMBER LANTERN — keyboard and mouse input.
// One job: turn raw DOM events into a small, frame-stable input state the
// game loop reads. No game logic lives here.

import { VIEW_WIDTH, VIEW_HEIGHT } from './config.js';

const MOVE_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keysDown = new Set();
    this.pressed = new Set();
    // Mouse position in the game's logical 1280x720 space.
    this.mouseX = VIEW_WIDTH / 2;
    this.mouseY = VIEW_HEIGHT / 2 - 120;
    this.mouseInside = false;
    this.mouseDown = false;
    this.mouseClicked = false;
    this._onKeyDown = (event) => this._keyDown(event);
    this._onKeyUp = (event) => this._keyUp(event);
    this._onMouseMove = (event) => this._mouseMove(event);
    this._onMouseDown = (event) => this._mouseDown(event);
    this._onMouseUp = () => {
      this.mouseDown = false;
    };
    this._onBlur = () => {
      this.keysDown.clear();
      this.mouseDown = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('blur', this._onBlur);
  }

  _keyDown(event) {
    if (MOVE_KEYS.has(event.code) || event.code === 'Space') {
      event.preventDefault();
    }
    if (!event.repeat) this.pressed.add(event.code);
    this.keysDown.add(event.code);
  }

  _keyUp(event) {
    this.keysDown.delete(event.code);
  }

  _mouseMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = VIEW_WIDTH / rect.width;
    const scaleY = VIEW_HEIGHT / rect.height;
    this.mouseX = (event.clientX - rect.left) * scaleX;
    this.mouseY = (event.clientY - rect.top) * scaleY;
    this.mouseInside = true;
  }

  _mouseDown(event) {
    this._mouseMove(event);
    this.mouseDown = true;
    this.mouseClicked = true;
    if (event.button === 0) event.preventDefault();
  }

  // Call once per frame, after the game has read the state: edge-triggered
  // presses and clicks live for exactly one frame.
  endFrame() {
    this.pressed.clear();
    this.mouseClicked = false;
  }

  isDown(code) {
    return this.keysDown.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // WASD / arrow movement vector, normalised, in logical space.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isDown('ArrowLeft') || this.isDown('KeyA')) x -= 1;
    if (this.isDown('ArrowRight') || this.isDown('KeyD')) x += 1;
    if (this.isDown('ArrowUp') || this.isDown('KeyW')) y -= 1;
    if (this.isDown('ArrowDown') || this.isDown('KeyS')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  hasMoveInput() {
    return (
      this.isDown('ArrowLeft') ||
      this.isDown('ArrowRight') ||
      this.isDown('ArrowUp') ||
      this.isDown('ArrowDown') ||
      this.isDown('KeyA') ||
      this.isDown('KeyD') ||
      this.isDown('KeyW') ||
      this.isDown('KeyS')
    );
  }
}
