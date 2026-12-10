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

// Tempo dan tinggi sasaran diacak, dan bola berakhir tepat di sasaran (atau sasaran belokan)
const durations = new Set();
const directions = new Set();
for (let i = 0; i < 200; i++) {
  const g = G.createGame();
  G.scheduleKick(g, 640, 480);
  const { durationMs, targetY } = g.kick;
  const targetX = g.kick.curve?.targetX ?? g.kick.targetX;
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

// ---- C3 dan C4: tangkap, tangkis, teriak (tangan palsu) ----
const hand = (ball, openness, extra = {}) => ({
  center: { x: ball.x, y: ball.y },
  size: 100,
  openness,
  vx: 0,
  vy: 0,
  speed: 0,
  ...extra,
});

/** Membuat game yang bolanya sudah masuk hit zone, siap dites. */
function gameInZone() {
  const g = G.createGame();
  g.canvas = { width: 854, height: 480 };
  G.scheduleKick(g, 854, 480);
  G.update(g, [], { rms: 0 }, g.waitMs); // peluit + tendangan
  const stepMs = 16;
  while (!g.ball.inHitZone) G.update(g, [], { rms: 0 }, stepMs);
  return g;
}

// Tangkap: telapak terbuka lalu menggenggam dalam 300 ms (+3)
{
  const g = gameInZone();
  assert.deepEqual(G.update(g, [hand(g.ball, 1.0)], { rms: 0 }, 16), [], 'terbuka saja belum tangkap');
  const ev = G.update(g, [hand(g.ball, 0.2)], { rms: 0 }, 100);
  assert.equal(ev[0]?.type, G.EVENTS.CATCH);
  assert.equal(ev[0].payload.points, G.SCORE.CATCH, 'poin untuk teks +3');
  assert.equal(ev[0].payload.hands.length, 1, 'satu tangan yang menggenggam');
  assert.equal(g.score, G.SCORE.CATCH);
  assert.equal(g.saves, 1);
  assert.equal(g.phase, 'waiting', 'tendangan berikutnya terjadwal');
}

// Menggenggam terlalu lambat (> 300 ms setelah terbuka) tidak menangkap
{
  const g = gameInZone();
  G.update(g, [hand(g.ball, 1.0)], { rms: 0 }, 16);
  const ev = G.update(g, [hand(g.ball, 0.2)], { rms: 0 }, G.CATCH_WINDOW_MS + 50);
  assert.equal(ev.filter((e) => e.type === G.EVENTS.CATCH).length, 0);
  assert.equal(g.score, 0);
}

// Kepalan dari awal (tidak pernah terbuka) tidak menangkap
{
  const g = gameInZone();
  const ev = G.update(g, [hand(g.ball, 0.2)], { rms: 0 }, 16);
  assert.equal(ev.length, 0);
}

// Dua tangan mengapit bola = tangkap
{
  const g = gameInZone();
  const left = hand(g.ball, 1.0, { center: { x: g.ball.x - 60, y: g.ball.y } });
  const right = hand(g.ball, 1.0, { center: { x: g.ball.x + 60, y: g.ball.y } });
  const ev = G.update(g, [left, right], { rms: 0 }, 16);
  assert.equal(ev[0]?.type, G.EVENTS.CATCH);
  assert.equal(ev[0].payload.hands.length, 2, 'kedua tangan ikut animasi tangkap');
}

// Tangkis: tangan cepat melewati bola (+1), bola memantul searah ayunan
{
  const g = gameInZone();
  const ev = G.update(g, [hand(g.ball, 1.0, { vx: 0.5, vy: 0, speed: 0.5 })], { rms: 0 }, 16);
  assert.equal(ev[0]?.type, G.EVENTS.PARRY);
  assert.ok(ev[0].payload.vx > 0 && Math.abs(ev[0].payload.vy) < 1e-6, 'terpental ke kanan');
  assert.equal(ev[0].payload.points, G.SCORE.PARRY, 'poin untuk teks +1');
  assert.equal(ev[0].payload.hands.length, 1, 'tangan yang menepis');
  assert.equal(g.score, G.SCORE.PARRY);
  assert.equal(g.phase, 'deflect');
  const x0 = g.ball.x;
  G.update(g, [], { rms: 0 }, 100);
  assert.ok(g.ball.x > x0, 'bola bergerak menjauh');
  G.update(g, [], { rms: 0 }, G.DEFLECT_MS);
  assert.equal(g.phase, 'waiting', 'setelah memantul, tendangan berikutnya terjadwal');
}

// Tangan pelan di dekat bola, atau tangan jauh dari bola, tidak menangkis
{
  const g = gameInZone();
  const far = hand(g.ball, 1.0, { center: { x: g.ball.x + 600, y: g.ball.y }, speed: 1 });
  assert.equal(G.update(g, [far], { rms: 0 }, 16).length, 0);
  const slow = hand(g.ball, 1.0, { speed: 0.05 });
  assert.equal(G.update(g, [slow], { rms: 0 }, 16).length, 0);
}

// Tangan di luar hit zone diabaikan, dan bola lolos tetap kebobolan
{
  const g = G.createGame();
  G.scheduleKick(g, 854, 480);
  G.update(g, [], { rms: 0 }, g.waitMs);
  G.update(g, [hand(g.ball, 1.0, { speed: 1 })], { rms: 0 }, 16);
  assert.equal(g.ball.inHitZone, false);
  assert.equal(g.score, 0);
  const ev = G.update(g, [], { rms: 0 }, 5000);
  assert.ok(ev.some((e) => e.type === G.EVENTS.GOAL));
  assert.equal(g.conceded, 1);
}

// Teriak: power-up 2 detik, maks. 3 kali per ronde, jangkauan sarung membesar
{
  const g = G.createGame();
  G.scheduleKick(g, 854, 480);
  assert.equal(G.getGloveBoost(g), 1);
  assert.equal(G.update(g, [], { rms: 0.05 }, 16).filter((e) => e.type === G.EVENTS.SHOUT).length, 0, 'bicara biasa tidak dihitung');
  const ev = G.update(g, [], { rms: 0.4 }, 16);
  assert.ok(ev.some((e) => e.type === G.EVENTS.SHOUT));
  assert.equal(g.shoutsLeft, G.SHOUT.MAX_PER_ROUND - 1);
  assert.equal(G.getGloveBoost(g), G.SHOUT.REACH_BOOST);
  // teriak terus-menerus tidak menghabiskan jatah dalam satu power-up
  G.update(g, [], { rms: 0.4 }, 16);
  assert.equal(g.shoutsLeft, G.SHOUT.MAX_PER_ROUND - 1);
  G.update(g, [], { rms: 0 }, G.SHOUT.DURATION_MS);
  assert.equal(G.getGloveBoost(g), 1, 'power-up habis setelah 2 detik');
  // jatah habis setelah 3 kali
  for (let i = 0; i < 5; i++) {
    G.update(g, [], { rms: 0.4 }, G.SHOUT.DURATION_MS + G.SHOUT.COOLDOWN_MS + 1);
  }
  assert.equal(g.shoutsLeft, 0);
  G.resetRound(g);
  assert.equal(g.shoutsLeft, G.SHOUT.MAX_PER_ROUND);
}

// Ayunan sedang (0.15, di bawah ambang lama 0.25) sudah menepis, dan tanda "kena" menyala
{
  const g = gameInZone();
  const ev = G.update(g, [hand(g.ball, 1.0, { vx: 0.15, vy: 0, speed: 0.15 })], { rms: 0 }, 16);
  assert.equal(ev[0]?.type, G.EVENTS.PARRY, 'ayunan sedang menepis');
  assert.equal(g.ball.touched, true);
}
// Tangan di tepi jangkauan (2x ukuran tangan) terhitung dekat; di luar itu tidak
{
  const g = gameInZone();
  const edge = hand(g.ball, 1.0, { center: { x: g.ball.x + 100 * G.HAND_REACH, y: g.ball.y }, speed: 0 });
  G.update(g, [edge], { rms: 0 }, 16);
  assert.equal(g.ball.touched, true, 'di dalam jangkauan');
  const out = hand(g.ball, 1.0, { center: { x: g.ball.x + 100 * G.HAND_REACH + 120, y: g.ball.y }, speed: 0 });
  G.update(g, [out], { rms: 0 }, 16);
  assert.equal(g.ball.touched, false, 'di luar jangkauan');
}
// Zona kena paling sedikit 350 ms pada tendangan tercepat
assert.ok(G.BALL_FLIGHT_MS.min * (1 - 0.8) / 0.8 >= 350, 'zona kena cukup lama');

// ---- Ronde: menang di skor ROUND.WIN_SCORE atau ROUND.WIN_STREAK tahan beruntun, kalah di kebobolan ROUND.MAX_CONCEDED ----

/** Menjalankan satu tendangan sampai selesai: 'catch', 'parry', atau 'goal'. */
function playKick(g, outcome) {
  const step = (hands, dt) => G.update(g, hands, { rms: 0 }, dt);
  while (g.phase !== 'flying') step([], 16);
  while (!g.ball.inHitZone) step([], 16);
  if (outcome === 'catch') {
    step([hand(g.ball, 1.0)], 16);
    step([hand(g.ball, 0.2)], 16);
  } else if (outcome === 'parry') {
    step([hand(g.ball, 1.0, { vx: 0.5, vy: 0, speed: 0.5 })], 16);
    step([], G.DEFLECT_MS);
  } else {
    while (g.phase === 'flying') step([], 16);
  }
}

/** Game baru yang sudah siap menendang. */
function newRoundGame() {
  const g = G.createGame();
  g.canvas = { width: 854, height: 480 };
  G.resetRound(g);
  return g;
}

// Skor mencapai WIN_SCORE = menang walau sempat kebobolan; hasil muncul setelah jeda,
// lalu game menunggu pilihan pemain (tidak mulai ulang sendiri)
{
  const g = newRoundGame();
  // 4 tangkap (12), gol, 2 tangkap (18) + 2 tepis (20); beruntun paling tinggi 4
  const plan = ['catch', 'catch', 'catch', 'catch', 'goal', 'catch', 'catch', 'parry', 'parry'];
  const streaks = [1, 2, 3, 4, 0, 1, 2, 3, 4];
  plan.forEach((outcome, i) => {
    playKick(g, outcome);
    assert.equal(g.streak, streaks[i], `beruntun setelah tendangan ke-${i + 1}`);
    assert.equal(g.phase === 'result', i === plan.length - 1, `ronde selesai tepat di tendangan ke-${plan.length}`);
  });
  assert.equal(g.score, G.ROUND.WIN_SCORE);
  assert.equal(g.ball.active, false, 'bola tidak digambar saat hasil');

  let ev = G.update(g, [], { rms: 0 }, G.ROUND.RESULT_DELAY_MS - 50);
  assert.equal(ev.length, 0, 'hasil belum diumumkan selama jeda');
  ev = G.update(g, [], { rms: 0 }, 100);
  assert.equal(ev[0]?.type, G.EVENTS.ROUND_END);
  assert.deepEqual(ev[0].payload, { won: true, wonBy: 'score', saves: 8, conceded: 1, score: 20 });
  assert.equal(g.roundResult.shown, true);

  // Teriak selama hasil tampil tidak memakan jatah
  G.update(g, [], { rms: 0.4 }, 16);
  assert.equal(g.shoutsLeft, G.SHOUT.MAX_PER_ROUND);

  // Menunggu lama pun tetap di layar hasil, tanpa tendangan dan tanpa event baru
  ev = G.update(g, [], { rms: 0 }, 60000);
  assert.equal(ev.length, 0);
  assert.equal(g.phase, 'result');

  // Main lagi = resetRound: skor dan beruntun nol, lalu tendangan pertama terjadwal
  G.resetRound(g);
  assert.equal(g.score, 0);
  assert.equal(g.streak, 0);
  assert.equal(g.saves + g.conceded, 0);
  assert.equal(g.roundResult, null);
  G.update(g, [], { rms: 0 }, 16);
  assert.equal(g.phase, 'waiting', 'tendangan pertama ronde baru terjadwal');
}

// Tahan WIN_STREAK kali berturut-turut = menang walau skor belum WIN_SCORE;
// kebobolan di tengah jalan mengulang hitungan dari 0
{
  const g = newRoundGame();
  const plan = ['parry', 'parry', 'parry', 'goal', 'parry', 'parry', 'parry', 'parry', 'parry'];
  plan.forEach((outcome, i) => {
    playKick(g, outcome);
    assert.equal(g.phase === 'result', i === plan.length - 1, `ronde selesai tepat di tendangan ke-${plan.length}`);
  });
  assert.equal(g.streak, G.ROUND.WIN_STREAK);
  const ev = G.update(g, [], { rms: 0 }, G.ROUND.RESULT_DELAY_MS);
  assert.deepEqual(ev[0].payload, { won: true, wonBy: 'streak', saves: 8, conceded: 1, score: 8 });
}

// Beruntun dan skor tercapai bersamaan: dihitung menang beruntun
{
  const g = newRoundGame();
  // 5 + 4 tangkap = 17 (belum menang); tangkapan ke-5 membuat skor 20 dan beruntun 5 sekaligus
  g.score = G.ROUND.WIN_SCORE - G.ROUND.WIN_STREAK * G.SCORE.CATCH;
  for (let i = 0; i < G.ROUND.WIN_STREAK; i++) {
    assert.notEqual(g.phase, 'result', `belum menang sebelum tangkapan ke-${i + 1}`);
    playKick(g, 'catch');
  }
  assert.equal(g.score, G.ROUND.WIN_SCORE);
  assert.equal(g.roundResult.wonBy, 'streak');
}

// Kebobolan MAX_CONCEDED sebelum menang = kalah
{
  const g = newRoundGame();
  for (const outcome of ['catch', 'goal', 'parry', 'goal', 'catch']) playKick(g, outcome);
  assert.notEqual(g.phase, 'result', 'kebobolan 2 masih main');
  playKick(g, 'goal');
  assert.equal(g.phase, 'result');
  const ev = G.update(g, [], { rms: 0 }, G.ROUND.RESULT_DELAY_MS);
  assert.equal(ev[0]?.type, G.EVENTS.ROUND_END);
  assert.deepEqual(ev[0].payload, { won: false, wonBy: null, saves: 3, conceded: 3, score: 7 });
}

// Tepisan yang membuat skor tembus WIN_SCORE: menang setelah bola selesai memantul
{
  const g = newRoundGame();
  for (const outcome of ['catch', 'catch', 'catch', 'catch', 'goal', 'catch', 'catch', 'parry']) playKick(g, outcome); // 19
  assert.notEqual(g.phase, 'result');
  while (!g.ball.inHitZone) G.update(g, [], { rms: 0 }, 16);
  G.update(g, [hand(g.ball, 1.0, { vx: 0.5, vy: 0, speed: 0.5 })], { rms: 0 }, 16);
  assert.equal(g.phase, 'deflect', 'bola masih memantul');
  G.update(g, [], { rms: 0 }, G.DEFLECT_MS);
  assert.equal(g.phase, 'result');
  assert.equal(g.roundResult.won, true);
  assert.equal(g.roundResult.score, 20);
}

// ---- Hitung mundur: 3, 2, 1, MULAI! sebelum tendangan pertama ----
{
  const g = newRoundGame();
  G.startCountdown(g);
  const { FROM, STEP_MS, GO_MS } = G.COUNTDOWN;
  const values = [];
  let elapsed = 0;
  while (g.phase === 'countdown') {
    const ev = G.update(g, [], { rms: 0.4 }, 16);
    elapsed += 16;
    for (const e of ev) if (e.type === G.EVENTS.COUNTDOWN) values.push(e.payload.value);
    assert.ok(!ev.some((e) => e.type === G.EVENTS.WHISTLE || e.type === G.EVENTS.KICK), 'tidak ada tendangan selama hitung mundur');
  }
  assert.deepEqual(values, [3, 2, 1, 0], 'tiap angka diumumkan sekali, lalu MULAI');
  assert.ok(elapsed >= FROM * STEP_MS + GO_MS && elapsed < FROM * STEP_MS + GO_MS + 32, 'lama hitung mundur');
  assert.equal(g.shoutsLeft, G.SHOUT.MAX_PER_ROUND, 'teriak saat hitung mundur tidak memakan jatah');
  assert.equal(g.countdown, null);
  G.update(g, [], { rms: 0 }, 16);
  assert.equal(g.phase, 'waiting', 'tendangan pertama terjadwal setelah MULAI');

  // Frame sangat lambat: MULAI tetap diumumkan sebelum hitungan selesai
  G.resetRound(g);
  G.startCountdown(g);
  const slow = [];
  for (let i = 0; i < 3; i++) {
    for (const e of G.update(g, [], { rms: 0 }, 1500)) slow.push(e.payload?.value);
  }
  assert.equal(slow.at(-1), 0);
  assert.equal(g.phase, 'idle');
  console.log('OK: hitung mundur');
}

console.log(`OK:${kicks.length} tendangan, ${whistles.length} peluit, ${goals.length} kebobolan, C3/C4 lulus`);

// ---- Level: lama terbang dan jeda ikut level, bola bisa berbelok ----
{
  for (const name of Object.keys(G.LEVELS)) {
    const g = G.createGame();
    g.level = name;
    const { flightMs, kickDelayMs } = G.LEVELS[name];
    for (let i = 0; i < 50; i++) {
      G.scheduleKick(g, 854, 480);
      assert.ok(g.kick.durationMs >= flightMs.min && g.kick.durationMs <= flightMs.max, `${name}: lama terbang`);
      assert.ok(g.waitMs >= kickDelayMs.min && g.waitMs <= kickDelayMs.max, `${name}: jeda`);
      const { curve, targetX } = g.kick;
      if (curve) {
        assert.ok(curve.atT >= G.CURVE_AT.min && curve.atT <= G.CURVE_AT.max, `${name}: titik belok`);
        const toward = targetX < 854 / 2 ? 1 : -1;
        assert.ok((curve.targetX - targetX) * toward >= 0, `${name}: belok ke sisi seberang`);
      }
    }
  }
  // Jeda tercepat tetap memberi waktu untuk peluit
  assert.ok(G.LEVELS.hard.kickDelayMs.min >= G.WHISTLE_LEAD_MS);

  // Bola berbelok sampai sasaran baru, dan level tetap setelah Main lagi
  const g = newRoundGame();
  g.level = 'hard';
  G.scheduleKick(g, 854, 480);
  g.kick.targetX = 200;
  g.kick.curve = { atT: 0.5, targetX: 600 };
  while (g.phase !== 'flying') G.update(g, [], { rms: 0 }, 16);
  const ev = [];
  const step = (dt) => ev.push(...G.update(g, [], { rms: 0 }, dt));
  while (g.flightMs + 16 < g.kick.durationMs) step(16);
  // Berhenti tepat sebelum gawang: setelah gol, bola langsung dipindah ke tendangan berikutnya.
  step(g.kick.durationMs - g.flightMs - 0.01);
  assert.ok(Math.abs(g.ball.x - 600) < 1, 'bola sampai sasaran belokan');
  step(16);
  assert.equal(ev.find((e) => e.type === G.EVENTS.GOAL).payload.side, 'right', 'sisi gol ikut belokan');
  G.resetRound(g);
  assert.equal(g.level, 'hard');
}
console.log('OK: level');
