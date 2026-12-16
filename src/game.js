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
  /** Volume mic (RMS) yang dihitung teriakan; sama dengan SHOUT_THRESHOLD di audio_fx.js. */
  RMS_THRESHOLD: 0.15,
  /** Jeda setelah power-up habis sebelum teriakan berikutnya dihitung. */
  COOLDOWN_MS: 1000,
  /** Selama power-up aktif, sarung dan jangkauan tangan membesar sekian kali. */
  REACH_BOOST: 1.8,
};

/** Jangkauan tangan = ukuran tangan × HAND_REACH + BALL_RADIUS_PX (piksel canvas). */
export const HAND_REACH = 2.0;
export const BALL_RADIUS_PX = 24;

/**
 * Kecepatan tangan (satuan ukuran tangan per frame kamera) yang dihitung ayunan.
 * Sengaja rendah: ayunan yang terlalu cepat membuat gambar tangan blur dan landmark
 * hilang, jadi kecepatan tinggi tidak sempat terbaca. Lihat angka "Cepat" di panel
 * Debug lalu sesuaikan.
 */
export const PARRY_MIN_SPEED = 0.12;

/** Setelah ditepis, bola melayang menjauh selama DEFLECT_MS dengan kecepatan ini (piksel/detik). */
export const DEFLECT_MS = 500;
export const DEFLECT_SPEED = 700;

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
 * Hit zone = seperempat terakhir, jadi min 1500 memberi ±375 ms untuk bereaksi.
 */
export const BALL_FLIGHT_MS = { min: 1500, max: 2300 };

/**
 * Tingkat kesulitan, dipilih sebelum main. Kecepatan easy = perilaku awal game.
 * curveChance: peluang bola berbelok sekali di tengah lintasan;
 * curveX: jauh beloknya (pecahan lebar canvas), selalu ke arah sisi seberang.
 */
export const LEVELS = {
  easy: { flightMs: BALL_FLIGHT_MS, kickDelayMs: KICK_DELAY_MS, curveChance: 0.15, curveX: 0.15 },
  medium: { flightMs: { min: 1100, max: 1700 }, kickDelayMs: { min: 1200, max: 2800 }, curveChance: 0.4, curveX: 0.2 },
  hard: { flightMs: { min: 800, max: 1200 }, kickDelayMs: { min: 1000, max: 2000 }, curveChance: 0.8, curveX: 0.35 },
};

/** Belokan terjadi di rentang t ini, sebelum bola masuk hit zone. */
export const CURVE_AT = { min: 0.35, max: 0.55 };

/** Lintasan bola: mulai kecil dekat horizon (startY = pecahan tinggi canvas). */
export const BALL_PATH = { startScale: 0.2, startY: 0.45 };

/**
 * Ronde berjalan sampai pemain menang atau kalah:
 * - menang kalau skor mencapai WIN_SCORE, atau menahan bola (tangkap/tepis) WIN_STREAK kali
 *   berturut-turut tanpa kebobolan, mana yang lebih dulu;
 * - kalah kalau kebobolan MAX_CONCEDED kali. Kebobolan juga mereset beruntun ke 0. Hasil muncul RESULT_DELAY_MS setelah bola terakhir
 * (supaya animasi dan bunyinya selesai), lalu game menunggu pemain memilih Main lagi
 * (resetRound) atau Selesai; pilihannya diatur main.js.
 */
export const ROUND = { WIN_SCORE: 20, WIN_STREAK: 5, MAX_CONCEDED: 3, RESULT_DELAY_MS: 1200 };

/**
 * Hitungan mundur sebelum tendangan pertama tiap ronde: FROM, ..., 1 (STEP_MS per angka),
 * lalu "MULAI!" selama GO_MS. Memberi pemain waktu berdiri di posisi dan mengangkat tangan.
 */
export const COUNTDOWN = { FROM: 3, STEP_MS: 1000, GO_MS: 600 };

