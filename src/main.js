/**
 * Entry point: wires all modules together and runs the game loop
 * (requestAnimationFrame) along with the FPS and latency counters.
 */

import { startCapture } from './capture.js';
import { initHandLandmarker, detectHands, createHandTracker } from './landmark.js';
import {
  createAudioEngine,
  getRms,
  enableEcho,
  playWhistle,
  playCatchSound,
  playParrySound,
  playGoalSound,
  getOutputStream,
} from './audio_fx.js';
import { createRecorder, startRecording, stopRecording, createDownloadLink } from './recorder.js';
import {
  createRenderer,
  drawFrame,
  drawBall,
  drawGlove,
  drawParticles,
  drawHud,
  triggerGoalShake,
} from './video_fx.js';
import { createGame, update, EVENTS, SHOUT } from './game.js';

const videoEl = document.getElementById('webcam');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const btnStart = document.getElementById('btn-start');
const btnRecord = document.getElementById('btn-record');
const downloadLink = document.getElementById('download-link');

/**
 * Openness above this draws the open glove (measured: 1.03 open, 0.24 fist).
 * shortcut: one value for everyone; use game.calibration once A5 fills it in.
 */
const OPEN_THRESHOLD = 0.6;

/** Hand size in canvas pixels that draws the glove at scale 1. */
const GLOVE_REFERENCE_SIZE = 100;

/** A hidden tab pauses the loop; without a cap the ball would jump on return. */
const MAX_DT_MS = 100;

const stats = {
  fps: 0,
  latencyMs: 0,
  rms: 0,
};

let landmarker = null;
let audio = null;
let renderer = null;
let game = null;
let recorder = null;
let lastFrameStart = 0;
const trackHands = createHandTracker(canvas.width, canvas.height);
let lastVideoTime = -1;
let hands = [];
let tracked = [];

/**
 * Initializes capture, models, audio, and rendering, then starts the loop.
 */
async function init() {
  const { audioContext, micSource } = await startCapture(videoEl);
  landmarker = await initHandLandmarker();
  audio = createAudioEngine(audioContext, micSource);
  renderer = await createRenderer(canvas);
  game = createGame();
  recorder = createRecorder(canvas, getOutputStream(audio));
  btnRecord.disabled = false;
  requestAnimationFrame(loop);
}

/**
 * Runs once per frame: detect → analyze audio → update game → render.
 * @param {DOMHighResTimeStamp} now
 */
function loop(now) {
  const frameStart = performance.now();
  const dt = lastFrameStart ? Math.min(frameStart - lastFrameStart, MAX_DT_MS) : 0;
  updateFps(frameStart);

  // The screen refreshes faster than the camera; a repeated frame would read as speed 0.
  const isNewVideoFrame = videoEl.currentTime !== lastVideoTime;
  if (isNewVideoFrame) {
    lastVideoTime = videoEl.currentTime;
    hands = detectHands(landmarker, videoEl, now);
    tracked = trackHands(hands);
  }

  stats.rms = getRms(audio.analyser);
  handleEvents(update(game, tracked, { rms: stats.rms }, dt));

  // video_fx has no renderer until C5, so the preview stands in until then.
  if (renderer) drawScene(dt);
  else drawPreview(hands, tracked);

  // Only frames that ran detection, or the number flips between two values.
  if (isNewVideoFrame) stats.latencyMs = performance.now() - frameStart;
  requestAnimationFrame(loop);
}

/**
 * Updates the FPS value in `stats`.
 * @param {DOMHighResTimeStamp} frameStart
 */
function updateFps(frameStart) {
  if (lastFrameStart) {
    const fps = 1000 / (frameStart - lastFrameStart);
    // Smoothed so the number is readable instead of flickering every frame.
    stats.fps = stats.fps ? stats.fps * 0.9 + fps * 0.1 : fps;
  }
  lastFrameStart = frameStart;
}

/**
 * Turns game events into sounds and screen effects.
 * @param {ReturnType<typeof update>} events
 */
