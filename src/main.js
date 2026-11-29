/**
 * Entry point: wires all modules together and runs the game loop
 * (requestAnimationFrame) along with the FPS and latency counters.
 */

import { startCapture } from './capture.js';
import { initHandLandmarker, detectHands } from './landmark.js';
import { createAudioEngine } from './audio_fx.js';
import { createRenderer } from './video_fx.js';
import { createRecorder } from './recorder.js';
import { createGame } from './game.js';

const videoEl = document.getElementById('webcam');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const btnStart = document.getElementById('btn-start');

const stats = {
  fps: 0,
  latencyMs: 0,
};

let landmarker = null;
let lastFrameStart = 0;

/**
 * Initializes capture, models, audio, and rendering, then starts the loop.
 */
async function init() {
  await startCapture(videoEl);
  landmarker = await initHandLandmarker();
  // TODO (M2): createAudioEngine → createRenderer → createGame → createRecorder
  requestAnimationFrame(loop);
}

/**
 * Runs once per frame: detect → analyze audio → update game → render.
 * @param {DOMHighResTimeStamp} now
 */
function loop(now) {
  const frameStart = performance.now();
  const hands = detectHands(landmarker, videoEl, now);
  // TODO (M2): analyze audio → update game → render through video_fx
  drawPreview(hands);
  updateStats(frameStart, performance.now());
  requestAnimationFrame(loop);
}

/**
 * Updates the FPS and latency values in `stats`.
 * @param {DOMHighResTimeStamp} frameStart
 * @param {DOMHighResTimeStamp} frameEnd
 */
function updateStats(frameStart, frameEnd) {
  if (lastFrameStart) {
    const fps = 1000 / (frameStart - lastFrameStart);
    // Smoothed so the number is readable instead of flickering every frame.
    stats.fps = stats.fps ? stats.fps * 0.9 + fps * 0.1 : fps;
  }
  lastFrameStart = frameStart;
  stats.latencyMs = frameEnd - frameStart;
}

/**
 * Draws the mirrored webcam, hand landmarks, and stats on the canvas.
 * shortcut: draws directly instead of through video_fx; replace with drawFrame (C5)
 * and drawHud (A6) once those exist.
 * @param {Array<Array<{x: number, y: number}>>} hands
 */
function drawPreview(hands) {
  const { width, height } = canvas;

  ctx.save();
  // Mirror inside the canvas (not CSS) so recordings come out mirrored too.
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(videoEl, 0, 0, width, height);
  ctx.fillStyle = '#00e676';
  for (const hand of hands) {
    for (const point of hand) {
      ctx.fillRect(point.x * width - 3, point.y * height - 3, 6, 6);
    }
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(8, 8, 260, 28);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText(
    `Tangan: ${hands.length} | FPS: ${stats.fps.toFixed(0)} | ${stats.latencyMs.toFixed(0)} ms`,
    16,
    28,
  );
}

btnStart.addEventListener('click', async () => {
  btnStart.disabled = true;
  btnStart.textContent = 'Memuat…';
  try {
    await init();
    btnStart.textContent = 'Berjalan';
  } catch (err) {
    console.error(err);
    alert(`Kamera atau model gagal dibuka: ${err.message}`);
    // Let the player retry, e.g. after allowing camera access.
    btnStart.disabled = false;
    btnStart.textContent = 'Mulai';
  }
});