const randomIn = ({ min, max }) => min + Math.random() * (max - min);

/** Jenis event yang dikeluarkan update(). */
export const EVENTS = {
  WHISTLE: 'whistle',
  KICK: 'kick',
  CATCH: 'catch',
  PARRY: 'parry',
  SHOUT: 'shout',
  GOAL: 'goal',
  ROUND_END: 'roundEnd',
  /** payload.value: angka yang baru tampil (FROM..1), 0 = "MULAI!". */
  COUNTDOWN: 'countdown',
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
    /** Penyelamatan berturut-turut sejak kebobolan terakhir; menang di ROUND.WIN_STREAK. */
    streak: 0,
    shoutsLeft: SHOUT.MAX_PER_ROUND,
    /** 'countdown' (hitung mundur awal ronde) | 'idle' (belum ada jadwal) | 'waiting' (sebelum tendangan) | 'flying' (bola melayang)
     *  | 'deflect' (bola memantul setelah ditepis) | 'result' (ronde selesai, hasil tampil) */
    phase: 'idle',
    /** Batas per pemain, diisi calibrate() (A5). */
    calibration: { openMin: null, fistMax: null },
    /** Kunci LEVELS; diisi main.js sebelum main dan dipertahankan resetRound. */
    level: 'easy',
    /** Bola pseudo-3D: x/y dalam piksel canvas, scale 0..1 (1 = sampai layar). */
    ball: { x: 0, y: 0, scale: 0, active: false, inHitZone: false },
    /** Tendangan saat ini: sasaran dalam piksel, side ('left' | 'right'), pan -1..1. */
    kick: null,
    waitMs: 0,
    flightMs: 0,
    whistleFired: false,
    canvas: { width: 640, height: 480 },
    /** Jam game (ms), dipakai untuk jendela tangkap 300 ms. */
    clockMs: 0,
    /** Kapan terakhir ada telapak terbuka dekat bola (null = belum ada). */
    lastOpenNearMs: null,
    /** Sisa waktu power-up teriak dan jeda sebelum teriakan berikutnya (ms). */
    shoutMs: 0,
    shoutCooldownMs: 0,
    /** Bola yang ditepis: { vx, vy, msLeft } selama phase 'deflect'. */
    deflect: null,
    /** Hasil ronde selama phase 'result': { won, wonBy, saves, conceded, score, elapsedMs, shown }. */
    roundResult: null,
    /** Hitungan mundur selama phase 'countdown': { elapsedMs, value } (value = angka tampil). */
    countdown: null,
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

  const level = LEVELS[game.level];
  const targetX = canvasWidth * randomIn(TARGET_X_RANGE);
  // Belokan ke arah sisi seberang, tetap di dalam rentang sasaran.
  const toward = targetX < canvasWidth / 2 ? 1 : -1;
  const curve = Math.random() < level.curveChance
    ? {
        atT: randomIn(CURVE_AT),
        targetX: Math.min(Math.max(targetX + toward * level.curveX * canvasWidth,
          canvasWidth * TARGET_X_RANGE.min), canvasWidth * TARGET_X_RANGE.max),
      }
    : null;
  game.kick = {
    targetX,
    targetY: canvasHeight * randomIn(TARGET_Y_RANGE),
    durationMs: randomIn(level.flightMs),
    curve,
    side: targetX < canvasWidth / 2 ? 'left' : 'right',
    // Rumus sesuai proposal: pan = (x_target / width) * 2 - 1.
    pan: (targetX / canvasWidth) * 2 - 1,
  };

  game.phase = 'waiting';
  game.waitMs = randomIn(level.kickDelayMs);
  game.flightMs = 0;
  game.whistleFired = false;
  game.lastOpenNearMs = null;
  game.deflect = null;
  game.ball = { x: canvasWidth / 2, y: canvasHeight * BALL_PATH.startY, scale: 0, active: false, inHitZone: false };
}

