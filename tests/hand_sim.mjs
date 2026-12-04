// Tes hitungan tangan di landmark.js tanpa kamera. Jalankan: node tests/hand_sim.mjs
import assert from 'node:assert/strict';
import * as L from '../src/landmark.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

// Tangan palsu 640x480, jari ke atas; (x, y) = pergelangan dalam piksel kamera.
function fakeHand(x, y, tip = 200) {
  const pts = Array.from({ length: 21 }, () => ({ x, y }));
  for (const i of [5, 9, 17]) pts[i] = { x, y: y - 100 };
  for (const i of L.FINGERTIP_LANDMARKS) pts[i] = { x, y: y - tip };
  return pts.map((p) => ({ x: p.x / 640, y: p.y / 480 }));
}

const track = L.createHandTracker(640, 480);
assert.deepEqual(track([]), []);

const [first] = track([fakeHand(100, 400)]);
near(first.center.x, 540); // dicerminkan
near(first.center.y, 325);
near(first.size, 100);
near(first.openness, 1.25);
near(first.angle, 0);
assert.equal(first.speed, 0);

// Kepalan: ujung jari dekat telapak
assert.ok(L.getOpenness(fakeHand(100, 400, 80)) < L.getOpenness(fakeHand(100, 400)));

// Geser 100 px ke kiri kamera = ke kanan layar, dihaluskan jadi 50 px
const [moved] = track([fakeHand(0, 400)]);
near(moved.center.x, 590);
near(moved.vx, 0.5);
near(moved.speed, 0.5);

// Hilang 2 frame: posisi terakhir dipakai tanpa kecepatan; frame ke-3 hilang
for (let i = 0; i < L.MAX_LOST_FRAMES; i++) {
  const [held] = track([]);
  near(held.center.x, 590);
  assert.equal(held.speed, 0);
}
assert.deepEqual(track([]), []);

// Muncul lagi setelah hilang lama: tidak ada lonjakan kecepatan
assert.equal(track([fakeHand(500, 400)])[0].speed, 0);

// Tangan kedua muncul: dua hasil, tangan pertama tetap di urutan pertama
let two = track([fakeHand(100, 400), fakeHand(500, 400)]);
assert.equal(two.length, 2);
near(two[0].center.x, 140);
near(two[1].center.x, 540);

// Urutan deteksi tertukar: tiap tangan tetap di tempatnya, tanpa lonjakan
two = track([fakeHand(500, 400), fakeHand(100, 400)]);
assert.deepEqual(two.map((h) => h.speed), [0, 0]);

// Satu tangan hilang: ditahan 2 frame, yang lain tetap bergerak, lalu dibuang
for (let i = 0; i < L.MAX_LOST_FRAMES; i++) {
  two = track([fakeHand(500, 400)]);
  assert.equal(two.length, 2);
  near(two[1].center.x, 540);
}
two = track([fakeHand(500, 400)]);
assert.equal(two.length, 1);
near(two[0].center.x, 140);

// Satu frame hilang: perpindahan dibagi 2 frame
track([]);
near(track([fakeHand(400, 400)])[0].vx, 0.25);

// Ukuran 0 tidak menghasilkan NaN
assert.equal(L.getOpenness(Array(21).fill({ x: 0, y: 0 })), 0);

console.log('OK: hitungan tangan');
