/**
 * Hand tracking with MediaPipe Tasks Vision (Hand Landmarker)
 * and helpers to derive palm center, hand size, openness, and velocity.
 */

// Imported inside initHandLandmarker so the math below also loads in Node tests.
const BUNDLE_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs';
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/** Landmark indices used to compute the palm center. */
export const PALM_LANDMARKS = [0, 5, 9, 17];

/** Fingertip landmark indices used to compute openness. */
export const FINGERTIP_LANDMARKS = [8, 12, 16, 20];

/** Max consecutive frames to reuse the last position when a hand is lost. */
export const MAX_LOST_FRAMES = 2;

/** Weight of the newest position when smoothing (1 = no smoothing). */
export const SMOOTH_ALPHA = 0.5;

/**
 * Loads the Hand Landmarker model.
 * @returns {Promise<object>} HandLandmarker instance
 */
export async function initHandLandmarker() {
  const { FilesetResolver, HandLandmarker } = await import(BUNDLE_URL);
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    // Two hands so a two-palm clamp on the ball can count as a catch.
    numHands: 2,
  });

  try {
    return await HandLandmarker.createFromOptions(vision, options('GPU'));
  } catch {
    // Some laptops lack WebGL2 support for the GPU delegate.
    return HandLandmarker.createFromOptions(vision, options('CPU'));
  }
}

/**
 * Runs detection on the current video frame.
 * @param {object} landmarker
 * @param {HTMLVideoElement} videoEl
 * @param {DOMHighResTimeStamp} timestamp
 * @returns {Array<Array<{x: number, y: number, z: number}>>} landmarks per hand
 */
export function detectHands(landmarker, videoEl, timestamp) {
  // No decoded frame yet (HAVE_CURRENT_DATA = 2), so there is nothing to detect.
  if (videoEl.readyState < 2) return [];
  return landmarker.detectForVideo(videoEl, timestamp).landmarks;
}

/**
 * Palm center = mean of landmarks 0, 5, 9, 17.
 * @param {Array<{x: number, y: number}>} landmarks
 * @returns {{x: number, y: number}}
 */
export function getPalmCenter(landmarks) {
  const sum = PALM_LANDMARKS.reduce(
    (acc, i) => ({ x: acc.x + landmarks[i].x, y: acc.y + landmarks[i].y }),
    { x: 0, y: 0 },
  );
  return { x: sum.x / PALM_LANDMARKS.length, y: sum.y / PALM_LANDMARKS.length };
}

/**
 * Hand size = distance from landmark 0 to 9 (scale reference).
 * @param {Array<{x: number, y: number}>} landmarks
 * @returns {number}
 */
export function getHandSize(landmarks) {
  return Math.hypot(landmarks[9].x - landmarks[0].x, landmarks[9].y - landmarks[0].y);
}

/**
 * Openness = mean fingertip-to-palm-center distance / hand size.
 * @param {Array<{x: number, y: number}>} landmarks
 * @returns {number}
 */
export function getOpenness(landmarks) {
  const center = getPalmCenter(landmarks);
  const size = getHandSize(landmarks);
  if (!size) return 0;
  const total = FINGERTIP_LANDMARKS.reduce(
    (sum, i) => sum + Math.hypot(landmarks[i].x - center.x, landmarks[i].y - center.y),
    0,
  );
  return total / FINGERTIP_LANDMARKS.length / size;
}

/**
 * Velocity = palm displacement between frames / hand size.
 * @param {{x: number, y: number}} prevCenter
 * @param {{x: number, y: number}} currCenter
 * @param {number} handSize
 * @returns {{vx: number, vy: number, speed: number}}
 */
export function getHandVelocity(prevCenter, currCenter, handSize) {
  if (!handSize) return { vx: 0, vy: 0, speed: 0 };
  const vx = (currCenter.x - prevCenter.x) / handSize;
  const vy = (currCenter.y - prevCenter.y) / handSize;
  return { vx, vy, speed: Math.hypot(vx, vy) };
}

/**
 * Exponential moving average for smoothing a 2D point.
 * @param {{x: number, y: number}} prev
 * @param {{x: number, y: number}} next
 * @param {number} alpha
 * @returns {{x: number, y: number}}
 */
export function smoothPoint(prev, next, alpha) {
  return {
    x: prev.x + (next.x - prev.x) * alpha,
    y: prev.y + (next.y - prev.y) * alpha,
  };
}

/**
 * Follows up to two hands across camera frames. Call the returned function once
 * per new camera frame (not per screen refresh), because speed is per frame.
 * Output is in mirrored canvas pixels, the same space as the game's ball.
 * angle is in radians for ctx.rotate: 0 = fingers up, positive = clockwise.
 * A hand keeps its place in the returned array while it stays tracked.
 * shortcut: hands are matched by distance only, so two crossing hands can swap;
 * use MediaPipe handedness if that shows up in play.
 * @param {number} width - canvas width
 * @param {number} height - canvas height
 * @returns {(hands: Array<Array<{x: number, y: number}>>) => Array<{
 *   center: {x: number, y: number}, size: number, openness: number,
 *   angle: number, vx: number, vy: number, speed: number
 * }>}
 */
export function createHandTracker(width, height) {
  // One entry per tracked hand: { hand, lost }.
  let tracks = [];

  const measure = (points, track) => {
    const size = getHandSize(points);
    const raw = getPalmCenter(points);
    const prev = track?.hand.center;
    const center = prev ? smoothPoint(prev, raw, SMOOTH_ALPHA) : raw;
    const velocity = getHandVelocity(prev ?? center, center, size);
    // Movement across dropped frames is spread over them.
    const frames = (track?.lost ?? 0) + 1;
    return {
      lost: 0,
      hand: {
        center,
        size,
        openness: getOpenness(points),
        angle: Math.atan2(points[9].x - points[0].x, points[0].y - points[9].y),
        vx: velocity.vx / frames,
        vy: velocity.vy / frames,
        speed: velocity.speed / frames,
      },
    };
  };

  return (detected) => {
    // Pixels, not 0..1, so distances are not squashed by the 4:3 frame.
    const candidates = detected.map((hand) =>
      hand.map((p) => ({ x: (1 - p.x) * width, y: p.y * height })),
    );

    // MediaPipe may swap the order of two hands, so pair the closest ones first.
    const pairs = tracks
      .flatMap((track) =>
        candidates.map((points) => {
          const c = getPalmCenter(points);
          const distance = Math.hypot(c.x - track.hand.center.x, c.y - track.hand.center.y);
          return { track, points, distance };
        }),
      )
      .sort((a, b) => a.distance - b.distance);
    const matches = new Map();
    const used = new Set();
    for (const { track, points } of pairs) {
      if (matches.has(track) || used.has(points)) continue;
      matches.set(track, points);
      used.add(points);
    }

    tracks = [
      ...tracks.map((track) => {
        const points = matches.get(track);
        if (points) return measure(points, track);
        // Hold the last position; zero speed so it can never count as a swing.
        return { lost: track.lost + 1, hand: { ...track.hand, vx: 0, vy: 0, speed: 0 } };
      }),
      ...candidates.filter((points) => !used.has(points)).map((points) => measure(points)),
    ].filter((track) => track.lost <= MAX_LOST_FRAMES);

    return tracks.map((track) => track.hand);
  };
}