/** Jangkauan sebuah tangan terhadap bola, membesar saat power-up teriak aktif. */
function handReach(game, hand) {
  return (hand.size * HAND_REACH + BALL_RADIUS_PX) * getGloveBoost(game);
}

/**
 * Pengali ukuran sarung dan jangkauan: SHOUT.REACH_BOOST saat power-up aktif, selain itu 1.
 * @param {object} game
 * @returns {number}
 */
export function getGloveBoost(game) {
  return game.shoutMs > 0 ? SHOUT.REACH_BOOST : 1;
}

/** Teriakan melewati batas volume memulai power-up (maks. SHOUT.MAX_PER_ROUND per ronde). */
function checkShout(game, audio, events) {
  if (!audio || audio.rms < SHOUT.RMS_THRESHOLD) return;
  if (game.shoutsLeft <= 0 || game.shoutCooldownMs > 0) return;
  game.shoutsLeft -= 1;
  game.shoutMs = SHOUT.DURATION_MS;
  game.shoutCooldownMs = SHOUT.DURATION_MS + SHOUT.COOLDOWN_MS;
  events.push({ type: EVENTS.SHOUT, payload: { remaining: game.shoutsLeft } });
}

/**
 * Memeriksa tangkap atau tangkis saat bola di hit zone.
 * Tangkap: telapak terbuka lalu menggenggam dalam CATCH_WINDOW_MS, atau dua tangan
 * mengapit bola. Tangkap lebih diutamakan. Tangkis: tangan cepat melewati bola.
 * @returns {{type: string, payload: object} | null}
 */
function checkSave(game, hands) {
  const { ball } = game;
  const near = hands.filter(
    (hand) => Math.hypot(hand.center.x - ball.x, hand.center.y - ball.y) <= handReach(game, hand),
  );
  // Dipakai drawBall: cincin target berubah warna saat ada tangan dalam jangkauan.
  ball.touched = near.length > 0;
  if (!near.length) return null;

  const open = (hand) => isHandOpen(game, hand.openness);
  if (near.some(open)) game.lastOpenNearMs = game.clockMs;

  const xs = near.map((hand) => hand.center.x);
  const clamped = near.length >= 2 && ball.x >= Math.min(...xs) && ball.x <= Math.max(...xs);
  const gripped =
    near.some((hand) => !open(hand)) &&
    game.lastOpenNearMs !== null &&
    game.clockMs - game.lastOpenNearMs <= CATCH_WINDOW_MS;

  // payload dipakai renderer: posisi bola, poin, dan pusat tangan yang kena (untuk animasi).
  const origin = { x: ball.x, y: ball.y, scale: ball.scale };
  const centers = (list) => list.map((hand) => ({ ...hand.center }));
  if (clamped || gripped) {
    game.score += SCORE.CATCH;
    game.saves += 1;
    game.streak += 1;
    const holders = clamped ? near : near.filter((hand) => !open(hand));
    return { type: EVENTS.CATCH, payload: { ...origin, points: SCORE.CATCH, hands: centers(holders) } };
  }

  const fastest = near.reduce((a, b) => (b.speed > a.speed ? b : a));
  if (fastest.speed < PARRY_MIN_SPEED) return null;

  // Bola terpental searah ayunan; kalau tangan hampir diam, menjauh dari telapak.
  let dx = fastest.vx;
  let dy = fastest.vy;
  if (Math.hypot(dx, dy) < 1e-6) {
    dx = ball.x - fastest.center.x;
    dy = ball.y - fastest.center.y;
  }
  const length = Math.hypot(dx, dy) || 1;
  const vx = (dx / length) * DEFLECT_SPEED;
  const vy = (dy / length) * DEFLECT_SPEED;

  game.score += SCORE.PARRY;
  game.saves += 1;
  game.streak += 1;
  game.phase = 'deflect';
  game.deflect = { vx, vy, msLeft: DEFLECT_MS };
  ball.inHitZone = false;
  const hitters = near.filter((hand) => hand.speed >= PARRY_MIN_SPEED);
  return { type: EVENTS.PARRY, payload: { ...origin, vx, vy, points: SCORE.PARRY, hands: centers(hitters) } };
}

