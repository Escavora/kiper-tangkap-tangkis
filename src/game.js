/**
 * Aturan game: kalibrasi, jadwal tendangan, tangkap/tangkis, kebobolan, skor.
 */

export const SCORE = {
  CATCH: 3,
  PARRY: 1,
};

/** Batas waktu dari telapak terbuka ke menggenggam agar tangkapan sah. */
export const CATCH_WINDOW_MS = 300;

/** Rentang skala bola yang bisa ditangkap atau ditangkis. */
export const HIT_ZONE = { min: 0.8, max: 1.0 };

/** Batas power-up teriakan. */
export const SHOUT = {
  MAX_PER_ROUND: 3,
  DURATION_MS: 2000,
};

/** Peluit bunyi sekian ms sebelum tendangan. */
export const WHISTLE_LEAD_MS = 500;

/** Jeda acak sebelum tendangan (harus >= WHISTLE_LEAD_MS). */
export const KICK_DELAY_MS = { min: 1500, max: 3500 };

/** Rentang x sasaran, sebagai pecahan lebar canvas. */
export const TARGET_X_RANGE = { min: 0.15, max: 0.85 };

/** Rentang y sasaran (pecahan tinggi canvas), berpusat di BALL_PATH.startY. */
export const TARGET_Y_RANGE = { min: 0.15, max: 0.75 };

/**
 * Lama bola terbang (acak) dari jauh (startScale) sampai layar (skala 1).
 * Hit zone = seperempat terakhir, jadi min 1200 masih memberi 300 ms untuk bereaksi.
 */
export const BALL_FLIGHT_MS = { min: 1200, max: 2000 };

/** Lintasan bola: mulai kecil dekat horizon (startY = pecahan tinggi canvas). */
export const BALL_PATH = { startScale: 0.2, startY: 0.45 };

const randomIn = ({ min, max }) => min + Math.random() * (max - min);

/** Jenis event yang dikeluarkan update(). */
export const EVENTS = {
  WHISTLE: 'whistle',
  KICK: 'kick',
  CATCH: 'catch',
  PARRY: 'parry',
  SHOUT: 'shout',
  GOAL: 'goal',
};

/**
 * @returns {object} state awal game
 */
export function createGame() {
  return {
    score: 0,
    /** Jumlah penyelamatan (diisi C3) dan kebobolan, untuk HUD. */
    saves: 0,
    conceded: 0,
    shoutsLeft: SHOUT.MAX_PER_ROUND,
    /** 'idle' (belum ada jadwal) | 'waiting' (sebelum tendangan) | 'flying' (bola melayang) */
    phase: 'idle',
    /** Batas per pemain, diisi calibrate() (A5). */
    calibration: { openMin: null, fistMax: null },
    /** Bola pseudo-3D: x/y dalam piksel canvas, scale 0..1 (1 = sampai layar). */
    ball: { x: 0, y: 0, scale: 0, active: false, inHitZone: false },
    /** Tendangan saat ini: sasaran dalam piksel, side ('left' | 'right'), pan -1..1. */
    kick: null,
    waitMs: 0,
    flightMs: 0,
    whistleFired: false,
    canvas: { width: 640, height: 480 },
  };
}

/** Batas buka/kepal sebelum kalibrasi (hasil ukur: buka 1.03, kepal 0.24). */
export const DEFAULT_OPEN_THRESHOLD = 0.6;

/**
 * Menyimpan nilai openness pemain untuk telapak terbuka atau kepalan.
 * @param {object} game
 * @param {'open' | 'fist'} pose
 * @param {number} openness
 */
export function calibrate(game, pose, openness) {
  if (pose === 'open') game.calibration.openMin = openness;
  else if (pose === 'fist') game.calibration.fistMax = openness;
}

/**
 * Batas buka/kepal: titik tengah hasil kalibrasi. Pakai default kalau belum
 * kalibrasi atau kepalan terbaca lebih terbuka.
 * @param {object} game
 * @returns {number}
 */
export function getOpenThreshold(game) {
  const { openMin, fistMax } = game.calibration;
  if (openMin === null || fistMax === null || openMin <= fistMax) return DEFAULT_OPEN_THRESHOLD;
  return (openMin + fistMax) / 2;
}

