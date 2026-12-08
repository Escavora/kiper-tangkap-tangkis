/**
 * Game rules: calibration, kick scheduling, catch/parry detection,
 * conceded goals, and scoring.
 */

export const SCORE = {
  CATCH: 3,
  PARRY: 1,
};

/** Window between open palm and grip for a valid catch. */
export const CATCH_WINDOW_MS = 300;

/** Ball scale range in which it can be caught or parried. */
export const HIT_ZONE = { min: 0.8, max: 1.0 };

/** Shout power-up limits. */
export const SHOUT = {
  MAX_PER_ROUND: 3,
  DURATION_MS: 2000,
};

/** Whistle cue plays this long before each kick. */
export const WHISTLE_LEAD_MS = 500;

/** Random delay before each kick (must be >= WHISTLE_LEAD_MS). */
export const KICK_DELAY_MS = { min: 1500, max: 3500 };

/** Kick target x range as a fraction of canvas width. */
export const TARGET_X_RANGE = { min: 0.15, max: 0.85 };

/** Kick target y range as a fraction of canvas height, centred on BALL_PATH.startY. */
export const TARGET_Y_RANGE = { min: 0.15, max: 0.75 };

/**
 * Random time for the ball to travel from far away (scale startScale) to the screen (scale 1).
 * The hit zone is the last quarter of it, so min 1200 still leaves 300 ms to react.
 */
export const BALL_FLIGHT_MS = { min: 1200, max: 2000 };

/** Ball path: starts small near the horizon (startY is a fraction of canvas height). */
export const BALL_PATH = { startScale: 0.2, startY: 0.45 };

const randomIn = ({ min, max }) => min + Math.random() * (max - min);

/** Game event types emitted by update(). */
export const EVENTS = {
  WHISTLE: 'whistle',
  KICK: 'kick',
  CATCH: 'catch',
  PARRY: 'parry',
  SHOUT: 'shout',
  GOAL: 'goal',
};

/**
 * @returns {object} initial game state
 */
export function createGame() {
  return {
    score: 0,
    /** Balls caught or parried (filled in by C3) and goals let in, for the HUD. */
    saves: 0,
    conceded: 0,
    shoutsLeft: SHOUT.MAX_PER_ROUND,
    /** 'idle' (no kick scheduled) | 'waiting' (before kick) | 'flying' (ball in flight) */
    phase: 'idle',
    /** Per-player thresholds, filled in by calibrate() (A5). */
    calibration: { openMin: null, fistMax: null },
    /** Pseudo-3D ball: x/y in canvas pixels, scale 0..1 (1 = reaches the screen). */
    ball: { x: 0, y: 0, scale: 0, active: false, inHitZone: false },
    /** Current kick: target x in pixels, side ('left' | 'right'), pan in -1..1. */
    kick: null,
    waitMs: 0,
    flightMs: 0,
    whistleFired: false,
    canvas: { width: 640, height: 480 },
  };
}

/** Open/fist cut-off until the player calibrates (measured: 1.03 open, 0.24 fist). */
export const DEFAULT_OPEN_THRESHOLD = 0.6;

/**
 * Records the player's typical openness for an open palm or a fist.
 * @param {object} game
 * @param {'open' | 'fist'} pose
 * @param {number} openness
 */
export function calibrate(game, pose, openness) {
  if (pose === 'open') game.calibration.openMin = openness;
  else if (pose === 'fist') game.calibration.fistMax = openness;
}

/**
 * Openness cut-off between fist and open palm: midway between the calibrated
 * values, or the default if calibration is missing or the fist read as more open.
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
 * @returns {boolean} true if the hand counts as an open palm
 */
export function isHandOpen(game, openness) {
  return openness > getOpenThreshold(game);
}

/**
 * Picks a random kick target and schedules the whistle + kick.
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
    // Same formula as the proposal: pan = (x_target / width) * 2 - 1.
    pan: (targetX / canvasWidth) * 2 - 1,
  };

  game.phase = 'waiting';
  game.waitMs = randomIn(KICK_DELAY_MS);
  game.flightMs = 0;
  game.whistleFired = false;
  game.ball = { x: canvasWidth / 2, y: canvasHeight * BALL_PATH.startY, scale: 0, active: false, inHitZone: false };
}

/**
 * Advances the game by one frame and returns the events that occurred.
 * @param {object} game
 * @param {{center: {x: number, y: number}, openness: number, speed: number} | null} hand
 * @param {{rms: number}} audio
 * @param {number} dt - elapsed time in ms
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

  // phase === 'flying': the ball grows toward the screen.
  game.flightMs += dt;
  const { ball, kick } = game;
  const t = Math.min(game.flightMs / kick.durationMs, 1);

  ball.scale = BALL_PATH.startScale + (1 - BALL_PATH.startScale) * t;
  ball.x = width / 2 + (kick.targetX - width / 2) * t;
  const startY = height * BALL_PATH.startY;
  ball.y = startY + (kick.targetY - startY) * t;
  ball.inHitZone = ball.scale >= HIT_ZONE.min && ball.scale <= HIT_ZONE.max;

  // TODO (C3): check catch/parry against `hand` while ball.inHitZone; add 1 to game.saves.
  // TODO (C4): shout power-up from `audio.rms`.

  if (t >= 1) {
    // Ball reached the screen without being stopped.
    ball.active = false;
    ball.inHitZone = false;
    game.conceded += 1;
    events.push({ type: EVENTS.GOAL, payload: { side: kick.side } });
    scheduleKick(game, width, height);
  }

  return events;
}

/** Resets score and shout counter for a new round. */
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