/**
 * Cara pemain memenangkan ronde, kalau sudah menang.
 * @param {object} game
 * @returns {'streak' | 'score' | null} 'streak' kalau beruntun ROUND.WIN_STREAK,
 *   'score' kalau skor ROUND.WIN_SCORE (beruntun didahulukan kalau keduanya tercapai)
 */
export function getWinReason(game) {
  if (game.streak >= ROUND.WIN_STREAK) return 'streak';
  if (game.score >= ROUND.WIN_SCORE) return 'score';
  return null;
}

/**
 * Setelah satu tendangan selesai: tutup ronde kalau pemain sudah menang (getWinReason)
 * atau kebobolan sudah ROUND.MAX_CONCEDED, selain itu jadwalkan tendangan berikutnya.
 */
function finishKick(game) {
  const wonBy = getWinReason(game);
  const won = wonBy !== null;
  if (!won && game.conceded < ROUND.MAX_CONCEDED) {
    scheduleKick(game, game.canvas.width, game.canvas.height);
    return;
  }
  game.phase = 'result';
  game.ball = { ...game.ball, active: false, inHitZone: false };
  game.deflect = null;
  game.roundResult = {
    won,
    wonBy,
    saves: game.saves,
    conceded: game.conceded,
    score: game.score,
    elapsedMs: 0,
    shown: false,
  };
}

/**
 * Memulai hitungan mundur; tendangan pertama baru dijadwalkan setelah "MULAI!".
 * Dipanggil main.js saat Mulai dan Main lagi (setelah resetRound).
 * @param {object} game
 */
export function startCountdown(game) {
  game.phase = 'countdown';
  game.countdown = { elapsedMs: 0, value: null };
}

/**
 * Angka hitung mundur pada waktu tertentu.
 * @param {number} elapsedMs - waktu sejak hitungan mulai
 * @returns {number} COUNTDOWN.FROM..1, atau 0 untuk "MULAI!"
 */
export function getCountdownValue(elapsedMs) {
  return Math.max(0, COUNTDOWN.FROM - Math.floor(elapsedMs / COUNTDOWN.STEP_MS));
}

/** Phase 'countdown': umumkan tiap angka baru, lalu lanjut ke jadwal tendangan pertama. */
function updateCountdown(game, dt, events) {
  const countdown = game.countdown;
  const announce = (value) => {
    if (value === countdown.value) return;
    countdown.value = value;
    events.push({ type: EVENTS.COUNTDOWN, payload: { value } });
  };
  announce(getCountdownValue(countdown.elapsedMs));
  countdown.elapsedMs += dt;
  if (countdown.elapsedMs < COUNTDOWN.FROM * COUNTDOWN.STEP_MS + COUNTDOWN.GO_MS) return;
  // Frame yang sangat lambat bisa melompati "MULAI!"; tetap diumumkan sebelum selesai.
  announce(0);
  game.countdown = null;
  game.phase = 'idle';
}

/** Phase 'result': umumkan hasil setelah jeda, lalu tunggu sampai resetRound dipanggil. */
function updateResult(game, dt, events) {
  const result = game.roundResult;
  result.elapsedMs += dt;
  if (!result.shown && result.elapsedMs >= ROUND.RESULT_DELAY_MS) {
    result.shown = true;
    const { won, wonBy, saves, conceded, score } = result;
    events.push({ type: EVENTS.ROUND_END, payload: { won, wonBy, saves, conceded, score } });
  }
}

