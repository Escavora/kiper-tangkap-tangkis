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

// C2: bola terbang BALL_FLIGHT_MS lalu kebobolan, zona tangkap di skala 0,8-1,0
goals.forEach((g, i) => {
  const flight = g.t - kicks[i].t;
  assert.ok(Math.abs(flight - G.BALL_FLIGHT_MS) <= FRAME * 2, `terbang ${flight}ms`);
});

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

// resetRound
game.score = 5;
G.resetRound(game);
assert.equal(game.score, 0);
assert.equal(game.shoutsLeft, G.SHOUT.MAX_PER_ROUND);

console.log(`OK: ${kicks.length} tendangan, ${whistles.length} peluit, ${goals.length} kebobolan`);
