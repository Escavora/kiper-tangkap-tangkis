/**
 * Pelacakan tangan dengan MediaPipe Hand Landmarker, plus hitungan
 * pusat telapak, ukuran tangan, openness, dan kecepatan.
 */

// Di-import di dalam initHandLandmarker supaya hitungan di bawah bisa dites di Node.
const BUNDLE_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs';
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/** Indeks landmark untuk pusat telapak. */
export const PALM_LANDMARKS = [0, 5, 9, 17];

/** Indeks landmark ujung jari untuk openness. */
export const FINGERTIP_LANDMARKS = [8, 12, 16, 20];

/** Maks. frame beruntun memakai posisi terakhir saat tangan hilang. */
export const MAX_LOST_FRAMES = 2;

/** Bobot posisi terbaru saat smoothing (1 = tanpa smoothing). */
export const SMOOTH_ALPHA = 0.5;

/**
 * Memuat model Hand Landmarker.
 * @returns {Promise<object>} instance HandLandmarker
 */
export async function initHandLandmarker() {
  const { FilesetResolver, HandLandmarker } = await import(BUNDLE_URL);
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    // Dua tangan, supaya menjepit bola dengan dua telapak bisa dihitung tangkapan.
    numHands: 2,
  });

  try {
    return await HandLandmarker.createFromOptions(vision, options('GPU'));
  } catch {
    // Sebagian laptop tidak mendukung WebGL2 untuk GPU delegate.
    return HandLandmarker.createFromOptions(vision, options('CPU'));
  }
}

/**
 * Menjalankan deteksi pada frame video saat ini.
 * @param {object} landmarker
 * @param {HTMLVideoElement} videoEl
 * @param {DOMHighResTimeStamp} timestamp
 * @returns {Array<Array<{x: number, y: number, z: number}>>} landmark per tangan
 */
export function detectHands(landmarker, videoEl, timestamp) {
  // Belum ada frame untuk dideteksi (HAVE_CURRENT_DATA = 2).
  if (videoEl.readyState < 2) return [];
  return landmarker.detectForVideo(videoEl, timestamp).landmarks;
}

/**
 * Pusat telapak = rata-rata landmark 0, 5, 9, 17.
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
 * Ukuran tangan = jarak landmark 0 ke 9 (acuan skala).
 * @param {Array<{x: number, y: number}>} landmarks
 * @returns {number}
 */
export function getHandSize(landmarks) {
  return Math.hypot(landmarks[9].x - landmarks[0].x, landmarks[9].y - landmarks[0].y);
}

/**
 * Openness = rata-rata jarak ujung jari ke pusat telapak / ukuran tangan.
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
 * Kecepatan = perpindahan telapak antar frame / ukuran tangan.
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
 * Exponential moving average untuk menghaluskan titik 2D.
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
 * Melacak maksimal dua tangan. Panggil fungsi hasilnya sekali per frame kamera
 * (bukan per refresh layar), karena speed dihitung per frame.
 * Keluaran: piksel canvas tercermin, sama dengan koordinat bola.
 * angle (radian, untuk ctx.rotate): 0 = jari ke atas, positif = searah jarum jam.
 * Urutan tangan di array tetap selama masih terlacak.
 * shortcut: tangan dicocokkan lewat jarak saja, jadi dua tangan yang bersilangan
 * bisa tertukar; pakai handedness MediaPipe kalau itu terjadi.
 * @param {number} width - lebar canvas
 * @param {number} height - tinggi canvas
 * @returns {(hands: Array<Array<{x: number, y: number}>>) => Array<{
 *   center: {x: number, y: number}, size: number, openness: number,
 *   angle: number, vx: number, vy: number, speed: number
 * }>}
 */
export function createHandTracker(width, height) {
  // Satu entri per tangan terlacak: { hand, lost }.
  let tracks = [];

  const measure = (points, track) => {
    const size = getHandSize(points);
    const raw = getPalmCenter(points);
    const prev = track?.hand.center;
    const center = prev ? smoothPoint(prev, raw, SMOOTH_ALPHA) : raw;
    const velocity = getHandVelocity(prev ?? center, center, size);
    // Gerakan selama frame hilang dibagi rata ke frame tersebut.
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
    // Pakai piksel, bukan 0..1, supaya jarak tidak gepeng oleh rasio frame.
    const candidates = detected.map((hand) =>
      hand.map((p) => ({ x: (1 - p.x) * width, y: p.y * height })),
    );

    // Urutan tangan dari MediaPipe bisa tertukar, jadi pasangkan yang terdekat dulu.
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
        // Tahan posisi terakhir; speed 0 supaya tidak dihitung ayunan.
        return { lost: track.lost + 1, hand: { ...track.hand, vx: 0, vy: 0, speed: 0 } };
      }),
      ...candidates.filter((points) => !used.has(points)).map((points) => measure(points)),
    ].filter((track) => track.lost <= MAX_LOST_FRAMES);

    return tracks.map((track) => track.hand);
  };
}
