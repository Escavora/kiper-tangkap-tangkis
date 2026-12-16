# Logbook: Mohd. Musyaffa Alief Athallah (@Escavora)

Bagian: **A, Vision & Integrasi**

## Minggu 1 (19–25 Nov)

- Dikerjakan:
  - Membentuk kelompok dan memilih ide Kiper Tangkap-Tangkis
  - Membuat repo dan konfigurasi awal: `.gitignore`, `.gitattributes`, Git LFS (be582ee)
  - Menyusun kerangka modul sesuai rancangan pipeline: `capture`, `landmark`,
    `audio_fx`, `video_fx`, `recorder`, `game`, `main` (#1)
  - Menulis README dan CHANGELOG (6d23684, 9c929c0)
- Kendala: belum ada
- Rencana: ajukan judul, bagi tugas tim, mulai modul kamera dan deteksi tangan

## Minggu 2 (26 Nov – 2 Des)

- Dikerjakan:
  - Menyusun dokumen pembagian tugas tim (`referensi/pembagian-tugas-tim.pdf`)
  - Membuat Issue #2–#26 dan Milestone M1–M4 di GitHub
  - A1: menyalakan webcam dan mikrofon (#2, cc35be3)
  - A2: deteksi tangan dengan MediaPipe Hand Landmarker (#3, 3c027cc)
  - A7: deploy ke Vercel, cadangan GitHub Pages (#4, 144e2a4)
  - Sebagian A4: tombol Mulai menyalakan kamera dan menampilkan titik tangan,
    FPS, dan latensi (#6, 42ad55c)
- Kendala:
  - Mirror kanvas lewat CSS tidak ikut terekam, jadi dipindah ke gambar kanvas (29845c3)
  - Undangan Collaborator anggota C belum bisa diterima (link "Not Found")
- Rencana: A3 hitung data tangan (#5), lanjut A4 menyambung semua bagian (#6)

## Minggu 3 (3 Des – 9 Des)

- Dikerjakan:
  - A3: hitung pusat telapak, ukuran, keterbukaan, sudut, dan kecepatan tangan,
    dengan penghalusan dan posisi terakhir saat hilang (maks. 2 frame) (#5, 1c2ec55)
  - A3: pelacakan diubah dari satu menjadi dua tangan (#5, 1c2ec55)
  - Menambah tes `node tests/hand_sim.mjs`
  - A4: menyambung deteksi tangan, baca mic, update game, dan gambar di satu loop,
    serta memperbaiki angka latensi yang loncat-loncat (#6, ac84034)
  - Tes A4 di localhost: bola muncul dan memerah di zona tangkap, volume mic
    terbaca, dua tangan terlacak, FPS lancar
  - Mengacak kecepatan dan tinggi arah bola supaya tidak monoton, sudah
    disepakati dengan anggota C (92f04e8)
  - Tes di localhost: keterbukaan sekitar 1,03 saat telapak terbuka dan 0,24 saat
    mengepal
  - Mencatat keputusan tampilan gawang di `docs/diskusi-posisi-gawang.md` (9e755a9)
  - A5: tombol Kalibrasi untuk mengukur telapak terbuka dan kepalan tiap pemain
    (#7, a9f7cc3)
  - Tes A5 di localhost: buka 1,01, kepal 0,24, batas 0,62
  - Tampilan kamera diubah ke 16:9 (854×480) dan mengikuti ukuran jendela (516be82)
  - A6: skor, selamat/kebobolan, sisa teriak, FPS, latensi, waktu rekam, petunjuk
    peluit, dan panel Debug (#8, c43447e)
  - Tes A6 di localhost: HUD, panel Debug, dan kalibrasi berjalan
  - Tampilan game pas satu layar tanpa perlu scroll (64483d3)
  - Teks "Ditangkap"/"Ditepis" dengan poin +3/+1, serta animasi tangkap dan tepis
    untuk satu maupun dua tangan (db1e902)
  - HUD dirombak jadi papan skor stadion dengan font Big Shoulders Display
    (a048054, bbb5bf0, e714806)
  - Satu font judul dipakai di seluruh game, termasuk HUD dan tombol (3af13c3)
  - Tes di localhost (desktop dan HP): papan skor tidak lagi menimpa tanda REC,
    bola yang ditangkap tampil di depan sarung tangan
- Kendala:
  - Ambang ayunan cepat untuk tangkis belum bisa dipatok, angka kecepatan berganti
    terlalu cepat untuk dibaca puncaknya
  - Kanvas sempat tidak membesar karena lebar pembungkusnya mengikuti lebar kanvas
  - HUD sempat tidak muncul karena browser masih memakai file lama dari cache
  - Skor dan jumlah selamat masih 0 karena deteksi tangkap/tangkis (C3) belum jadi
    (sudah teratasi setelah C3 selesai, skor dan selamat kini terhitung)
- Rencana: tes A5 dan A6 di link Vercel bersama 1 teman, lalu lanjut diagram alur
  dan laporan bab Vision (#9)

## Minggu 4 (10 Des – 16 Des)

- Dikerjakan:
  - Panel samping di layar lebar: pengingat gerakan yang menyala tiap gerakan
    berhasil, rekor, beruntun, dan catatan tendangan terakhir (5c2b04e)
  - Latar ambient dari kamera yang diblur untuk mengisi sisi kiri-kanan (5c2b04e),
    lalu dihapus karena membuat FPS turun drastis (09656fe)
  - Padding kartu cara bermain diperlebar (a8fce17)
  - Tes di localhost (layar 1920 px): panel dan rekor tampil benar
  - Ambang teriakan dinaikkan kembali dari 0,10 ke 0,15 karena obrolan biasa sering
    terbaca sebagai teriakan (cc1797b)
  - Laporan: menulis bab Rancangan Sistem (76e662f), subbab Sarung Mengikuti Tangan
    dan Tampilan (8014f0d, 0e92c88), serta bab Deploy (77ea349)
  - Laporan: menambah tangkapan layar permainan di subbab Tampilan (0bea705)
  - Diagram alur sistem: memperbarui ambang teriakan dan menyeragamkan gambar di
    laporan dan README (8de1f76, 5edfc8f), serta menghapus gambar diagram yang tidak
    terpakai (9c459a3)
  - README: mengganti demo GIF dengan cuplikan dari video demo baru (0ac592a)
- Kendala:
  - Panel samping belum dites di layar sempit/HP dan saat main sungguhan dengan kamera
- Rencana: tes panel samping di HP dan link Vercel, lalu lanjut diagram alur dan
  laporan bab Vision (#9)
