/**
 * Canvas 2D rendering: webcam frame, glove and ball sprites,
 * particles, score/FPS overlay, screen shake, and debug panel.
 */

/**
 * Prepares the 2D context and loads sprites.
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<object>} renderer handle
 */
export async function createRenderer(canvas) {
  // TODO
}

/**
 * Draws the current webcam frame as the background.
 * @param {object} renderer
 * @param {HTMLVideoElement} videoEl
 */
export function drawFrame(renderer, videoEl) {
  // TODO
}

/**
 * Glove sprite attached to the palm, switching open/closed and rotated
 * to follow the hand direction.
 * @param {object} renderer
 * @param {{x: number, y: number, angle: number, isOpen: boolean, scale: number}} glove
 */
export function drawGlove(renderer, glove) {
  // TODO
}

/**
 * Pseudo-3D ball that grows as it approaches, with a target ring
 * when it is inside the hit zone (scale 0.8–1.0).
 * @param {object} renderer
 * @param {{x: number, y: number, scale: number, inHitZone: boolean}} ball
 */
export function drawBall(renderer, ball) {
  // TODO
}

/**
 * Spawns grass particles at a position (used on parry).
 * @param {object} renderer
 * @param {{x: number, y: number}} origin
 * @param {{vx: number, vy: number}} direction
 */
export function spawnParticles(renderer, origin, direction) {
  // TODO
}

/** Updates and draws active particles. */
export function drawParticles(renderer, dt) {
  // TODO
}

/** Net shake + screen shake when a goal is conceded. */
export function triggerGoalShake(renderer) {
  // TODO
}

const HUD_BG = 'rgba(15, 26, 20, 0.85)';
const HUD_ACCENT = '#d4ff3a';

/** Dark rounded box behind HUD text. */
function fillBox(ctx, x, y, w, h, radius) {
  ctx.fillStyle = HUD_BG;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

/** @param {number} ms @returns {string} mm:ss */
function formatClock(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Score bar (top center), FPS and latency (bottom left), REC timer (top right),
 * and the whistle side cue. Uses only renderer.ctx.
 * @param {{ctx: CanvasRenderingContext2D}} renderer
 * @param {{score: number, saves: number, conceded: number, shoutsLeft: number,
 *   fps: number, latencyMs: number, recordingMs: number | null,
 *   whistleSide: 'left' | 'right' | null}} hud
 */
export function drawHud(renderer, hud) {
  const { ctx } = renderer;
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Score bar: three parts measured first so the box fits them.
  const parts = [
    { text: `Skor ${hud.score}`, font: 'bold 20px sans-serif', color: '#fff' },
    { text: `Selamat ${hud.saves} · Kebobolan ${hud.conceded}`, font: '13px sans-serif', color: '#fff' },
    { text: `Teriak ${hud.shoutsLeft}`, font: 'bold 15px sans-serif', color: HUD_ACCENT },
  ];
  const gap = 28;
  const padding = 18;
  for (const part of parts) {
    ctx.font = part.font;
    part.width = ctx.measureText(part.text).width;
  }
  const barWidth = parts.reduce((sum, p) => sum + p.width, 0) + gap * 2 + padding * 2;
  let x = (width - barWidth) / 2;
  fillBox(ctx, x, 10, barWidth, 40, 14);
  x += padding;
  for (const part of parts) {
    ctx.font = part.font;
    ctx.fillStyle = part.color;
    ctx.fillText(part.text, x, 30);
    x += part.width + gap;
  }

  // FPS and latency, always shown.
  ctx.font = 'bold 14px sans-serif';
  const perf = `${hud.fps.toFixed(0)} FPS · ${hud.latencyMs.toFixed(0)} ms`;
  fillBox(ctx, 10, height - 38, ctx.measureText(perf).width + 20, 28, 8);
  ctx.fillStyle = '#fff';
  ctx.fillText(perf, 20, height - 24);

  if (hud.recordingMs !== null) {
    const rec = `REC ${formatClock(hud.recordingMs)}`;
    const recWidth = ctx.measureText(rec).width + 40;
    fillBox(ctx, width - recWidth - 10, 14, recWidth, 32, 14);
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath();
    ctx.arc(width - recWidth + 6, 30, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(rec, width - recWidth + 18, 30);
  }

  if (hud.whistleSide) {
    const isLeft = hud.whistleSide === 'left';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.lineWidth = 4;
    ctx.strokeStyle = HUD_BG;
    ctx.fillStyle = HUD_ACCENT;
    const cue = isLeft ? '((( peluit dari kiri' : 'peluit dari kanan )))';
    const cueX = isLeft ? 16 : width - 16;
    ctx.strokeText(cue, cueX, 72);
    ctx.fillText(cue, cueX, 72);
  }

  ctx.restore();
}

/**
 * Debug view: hand landmarks, palm center and direction, and the numbers behind
 * catch/parry (openness, speed) and shouts (mic RMS). Uses only renderer.ctx.
 * @param {{ctx: CanvasRenderingContext2D}} renderer
 * @param {{
 *   landmarks: Array<Array<{x: number, y: number}>>,
 *   hands: Array<{center: {x: number, y: number}, size: number, angle: number,
 *     openness: number, speed: number, isOpen: boolean}>,
 *   rms: number
 * }} debug - landmarks as MediaPipe gives them (0..1, not mirrored);
 *   hands from the tracker (canvas pixels, already mirrored)
 */
export function drawDebugPanel(renderer, debug) {
  const { ctx } = renderer;
  const { width, height } = ctx.canvas;
  ctx.save();

  ctx.fillStyle = '#ff3b5c';
  for (const hand of debug.landmarks) {
    for (const p of hand) {
      ctx.beginPath();
      ctx.arc((1 - p.x) * width, p.y * height, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.font = 'bold 14px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#00e676';
  ctx.lineWidth = 2;
  debug.hands.forEach((hand, i) => {
    const { x, y } = hand.center;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(hand.angle) * hand.size, y - Math.cos(hand.angle) * hand.size);
    ctx.stroke();
    // Number next to the circle ties it to its row in the panel.
    ctx.fillStyle = '#00e676';
    ctx.fillText(`${i + 1}`, x + 14, y);
  });

  const rows = [
    `Mic ${debug.rms.toFixed(2)}`,
    ...debug.hands.map(
      (hand, i) =>
        `${i + 1}. ${hand.isOpen ? 'Terbuka' : 'Kepal'} ${hand.openness.toFixed(2)} | ` +
        `Cepat ${hand.speed.toFixed(2)} | ${((hand.angle * 180) / Math.PI).toFixed(0)}°`,
    ),
  ];
  ctx.font = '14px ui-monospace, Consolas, monospace';
  const panelWidth = Math.max(...rows.map((r) => ctx.measureText(r).width)) + 20;
  const top = 92;
  fillBox(ctx, 10, top, panelWidth, rows.length * 22 + 12, 8);
  ctx.fillStyle = '#fff';
  rows.forEach((row, i) => ctx.fillText(row, 20, top + 17 + i * 22));

  ctx.restore();
}
