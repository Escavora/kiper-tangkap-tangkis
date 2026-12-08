// Tes logika game.js tanpa browser. Jalankan: node tests/game_sim.mjs
import assert from 'node:assert/strict';
import * as G from '../src/game.js';

const FRAME = 16;
const game = G.createGame();
G.resetRound(game);

let t = 0;
const events = [];
for (let i = 0; i < 1200; i++) {
  for (const e of G.update(game, null, { rms: 0 }, FRAME)) events.push({ ...e, t });
  t += FRAME;
}

const kicks = events.filter((e) => e.type === G.EVENTS.KICK);
const whistles = events.filter((e) => e.type === G.EVENTS.WHISTLE);
const goals = events.filter((e) => e.type === G.EVENTS.GOAL);

// C1: setiap tendangan didahului peluit ~0,5 detik, arah kiri/kanan, pan -1..1
assert.ok(kicks.length >= 3, 'minimal 3 tendangan dalam ~19 detik');
kicks.forEach((k, i) => {
  const lead = k.t - whistles[i].t;
  assert.ok(Math.abs(lead - G.WHISTLE_LEAD_MS) <= FRAME * 2, `peluit ${lead}ms sebelum tendangan`);
  assert.ok(['left', 'right'].includes(k.payload.side));
  assert.ok(k.payload.pan >= -1 && k.payload.pan <= 1);
  assert.equal(k.payload.pan < 0, k.payload.side === 'left');
});

// C2: bola terbang selama rentang BALL_FLIGHT_MS lalu kebobolan, zona tangkap di skala 0,8-1,0
goals.forEach((g, i) => {
  const flight = g.t - kicks[i].t;
  const { min, max } = G.BALL_FLIGHT_MS;
  assert.ok(flight >= min - FRAME * 2 && flight <= max + FRAME * 2, `terbang ${flight}ms`);
});

// Tempo dan tinggi sasaran diacak, dan bola berakhir tepat di sasaran
const durations = new Set();
const directions = new Set();
for (let i = 0; i < 200; i++) {
  const g = G.createGame();
  G.scheduleKick(g, 640, 480);
  const { durationMs, targetX, targetY } = g.kick;
  durations.add(durationMs);
  directions.add(targetY < 480 * G.BALL_PATH.startY ? 'atas' : 'bawah');
  assert.ok(durationMs >= G.BALL_FLIGHT_MS.min && durationMs <= G.BALL_FLIGHT_MS.max);
  assert.ok(targetY >= 480 * G.TARGET_Y_RANGE.min && targetY <= 480 * G.TARGET_Y_RANGE.max);
  G.update(g, null, { rms: 0 }, g.waitMs);
  G.update(g, null, { rms: 0 }, durationMs - 1);
  assert.ok(Math.abs(g.ball.x - targetX) < 1 && Math.abs(g.ball.y - targetY) < 1);
}
assert.ok(durations.size > 1, 'tempo bola bervariasi');
assert.equal(directions.size, 2, 'bola bisa ke atas dan ke bawah');

const g2 = G.createGame();
G.resetRound(g2);
let seenZone = false;
let outOfZoneOk = true;
for (let i = 0; i < 600; i++) {
  G.update(g2, null, { rms: 0 }, FRAME);
  const inRange = g2.ball.scale >= G.HIT_ZONE.min && g2.ball.scale <= G.HIT_ZONE.max;
  if (g2.ball.inHitZone) seenZone = true;
  if (g2.ball.active && g2.ball.inHitZone !== inRange) outOfZoneOk = false;
}
assert.ok(seenZone, 'bola pernah masuk zona tangkap');
assert.ok(outOfZoneOk, 'inHitZone konsisten dengan skala');

// A6: kebobolan dihitung untuk HUD
assert.equal(game.conceded, goals.length, 'kebobolan = jumlah event goal');

// resetRound
game.score = 5;
game.saves = 2;
G.resetRound(game);
assert.equal(game.score, 0);
assert.equal(game.saves, 0);
assert.equal(game.conceded, 0);
assert.equal(game.shoutsLeft, G.SHOUT.MAX_PER_ROUND);

// A5: kalibrasi menggeser batas buka/kepal, dan bertahan setelah resetRound
const g3 = G.createGame();
assert.equal(G.getOpenThreshold(g3), G.DEFAULT_OPEN_THRESHOLD, 'default sebelum kalibrasi');
G.calibrate(g3, 'open', 0.9);
assert.equal(G.getOpenThreshold(g3), G.DEFAULT_OPEN_THRESHOLD, 'default kalau baru satu pose');
G.calibrate(g3, 'fist', 0.3);
assert.equal(G.getOpenThreshold(g3), 0.6);
assert.ok(G.isHandOpen(g3, 0.7) && !G.isHandOpen(g3, 0.5));
G.resetRound(g3);
assert.equal(G.getOpenThreshold(g3), 0.6, 'kalibrasi tidak hilang saat ronde baru');
G.calibrate(g3, 'fist', 1.0);
assert.equal(G.getOpenThreshold(g3), G.DEFAULT_OPEN_THRESHOLD, 'kepalan lebih terbuka = tidak valid');

console.log(`OK:${kicks.length} tendangan, ${whistles.length} peluit, ${goals.length} kebobolan`);
