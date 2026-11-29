// Ember Clash — boot and the frame loop. Fixed-step-friendly: dt is clamped
// so a background tab can never teleport the fighters, and input edges are
// cleared once per frame after the engine has read them.

import { Game } from './engine.js';
import { Input } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const game = new Game(input);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) stageShot(game, shot);

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 1 / 20) dt = 1 / 20;
  if (dt < 0) dt = 0;
  game.update(dt);
  render(ctx, game);
  input.endFrame();
  window.__emberReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
