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
  - Mengubah gawang menjadi bingkai yang menjorok dari tepi layar (tiang dan mistar
    membulat, jaring hanya di dalam bingkai) mengikuti gambar desain tim (#23, 14fee97)
  - Menaruh pemain di depan gawang: tubuh pemain dipotong dari webcam dengan MediaPipe
    Selfie Segmenter lalu digambar setelah gawang, sehingga gawang terlihat di belakang
    pemain (#23, c9025e0)
  - Memperbaiki potongan pemain yang hilang setelah ±1 detik: pengaman kecepatan ikut
    menghitung frame pertama yang lambat. Sekarang frame pemanasan diabaikan, dan yang
    lambat dijarangkan, bukan dimatikan (#23, dfb347f)
  - Mengganti sprite sarung dengan gambar baru (tampak telapak, kiri dan kanan, buka dan
    kepal), lalu menyetel ukuran dan titik tumpunya dari foto tangan sungguhan supaya
    ujung jari sarung sejajar dengan jari dan manset menutup pergelangan (#20, #23,
    6cb9581, 480de83)
  - Memudahkan tangkis dan tangkap karena terasa susah dan hampir selalu kebobolan:
    ambang kecepatan tangkis diturunkan dari 0,25 ke 0,12, jangkauan tangan dinaikkan
    dari 1,6 ke 2,0 kali ukuran tangan, lama terbang tercepat dari 1200 ke 1500 ms, dan
    cincin target berubah hijau saat tangan sudah dalam jangkauan (#21, #23, 9027bad)
  - Menyusun materi presentasi dan tanya jawab bagian C untuk showcase
- Kendala:
  - Keputusan tim mengubah arah bola (mengecil ke gawang), tapi zona tangkap di
    `game.js` memakai skala 0,8–1,0 sebagai kedekatan ke gawang. Jadi `ball.scale` tetap
    kedekatan, dan ukuran gambar bola dihitung terbalik di `drawBall`
  - Tangkis terasa sulit: ayunan yang cukup cepat membuat tangan blur dan landmark hilang,
    jadi kecepatan tinggi tidak sempat terbaca. Ambang (`PARRY_MIN_SPEED`) masih perlu
    disetel dengan tes langsung
  - Pengaman kecepatan potongan pemain sempat salah hitung dan mematikan fitur terlalu
    cepat (diperbaiki di dfb347f)
  - Kiri atau kanan sarung dipilih dari posisi tangan di layar, jadi bisa tertukar kalau
    dua tangan bersilang. Perbaikan penuh butuh data handedness dari MediaPipe
- Rencana: tes bersama teman di localhost dan Vercel (hasilnya ditulis di Issue #21–#25),
  menyetel ambang tangkis, lalu DC (README cara main, laporan bab Game, `report.pdf`)

## Minggu 4 (10 Des – 16 Des)

- Dikerjakan:
  - Laporan: menulis subbab Tangkap dan Tepis (zona tangkap, jangkauan tangan, syarat
    tangkap dan tepis beserta ambangnya, pantulan, efek dan bunyi) dan subbab Gol,
    Hitung Mundur, dan Hasil Ronde (efek gol, hitung mundur, syarat menang dan kalah,
    layar hasil, tabel tingkat kesulitan) dengan angka dari `game.js` (ea1dce9)
  - Laporan: menggabungkan hasil uji dari teman ke bab Evaluasi dan menyelesaikan
    konflik merge di `05-evaluasi.tex` (fa6878d)
  - Membangun ulang `main.pdf` setelah perubahan laporan (eb2a282)
  - README: mengisi sumber dan lisensi sprite sarung, bola, dan gawang di tabel Sumber
    Aset (dibuat dengan generator gambar AI, lalu dipotong dan diperkecil sendiri)
- Kendala:
  - Konflik merge di `05-evaluasi.tex` karena bab itu diedit bersama anggota lain, jadi
    kedua versi isi tabelnya harus disatukan dulu
- Rencana: menyetel ambang tangkis (`PARRY_MIN_SPEED`) lewat tes langsung dan mengecek
  ulang angka di laporan sebelum dikumpulkan
