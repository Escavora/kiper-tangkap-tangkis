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
- Kendala:
  - Ambang ayunan cepat untuk tangkis belum bisa dipatok, angka kecepatan berganti
    terlalu cepat untuk dibaca puncaknya
- Rencana: tes A3 dan A4 bersama anggota kelompok di link Vercel lalu tutup #5 dan #6
