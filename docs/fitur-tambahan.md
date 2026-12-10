# Fitur Tambahan

Rancangan fitur lanjutan untuk Kiper Tangkap Tangkis, dibagi jadi 3 bagian kerja
supaya bisa dikerjakan paralel oleh 3 orang.

## Status fitur yang sudah ada

| Fitur                                  | Status                                               |
| -------------------------------------- | ---------------------------------------------------- |
| Status win/lose di akhir ronde + audio | Sudah jadi (`menang.mp3`, `kalah.mp3`, layar hasil)  |
| High score                             | Sudah jadi (panel samping, disimpan di localStorage) |
| Ronde                                  | Setengah jalan: masih "20 poin / kebobolan 3×"       |
| Deteksi tangan                         | Masih 1 titik (tengah telapak)                       |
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
- Layar hasil: tombol "Ganti level" selain "Main lagi" dan "Selesai".
- Test di `tests/game_sim.mjs`: lama terbang sesuai level, bola hard bisa berbelok.

**Perlu diputuskan:** rekor (high score) dipisah per level atau satu untuk semua level.

### Bagian C: Deteksi bola pakai semua titik tangan

**Penanggung jawab:** Romualdus

**Tujuan:** sekarang bola hanya dianggap kena kalau dekat tengah telapak, jadi jari yang
sudah menyentuh bola di layar tidak dihitung. Deteksi diganti memakai semua 21 titik
tangan MediaPipe. **Tampilan sarung kiper tidak berubah.**

**Yang dikerjakan:**

- `src/landmark.js` (`createHandTracker` → `measure`): simpan `points` (21 titik dalam
  piksel, sudah dicerminkan, ikut digeser sesuai smoothing `center`).
- `src/game.js` (`checkSave`, `handReach`): tangan "dekat bola" kalau titik mana pun
  berada dalam jangkauan. Jangkauan per titik dikecilkan (konstanta baru, mis.
  `POINT_REACH = 0.6` × ukuran tangan, menggantikan `HAND_REACH = 2.0`) supaya tidak
  jadi terlalu mudah. Power-up teriak tetap memperbesar jangkauan.
- `tests/game_sim.mjs`: test bola dekat ujung jari tetap terdeteksi, bola di luar semua
  titik tidak. Tangan tanpa `points` tetap memakai `center` supaya test lama lulus.

## Catatan koordinasi

- Ketiga bagian sama-sama mengubah `src/game.js` dan `tests/game_sim.mjs`, tapi di fungsi
  yang berbeda (A: `finishKick`/`ROUND`, B: `scheduleKick`/fase `flying`,
  C: `checkSave`/`handReach`). Selalu `git pull --rebase` sebelum push.
- Ketiga bagian **dikerjakan bersamaan** sejak awal, tidak perlu saling menunggu.
- Kalau selesainya berdekatan, push ke `main` sebaiknya berurutan C → A → B supaya
  konfliknya paling sedikit:
  - C hanya mengubah logika deteksi, jadi aman di-push duluan.
  - A dan B sama-sama mengubah layar hasil. Kalau A masuk dulu, B cukup
    `git pull --rebase` lalu menambahkan tombol "Ganti level" di atas versi A.
- Urutan ini hanya saran. Kalau tidak diikuti, paling ada konflik kecil yang
  diselesaikan saat `git pull --rebase`.
- Setiap commit fitur diikuti entri `CHANGELOG.md` di `[Unreleased]`.
- Jalankan `node tests/game_sim.mjs` dan coba main di browser sebelum push.