/**
 * @param {object} game
 * @param {number} openness
 * @returns {boolean} true kalau dihitung telapak terbuka
 */
export function isHandOpen(game, openness) {
  return openness > getOpenThreshold(game);
}

/**
 * Memilih sasaran acak lalu menjadwalkan peluit + tendangan.
 * @param {object} game
 * @param {number} canvasWidth
 */
export function scheduleKick(game, canvasWidth, canvasHeight = canvasWidth * 0.75) {
  game.canvas = { width: canvasWidth, height: canvasHeight };

  const targetX = canvasWidth * randomIn(TARGET_X_RANGE);
  game.kick = {
    targetX,
    targetY: canvasHeight * randomIn(TARGET_Y_RANGE),
    durationMs: randomIn(BALL_FLIGHT_MS),
    side: targetX < canvasWidth / 2 ? 'left' : 'right',
    // Rumus sesuai proposal: pan = (x_target / width) * 2 - 1.
    pan: (targetX / canvasWidth) * 2 - 1,
  };

  game.phase = 'waiting';
  game.waitMs = randomIn(KICK_DELAY_MS);
  game.flightMs = 0;
  game.whistleFired = false;
  game.ball = { x: canvasWidth / 2, y: canvasHeight * BALL_PATH.startY, scale: 0, active: false, inHitZone: false };
}

/**
 * Memajukan game satu frame dan mengembalikan event yang terjadi.
 * @param {object} game
 * @param {Array<{center: {x: number, y: number}, openness: number, speed: number}>} hand
 * @param {{rms: number}} audio
 * @param {number} dt - waktu berlalu (ms)
 * @returns {Array<{type: string, payload?: object}>}
 */
export function update(game, hand, audio, dt) {
  const events = [];
  const { width, height } = game.canvas;

  if (game.phase === 'idle') {
    scheduleKick(game, width, height);
    return events;
  }

  if (game.phase === 'waiting') {
    game.waitMs -= dt;

    if (!game.whistleFired && game.waitMs <= WHISTLE_LEAD_MS) {
      game.whistleFired = true;
      events.push({ type: EVENTS.WHISTLE, payload: { side: game.kick.side, pan: game.kick.pan } });
    }

    if (game.waitMs <= 0) {
      game.phase = 'flying';
      game.flightMs = 0;
      game.ball.active = true;
      events.push({ type: EVENTS.KICK, payload: { side: game.kick.side, pan: game.kick.pan } });
    }
    return events;
  }

  // phase === 'flying': bola membesar mendekati layar.
  game.flightMs += dt;
  const { ball, kick } = game;
  const t = Math.min(game.flightMs / kick.durationMs, 1);

  ball.scale = BALL_PATH.startScale + (1 - BALL_PATH.startScale) * t;
  ball.x = width / 2 + (kick.targetX - width / 2) * t;
  const startY = height * BALL_PATH.startY;
  ball.y = startY + (kick.targetY - startY) * t;
  ball.inHitZone = ball.scale >= HIT_ZONE.min && ball.scale <= HIT_ZONE.max;

  // TODO (C3): cek tangkap/tangkis dengan `hand` saat ball.inHitZone; tambah game.saves.
  // TODO (C4): power-up teriakan dari `audio.rms`.

  if (t >= 1) {
    // Bola sampai layar tanpa dihentikan.
    ball.active = false;
    ball.inHitZone = false;
    game.conceded += 1;
    events.push({ type: EVENTS.GOAL, payload: { side: kick.side } });
    scheduleKick(game, width, height);
  }

  return events;
}

/** Mereset skor dan jatah teriak untuk ronde baru. */
export function resetRound(game) {
  game.score = 0;
  game.saves = 0;
  game.conceded = 0;
  game.shoutsLeft = SHOUT.MAX_PER_ROUND;
  game.phase = 'idle';
  game.kick = null;
  game.waitMs = 0;
  game.flightMs = 0;
  game.whistleFired = false;
  game.ball = { x: 0, y: 0, scale: 0, active: false, inHitZone: false };
}