/**
 * Memajukan game satu frame dan mengembalikan event yang terjadi.
 * @param {object} game
 * @param {Array<{center: {x: number, y: number}, size: number, openness: number,
 *   vx: number, vy: number, speed: number}> | null} hands - tangan dari tracker (0-2)
 * @param {{rms: number}} audio
 * @param {number} dt - waktu berlalu (ms)
 * @returns {Array<{type: string, payload?: object}>}
 */
export function update(game, hands, audio, dt) {
  const events = [];
  const { width, height } = game.canvas;

  game.clockMs += dt;
  game.shoutMs = Math.max(0, game.shoutMs - dt);
  game.shoutCooldownMs = Math.max(0, game.shoutCooldownMs - dt);

  if (game.phase === 'idle') {
    scheduleKick(game, width, height);
    return events;
  }

  // Selama hasil tampil tidak ada tendangan, dan teriakan tidak memakan jatah.
  if (game.phase === 'result') {
    updateResult(game, dt, events);
    return events;
  }

  // Selama hitung mundur belum ada tendangan, dan teriakan tidak memakan jatah.
  if (game.phase === 'countdown') {
    updateCountdown(game, dt, events);
    return events;
  }

  checkShout(game, audio, events);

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

  if (game.phase === 'deflect') {
    const { ball, deflect } = game;
    ball.x += (deflect.vx * dt) / 1000;
    ball.y += (deflect.vy * dt) / 1000;
    deflect.msLeft -= dt;
    if (deflect.msLeft <= 0) finishKick(game);
    return events;
  }

  // phase === 'flying': bola melaju ke bidang gawang (scale 0.2 -> 1).
  game.flightMs += dt;
  const { ball, kick } = game;
  const t = Math.min(game.flightMs / kick.durationMs, 1);

  ball.scale = BALL_PATH.startScale + (1 - BALL_PATH.startScale) * t;
  ball.x = width / 2 + (kick.targetX - width / 2) * t;
  const { curve } = kick;
  if (curve && t > curve.atT) {
    // Setelah titik belok, bola meluncur dari posisinya ke sasaran baru.
    const xAt = width / 2 + (kick.targetX - width / 2) * curve.atT;
    ball.x = xAt + (curve.targetX - xAt) * ((t - curve.atT) / (1 - curve.atT));
  }
  const startY = height * BALL_PATH.startY;
  ball.y = startY + (kick.targetY - startY) * t;
  ball.inHitZone = ball.scale >= HIT_ZONE.min && ball.scale <= HIT_ZONE.max;

  if (ball.inHitZone) {
    const save = checkSave(game, hands ?? []);
    if (save) {
      events.push(save);
      // Tangkap langsung selesai; tangkis selesai setelah bola memantul (phase 'deflect').
      if (save.type === EVENTS.CATCH) finishKick(game);
      return events;
    }
  }

  if (t >= 1) {
    // Bola sampai bidang gawang tanpa dihentikan.
    ball.active = false;
    ball.inHitZone = false;
    game.conceded += 1;
    game.streak = 0;
    events.push({ type: EVENTS.GOAL, payload: { side: ball.x < width / 2 ? 'left' : 'right' } });
    finishKick(game);
  }

  return events;
}

/** Mereset skor, beruntun, dan jatah teriak untuk ronde baru. */
export function resetRound(game) {
  game.score = 0;
  game.saves = 0;
  game.conceded = 0;
  game.streak = 0;
  game.shoutsLeft = SHOUT.MAX_PER_ROUND;
  game.phase = 'idle';
  game.kick = null;
  game.waitMs = 0;
  game.flightMs = 0;
  game.whistleFired = false;
  game.lastOpenNearMs = null;
  game.shoutMs = 0;
  game.shoutCooldownMs = 0;
  game.deflect = null;
  game.roundResult = null;
  game.countdown = null;
  game.ball = { x: 0, y: 0, scale: 0, active: false, inHitZone: false };
}
