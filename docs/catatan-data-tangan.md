# Catatan: data tangan (A3) untuk C3

Ditulis oleh @Escavora (bagian A), 4 Des 2026. Untuk @RomualdusHaryPrabowo
(bagian C).

## Cara pakai

`createHandTracker(width, height)` ada di `src/landmark.js`, dan sudah dipakai
di `src/main.js`:

```js
const trackHands = createHandTracker(canvas.width, canvas.height);

// sekali per frame kamera baru, bukan per refresh layar
tracked = trackHands(detectHands(landmarker, videoEl, now));
```

Hasilnya array berisi 0 sampai 2 tangan.

## Isi tiap tangan

| Field      | Arti                                                          |
| ---------- | ------------------------------------------------------------- |
| `center`   | Pusat telapak `{x, y}` dalam piksel kanvas, sudah dicerminkan |
| `size`     | Ukuran tangan dalam piksel (pergelangan ke pangkal jari tengah) |
| `openness` | Seberapa terbuka tangan, makin besar makin terbuka            |
| `angle`    | Radian, 0 = jari ke atas, positif = searah jarum jam          |
| `vx`, `vy` | Gerak per frame kamera, satuan ukuran tangan (kanan/bawah positif) |
| `speed`    | Besar kecepatan dari `vx` dan `vy`                            |

`center` bisa langsung dibandingkan dengan `game.ball`.

## Perilaku yang perlu diketahui

- Posisi dihaluskan, jadi `center` sedikit tertinggal saat gerakan cepat.
- Tangan yang hilang ditahan di posisi terakhir maksimal 2 frame dengan
  kecepatan 0, setelah itu dibuang dari array.
- Urutan array tetap selama tangan terlacak, tapi bisa bergeser kalau salah satu
  hilang. Jangan anggap indeks 0 selalu tangan kiri.
- Tangan dicocokkan berdasarkan jarak, jadi dua tangan yang bersilangan bisa
  tertukar.

## Yang perlu diubah di C3

`update(game, hand, audio, dt)` di `src/game.js` masih menerima satu tangan.
Sebaiknya jadi `update(game, hands, audio, dt)` lalu tiap tangan diperiksa.
`game.js` belum diubah.

## Angka dari tes awal

- `openness` sekitar **1,03** saat telapak terbuka dan **0,24** saat mengepal
  (satu orang, satu laptop). Batas per pemain nanti dari kalibrasi (A5).
- Ambang `speed` untuk ayunan tangkis belum ada, masih harus diukur.

## Sambungan di game loop (A4), untuk C3, C5, dan C6

`src/main.js` sudah memanggil `update(game, tracked, { rms }, dt)`, jadi C3
tinggal menerima array tangan di parameter kedua.

- **C5:** selama `createRenderer()` belum mengembalikan apa-apa, yang tampil
  masih preview sementara. Begitu mengembalikan renderer, `main.js` langsung
  pindah ke `drawFrame`, `drawBall`, `drawGlove`, `drawParticles`, dan
  `drawHud`. Preview (termasuk FPS) berhenti tampil.
- `drawFrame` perlu mencerminkan webcam, karena `center` tangan sudah
  dicerminkan.
- `drawGlove` menerima `scale = size / 100` (1 = ukuran tangan 100 px) dan
  `isOpen = openness > 0.6`.
- **C6:** `triggerGoalShake` sudah dipanggil saat `goal`. `spawnParticles` belum,
  karena isi payload event `parry` ditentukan di C3.

## Perubahan gerak bola (C2)

- Lama terbang diacak per tendangan: `BALL_FLIGHT_MS` sekarang `{ min, max }`.
  Nilai tendangan yang sedang jalan ada di `game.kick.durationMs`.
- Tinggi sasaran diacak (`TARGET_Y_RANGE`), tersimpan di `game.kick.targetY`.
- `BALL_PATH.startY` digeser dari 0.35 ke 0.45 supaya bola bisa naik dan turun,
  dan `BALL_PATH.endY` sudah dihapus.
