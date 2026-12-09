# Logbook: Romualdus Hary Prabowo (@RomualdusHaryPrabowo)

Bagian: **C, Game & Visual**

## Minggu 1 (19–25 Nov)

- Dikerjakan:
  - Menentukan kelompok dan memilih ide Kiper Tangkap-Tangkis
- Kendala: belum ada
- Rencana: terima pembagian tugas, mulai modul game dan siapkan sprite

## Minggu 2 (26 Nov – 2 Des)

- Dikerjakan:
  - Clone repo, atur akun Git, dan login GitHub di laptop
  - C1: data game, reset ronde, dan jadwal tendangan dengan arah acak kiri/kanan,
    peluit 0,5 detik sebelum tendangan (#18, 0be91cc)
  - C2: bola bergerak makin besar ke arah layar dan zona tangkap pada skala 0,8–1,0
    (#19, 095859b)
  - C7: menyiapkan sprite sarung (buka dan mengepal), bola, dan gawang, lalu
    mengecilkan ukurannya supaya ringan di canvas 640×480 (#20, 537832c)
  - Mengetes C1 dan C2 lewat simulasi di Node: peluit 500 ms sebelum tendangan,
    bola terbang 1600 ms, zona tangkap 400 ms, tendangan berikutnya terjadwal otomatis
- Kendala:
  - Sprite asli berukuran 1536×1024 (±1,4 MB), jadi di-resize dulu sebelum di-push
- Rencana: M2, yaitu deteksi tangkap/tangkis (C3), power-up teriak (C4), dan
  menggambar webcam, sarung, bola, dan target (C5)

## Minggu 3 (3 Des – 9 Des)

- Dikerjakan:
  - Memotong gambar sarung menjadi 4 sprite: buka dan kepal, kiri dan kanan (#20, d608912)
  - C3: tangkap (telapak terbuka lalu genggam dalam 300 ms, atau dua tangan mengapit
    bola, +3) dan tangkis (ayunan cepat melewati bola, +1, bola terpental searah
    ayunan) (#21, 5de4a4c)
  - C4: power-up teriak, sarung dan jangkauan tangan membesar 2 detik, maks. 3 kali per
    ronde, kebobolan sudah dihitung untuk HUD (#22, 5de4a4c, 9304103)
  - C5: menggambar webcam tercermin, gawang (tiang, mistar, jaring), sarung kiri/kanan
    yang ikut tangan, dan bola yang mengecil ke arah gawang dengan cincin target (#23, 368b824)
  - C6: partikel rumput saat tangkis, jaring dan layar bergetar saat kebobolan (#24, 368b824, 9304103)
  - C8: tampilan halaman dan tombol di `css/style.css` (#25, 44aa46b)
  - Menambah tes `tests/game_sim.mjs` untuk tangkap, tangkis, dan teriak (tangan palsu),
    serta halaman `tests/render_test.html` untuk mengecek tampilan tanpa webcam
- Kendala:
  - Keputusan tim mengubah arah bola (mengecil ke gawang), tapi zona tangkap di
    `game.js` memakai skala 0,8–1,0 sebagai kedekatan ke gawang. Jadi `ball.scale` tetap
    kedekatan, dan ukuran gambar bola dihitung terbalik di `drawBall`
  - Ambang kecepatan tangkis (`PARRY_MIN_SPEED`) masih tebakan, perlu diukur di tes langsung
  - Belum dites dengan webcam sungguhan; baru lewat tes Node dan halaman tes tampilan
- Rencana: tes bersama teman di localhost dan Vercel, menyetel ambang tangkis, lalu
  DC (README cara main, laporan bab Game, `report.pdf`)
