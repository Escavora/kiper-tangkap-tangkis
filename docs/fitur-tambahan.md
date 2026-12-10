# Fitur Tambahan

Rancangan fitur lanjutan untuk Kiper Tangkap Tangkis, dibagi jadi 3 bagian kerja
supaya bisa dikerjakan paralel oleh 3 orang.

## Status fitur yang sudah ada

| Fitur                                  | Status                                               |
| -------------------------------------- | ---------------------------------------------------- |
| Status win/lose di akhir ronde + audio | Sudah jadi (`menang.mp3`, `kalah.mp3`, layar hasil)  |
| High score                             | Sudah jadi (panel samping, disimpan di localStorage) |
| Ronde                                  | Setengah jalan: masih "20 poin / kebobolan 3×"       |
| Deteksi tangan                         | Tetap 1 titik (tengah telapak), keputusan kelompok   |
| Bola cepat + belok                     | Belum ada                                            |

## Pembagian kerja

### Bagian A: Ronde 3 tendangan

**Penanggung jawab:** Elfa

**Tujuan:** satu ronde selalu tepat 3 tendangan, lalu langsung muncul hasil MENANG/KALAH.

**Yang dikerjakan:**

- `src/game.js`: ganti `ROUND` jadi `{ KICKS: 3, WIN_SAVES: 2, RESULT_DELAY_MS }`.
  Di `finishKick`, ronde selesai saat `saves + conceded === KICKS`, dan menang kalau
  `saves >= WIN_SAVES`.
- `src/main.js` (`drawOverlay`, `fillHowTo`) dan `src/video_fx.js` (`drawHud`,
  `drawRoundResult`): ganti tampilan "/20" dan "x/3" jadi penghitung tendangan,
  mis. `TENDANGAN 2/3`, lalu sesuaikan kalimat di layar hasil.
- `index.html`: teks aturan di panel samping dan layar cara main
  (`data-rule="win-score"` / `"max-conceded"`).
- `tests/game_sim.mjs`: sesuaikan test bagian "Ronde".

**Perlu diputuskan:** syarat menang. Usulan: minimal 2 dari 3 tendangan diselamatkan.

### Bagian B: Pilihan level (easy / medium / hard)

**Penanggung jawab:** Alief

**Tujuan:** sebelum main, pemain memilih level. Level menentukan kecepatan bola dan
apakah bola bisa berbelok di tengah jalan (ide "bola lebih cepat + pindah arah cepat"
masuk ke sini).

**Usulan nilai awal (disetel lagi setelah dicoba):**

| Parameter             | Easy                 | Medium        | Hard             |
| --------------------- | -------------------- | ------------- | ---------------- |
| Lama bola terbang     | 1,5–2,3 s (sekarang) | 1,1–1,7 s     | 0,8–1,2 s        |
| Belok di tengah jalan | tidak                | kadang-kadang | sering dan tajam |
| Jeda antar tendangan  | 1,5–3,5 s (sekarang) | 1,2–2,8 s     | 1,0–2,0 s        |

**Yang dikerjakan:**

- `src/game.js`: objek `LEVELS` berisi parameter di atas, dan `game.level` dipakai
  `scheduleKick` (lama terbang, jeda) dan update fase `flying` (belokan: sasaran
  `targetX/targetY` dipindah sekali di tengah lintasan).
- Layar pilih level setelah layar cara main (`index.html`, `css/style.css`, `src/main.js`),
  dipilih dengan klik atau menahan sarung di tombol seperti layar hasil.
- Ganti level: tekan Selesai, lalu pilih level lain di layar cara main.
- Test di `tests/game_sim.mjs`: lama terbang sesuai level, bola hard bisa berbelok.

**Perlu diputuskan:** rekor (high score) dipisah per level atau satu untuk semua level.

### Bagian C: Setel kesulitan per level

**Penanggung jawab:** Romualdus

**Tujuan:** deteksi tangan tetap 1 titik, karena memakai banyak titik justru membuat
tangkap/tangkis makin mudah. Tantangannya diatur lewat angka kesulitan tiap level dari
Bagian B.

**Yang dikerjakan:**

- Coba main tiap level, lalu setel angka di `LEVELS` (`src/game.js`): `flightMs`,
  `kickDelayMs`, `curveChance`, `curveX`. Kalau perlu, setel juga `HAND_REACH`.
- Target rasa: Easy santai, Medium menantang, Hard susah tapi masih bisa ditahan.
- Catat angka lama → baru dan alasannya di komentar issue #29.

## Catatan koordinasi

- A dan B dikerjakan bersamaan sejak awal, tidak perlu saling menunggu. Keduanya
  mengubah `src/game.js` dan `tests/game_sim.mjs` di fungsi yang berbeda
  (A: `finishKick`/`ROUND`, B: `scheduleKick`/fase `flying`). Selalu
  `git pull --rebase` sebelum push.
- C menyetel angka level dari B, jadi baru bisa mulai setelah B masuk `main`.
- Urutan push yang disarankan: B → A → C. Kalau tidak diikuti, paling ada konflik
  kecil yang diselesaikan saat `git pull --rebase`.
- Setiap commit fitur diikuti entri `CHANGELOG.md` di `[Unreleased]`.
- Jalankan `node tests/game_sim.mjs` dan coba main di browser sebelum push.
