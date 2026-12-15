// Boot and the frame loop. The canvas is always 1280 x 720 in logical units and scaled by device
// pixel ratio, so the HUD and the paintings stay in the same proportions on every screen. The loop
// advances the rules, drains sound events, then paints: background and HUD, the two scenes, and the
// markers and overlays on top.

import {
  DEFAULT_SEED,
  PANEL_HEIGHT,
  PANEL_RADIUS,
  PANEL_WIDTH,
  PANEL_X,
  PANEL_Y,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './config.js';
import { drawScene } from './painter.js';
import { drawBack, drawFront } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot, markShotReady, SHOT_NAMES } from './shots.js';
import { createGame, remaining, takeEvents, tick } from './game-state.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const parsedSeed = seedParam === null ? Number.NaN : Number(seedParam);
const seed = Number.isFinite(parsedSeed) ? parsedSeed : DEFAULT_SEED;
const shotParam = params.get('shot');
const shot = SHOT_NAMES.includes(shotParam) ? shotParam : null;
const isShot = shot !== null;

const game = createGame({ seed });
if (isShot) applyShot(game, shot);

const audio = createAudio();
const input = createInput({ canvas, game, audio });

let dpr = 1;
let shotReady = false;
let lastStatus = '';

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(VIEW_WIDTH * dpr);
  canvas.height = Math.round(VIEW_HEIGHT * dpr);
}

function pathRoundRect(context, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + w - radius, y);
  context.quadraticCurveTo(x + w, y, x + w, y + radius);
  context.lineTo(x + w, y + h - radius);
  context.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  context.lineTo(x + radius, y + h);
  context.quadraticCurveTo(x, y + h, x, y + h - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

function drawPanels() {
  const scenes = [game.scene, game.rightScene];
  for (let index = 0; index < PANEL_X.length; index += 1) {
    const scene = scenes[index];
    if (scene === null || scene === undefined) continue;
    ctx.save();
    pathRoundRect(ctx, PANEL_X[index], PANEL_Y, PANEL_WIDTH, PANEL_HEIGHT, PANEL_RADIUS);
    ctx.clip();
    ctx.translate(PANEL_X[index], PANEL_Y);
    drawScene(ctx, scene);
    ctx.restore();
  }
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawBack(ctx, game);
  drawPanels();
  drawFront(ctx, game, input.cursor);
}

function updateStatus() {
  if (status === null) return;
  const text = `${remaining(game)} to find. Score ${game.score}. ${game.message.text}`;
  if (text !== lastStatus) {
    lastStatus = text;
    status.textContent = text;
  }
}

function frame(now) {
  const delta = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (!isShot) tick(game, delta);
  const events = takeEvents(game);
  if (!isShot) {
    for (const event of events) audio.play(event.type);
  }

  render();
  updateStatus();

  if (isShot && !shotReady) {
    shotReady = true;
    markShotReady();
  }

  window.requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', resize);

// Exposed for debugging and for screenshot tooling that wants to inspect the staged state.
window.__game = game;
window.__shot = shot;

let lastTime = performance.now();
window.requestAnimationFrame(frame);