function handleEvents(events) {
  for (const { type, payload } of events) {
    if (type === EVENTS.WHISTLE) playWhistle(audio, payload.pan);
    else if (type === EVENTS.CATCH) playCatchSound(audio);
    else if (type === EVENTS.PARRY) playParrySound(audio);
    else if (type === EVENTS.SHOUT) enableEcho(audio, SHOUT.DURATION_MS);
    else if (type === EVENTS.GOAL) {
      playGoalSound(audio);
      if (renderer) triggerGoalShake(renderer);
    }
  }
}

/**
 * Draws one frame through video_fx, back to front.
 * @param {number} dt - elapsed time in ms
 */
function drawScene(dt) {
  drawFrame(renderer, videoEl);
  if (game.ball.active) drawBall(renderer, game.ball);
  for (const hand of tracked) {
    drawGlove(renderer, {
      x: hand.center.x,
      y: hand.center.y,
      angle: hand.angle,
      isOpen: hand.openness > OPEN_THRESHOLD,
      scale: hand.size / GLOVE_REFERENCE_SIZE,
    });
  }
  drawParticles(renderer, dt);
  drawHud(renderer, {
    score: game.score,
    shoutsLeft: game.shoutsLeft,
    fps: stats.fps,
    latencyMs: stats.latencyMs,
  });
}

/**
 * Draws the mirrored webcam, hand landmarks, and stats on the canvas.
 * shortcut: draws directly instead of through video_fx; replace with drawFrame (C5)
 * and drawHud (A6) once those exist.
 * @param {Array<Array<{x: number, y: number}>>} hands
 * @param {ReturnType<ReturnType<typeof createHandTracker>>} tracked
 */
function drawPreview(hands, tracked) {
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
  ctx.fillRect(8, 8, 350, 28);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText(
    `Tangan: ${hands.length} | FPS: ${stats.fps.toFixed(0)} | ${stats.latencyMs.toFixed(0)} ms | Mic: ${stats.rms.toFixed(2)}`,
    16,
    28,
  );

  // shortcut: plain circle so the game loop is visible; drawBall (C5) replaces it.
  if (game.ball.active) {
    ctx.fillStyle = game.ball.inHitZone ? '#ff5252' : '#fff';
    ctx.beginPath();
    ctx.arc(game.ball.x, game.ball.y, 40 * game.ball.scale, 0, Math.PI * 2);
    ctx.fill();
  }

  tracked.forEach((hand, i) => {
    // Already mirrored by the tracker, so drawn outside the mirrored context.
    ctx.strokeStyle = '#ffeb3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(hand.center.x, hand.center.y, 10, 0, Math.PI * 2);
    ctx.moveTo(hand.center.x, hand.center.y);
    ctx.lineTo(
      hand.center.x + Math.sin(hand.angle) * hand.size,
      hand.center.y - Math.cos(hand.angle) * hand.size,
    );
    ctx.stroke();
    // Number next to the circle ties it to its row of values.
    ctx.fillStyle = '#ffeb3b';
    ctx.fillText(`${i + 1}`, hand.center.x + 14, hand.center.y + 6);

    const top = 40 + i * 32;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(8, top, 280, 28);
    ctx.fillStyle = '#fff';
    ctx.fillText(
      `${i + 1}. Buka: ${hand.openness.toFixed(2)} | Cepat: ${hand.speed.toFixed(2)} | ${((hand.angle * 180) / Math.PI).toFixed(0)}°`,
      16,
      top + 20,
    );
  });
}

/** Toggles recording; on stop, the download link points at the new video. */
btnRecord.addEventListener('click', async () => {
  if (recorder.mediaRecorder.state === 'inactive') {
    startRecording(recorder);
    downloadLink.hidden = true;
    btnRecord.textContent = 'Berhenti';
    return;
  }
  btnRecord.disabled = true;
  try {
    createDownloadLink(await stopRecording(recorder), downloadLink);
  } catch (err) {
    console.error(err);
    alert(`Rekaman gagal disimpan: ${err.message}`);
  }
  btnRecord.textContent = 'Rekam';
  btnRecord.disabled = false;
});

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
