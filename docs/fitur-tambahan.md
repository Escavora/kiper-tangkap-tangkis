# Fitur Tambahan

Rancangan fitur lanjutan untuk Kiper Tangkap Tangkis, dibagi jadi 3 bagian kerja
supaya bisa dikerjakan paralel oleh 3 orang.

## Status fitur yang sudah ada

| Fitur                                  | Status                                               |
| -------------------------------------- | ---------------------------------------------------- |
| Status win/lose di akhir ronde + audio | Sudah jadi (`menang.mp3`, `kalah.mp3`, layar hasil)  |
| High score                             | Sudah jadi (panel samping, disimpan di localStorage) |
| Ronde                                  | Menang di 20 poin atau 5 tahan beruntun (#27)        |
| Deteksi tangan                         | Tetap 1 titik (tengah telapak), keputusan kelompok   |
| Bola cepat + belok                     | Sudah jadi lewat level Medium/Hard (#28)             |

## Pembagian kerja

### Bagian A: Menang lewat skor atau tahan beruntun

**Penanggung jawab:** Elfa

**Tujuan:** menang hanya di 20 poin terasa membosankan, karena pemain yang sering
kebobolan tetap bisa menang asal poinnya terkumpul. Usulan awal "menang 3 tahan
beruntun" ternyata membuat ronde terlalu pendek (bisa selesai dalam 3 tendangan), jadi
keputusan akhirnya dua cara menang:

- **Menang:** skor mencapai **20 poin**, **atau** menahan (tangkap atau tepis)
  **5× berturut-turut tanpa kebobolan**, mana yang tercapai lebih dulu. Kalau keduanya
  tercapai di tendangan yang sama, dihitung menang lewat beruntun.
- **Kebobolan** mereset hitungan beruntun ke 0. Skor tidak berkurang.
- **Kalah:** total kebobolan 3× dalam satu ronde (aturan lama tetap).
- Setiap ronde (Mulai dan Main lagi) diawali **hitung mundur 3, 2, 1, MULAI!** supaya
  pemain sempat bersiap sebelum tendangan pertama.

**Yang dikerjakan:**

- `src/game.js`: `ROUND` jadi `{ WIN_SCORE: 20, WIN_STREAK: 5, MAX_CONCEDED: 3,
  RESULT_DELAY_MS }`. State `streak` naik saat tangkap/tepis di `checkSave`, jadi 0 saat
  gol dan di `resetRound`. `getWinReason` mengembalikan `'streak'`, `'score'`, atau
  `null`; `finishKick` menutup ronde kalau menang atau `conceded >= MAX_CONCEDED`, dan
  cara menangnya disimpan di `roundResult.wonBy`. Hitung mundur: `COUNTDOWN`,
  `startCountdown`, fase `'countdown'`, dan event `COUNTDOWN`.
- `src/main.js` (`drawOverlay`, `fillHowTo`, `announcement`) dan `src/video_fx.js`
  (`drawHud`, `drawRoundResult`, `drawCountdown`): papan skor menampilkan SKOR 9/20, BERUNTUN 3/5,
  dan KEBOBOLAN 1/3, layar hasil menyebut cara menang, dan hitung mundur digambar di
  tengah layar.
- `src/audio_fx.js`: `playCountdownBeep` untuk bunyi "tit" tiap angka.
- `index.html`: teks aturan di panel samping dan layar cara main
  (`data-rule="win-score"` dan `data-rule="win-streak"`).
- `src/side_panels.js`: hitungan "Beruntun" di panel samping diambil dari `game.streak`.
- `tests/game_sim.mjs`: test "Ronde" untuk kedua cara menang, dan test hitung mundur.

### Bagian B: Pilihan level (easy / medium / hard)

**Penanggung jawab:** Alief

**Tujuan:** sebelum main, pemain memilih level. Level menentukan kecepatan bola dan
apakah bola bisa berbelok di tengah jalan (ide "bola lebih cepat + pindah arah cepat"
masuk ke sini).

**Usulan nilai awal (disetel lagi setelah dicoba):**

| Parameter             | Easy                 | Medium        | Hard             |
| --------------------- | -------------------- | ------------- | ---------------- |
| Lama bola terbang     | 1,5–2,3 s (sekarang) | 1,1–1,7 s     | 0,8–1,2 s        |
| Belok di tengah jalan | jarang (15%)         | kadang-kadang | sering dan tajam |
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
