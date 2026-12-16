<div align="center">

**Main sekarang:** https://kiper-tangkap-tangkis.vercel.app

<img src="assets/sprites/sarung-tangan-terbuka-kiri.png" width="110" alt="">&nbsp;&nbsp;<img src="assets/sprites/bola.png" width="80" alt="">&nbsp;&nbsp;<img src="assets/sprites/sarung-tangan-terbuka-kanan.png" width="110" alt="">

# Kiper Tangkap-Tangkis

### Jaga gawangmu pakai tangan sungguhan

> Tugas Besar Sistem Teknologi Multimedia: Aplikasi Filter Interaktif (IF25-40305)

Game kiper di browser yang memakai webcam dan mikrofon. Hadang bola dengan sarung kiper virtual yang mengikuti tangan: buka telapak lalu genggam untuk **menangkap**, atau ayunkan tangan untuk **menepis**. Peluit dari kiri, tengah, atau kanan memberi petunjuk arah tendangan, dan teriakan keras membuat sarung membesar sebentar.

<p><img src="docs/demo.gif" width="480" alt="Demo permainan: layar cara main, hitung mundur, bola ditangkap dan ditepis dengan sarung kiper virtual, sarung membesar saat teriak, lalu layar menang dan kalah"></p>

[![Main Sekarang](https://img.shields.io/badge/Main_Sekarang-Vercel-16a34a?style=for-the-badge&logo=vercel&logoColor=white)](https://kiper-tangkap-tangkis.vercel.app)
[![Cadangan](https://img.shields.io/badge/Cadangan-GitHub_Pages-24292f?style=for-the-badge&logo=github&logoColor=white)](https://escavora.github.io/kiper-tangkap-tangkis/)
[![Video Demo](https://img.shields.io/badge/Video_Demo-Google_Drive-dc2626?style=for-the-badge&logo=googledrive&logoColor=white)](https://drive.google.com/file/d/1EZCFB5j3YfBOlNsRtDOvRazgQA8UgTex/view?usp=drivesdk)

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![MediaPipe](https://img.shields.io/badge/MediaPipe-0097A7?style=flat-square&logo=mediapipe&logoColor=white)
![Web Audio API](https://img.shields.io/badge/Web_Audio_API-7c3aed?style=flat-square)
![Canvas 2D](https://img.shields.io/badge/Canvas_2D-ea580c?style=flat-square)
![Tanpa build](https://img.shields.io/badge/tanpa_build-2ea44f?style=flat-square)

</div>

<table align="center">
  <tr>
    <td align="center" width="25%"><img src="assets/sprites/sarung-tangan-terbuka-kiri.png" height="70" alt=""><br><b>Tangkap +3</b><br><sub>buka telapak, lalu genggam</sub></td>
    <td align="center" width="25%"><img src="assets/sprites/sarung-tangan-mengepal-kanan.png" height="70" alt=""><br><b>Tepis +1</b><br><sub>ayunkan tangan menyapu bola</sub></td>
    <td align="center" width="25%"><h3>📣</h3><b>Teriak</b><br><sub>sarung membesar 2 detik</sub></td>
    <td align="center" width="25%"><h3>🎧</h3><b>Dengarkan</b><br><sub>peluit memberi tahu arah bola</sub></td>
  </tr>
</table>

## Daftar Isi

- [Anggota Kelompok](#anggota-kelompok)
- [Cara Main](#cara-main)
- [Menjalankan Secara Lokal](#menjalankan-secara-lokal)
- [Fitur dan Efek](#fitur-dan-efek)
- [Rancangan Pipeline](#rancangan-pipeline)
- [Performa](#performa)
- [Logbook](#logbook)
- [Keterbatasan](#keterbatasan)
- [Bagian yang Dibantu AI](#bagian-yang-dibantu-ai)
- [Sumber Aset](#sumber-aset)
- [Privasi](#privasi)
- [Teknologi](#teknologi)
- [Struktur Project](#struktur-project)

## Anggota Kelompok

| Bagian                | Nama                          | NIM       | GitHub                                                                                                                                             | Tugas utama                                                                                                                       |
| --------------------- | ----------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| A. Vision & Integrasi | Mohd. Musyaffa Alief Athallah | 123140184 | <img src="https://github.com/Escavora.png?size=48" width="24" alt=""> [@Escavora](https://github.com/Escavora)                                     | Webcam dan mikrofon, deteksi tangan (MediaPipe), game loop, FPS dan latensi, kalibrasi, HUD dan panel debug, deploy               |
| B. Audio & Rekaman    | Elfa Noviana Sari             | 123140066 | <img src="https://github.com/ElfaNovianaa.png?size=48" width="24" alt=""> [@ElfaNovianaa](https://github.com/ElfaNovianaa)                         | Deteksi teriakan, gema, peluit stereo, bunyi tangkap/tepis, sorak gol, bunyi menang/kalah dan hitung mundur, rekam video bersuara |
| C. Game & Visual      | Romualdus Hary Prabowo        | 123140083 | <img src="https://github.com/RomualdusHaryPrabowo.png?size=48" width="24" alt=""> [@RomualdusHaryPrabowo](https://github.com/RomualdusHaryPrabowo) | Aturan game, tangkap dan tepis, power-up teriak, gambar sarung, bola, dan gawang, partikel dan efek layar, tampilan halaman       |

Rincian tugas ada di [`referensi/pembagian-tugas-tim.pdf`](referensi/pembagian-tugas-tim.pdf).

## Cara Main

1. Pilih level **Easy**, **Medium**, atau **Hard** di layar cara main, lalu tekan **Mulai** dan izinkan kamera serta mikrofon. Makin tinggi level, bola makin cepat dan makin sering berbelok.
2. Berdiri sekitar 1 meter dari kamera sampai kedua tangan terlihat. Tekan **Kalibrasi** sekali supaya genggaman terbaca pas.
3. Setiap ronde diawali hitung mundur **3, 2, 1, MULAI!**
4. Dengarkan peluit untuk menebak arah tendangan, lalu hadang bola saat lingkaran target muncul:
   - **Tangkap (+3):** buka telapak, lalu genggam saat bola sampai di sarung, atau jepit bola dengan dua tangan.
   - **Tepis (+1):** ayunkan tangan cepat menyapu bola.
   - **Teriak:** sarung membesar 2 detik, maksimal 3× per ronde.
5. **Menang** kalau skor mencapai **20 poin**, **atau** menahan bola **5× berturut-turut**, mana yang lebih dulu. Kebobolan mengulang hitungan beruntun dari 0, tapi skor tidak berkurang.
6. **Kalah** kalau kebobolan **3×** dalam satu ronde.
7. Di layar hasil, pilih **Main lagi** (level sama) atau **Selesai** (kembali ke layar cara main) dengan menahan sarung di tombol, klik, atau Enter/Esc.

<p align="center">
  <img src="docs/report/figures/diagram-alir-main.png" width="100%" alt="Diagram alur permainan: dari layar cara main, tendangan bola, tangkap, tepis, atau gol, sampai layar menang atau kalah">
</p>

> [!TIP]
> Pakai **headphone** supaya arah peluit (kiri, tengah, kanan) terdengar jelas.

## Menjalankan Secara Lokal

Project ini berupa halaman web statis tanpa proses build dan tanpa dependensi yang perlu dipasang. Library MediaPipe dan modelnya dimuat dari internet saat halaman dibuka, jadi tetap butuh koneksi internet.

### Yang perlu disiapkan

- [Git](https://git-scm.com/downloads) untuk mengambil kode.
- Salah satu dari [Python 3](https://www.python.org/downloads/) atau [Node.js](https://nodejs.org/) untuk menjalankan server lokal.
- Browser Chrome atau Edge versi terbaru (disarankan), webcam, dan mikrofon.

### Langkah-langkah

1. **Clone repository.** Buka terminal (PowerShell, Command Prompt, atau Terminal), lalu jalankan:

   ```bash
   git clone https://github.com/Escavora/kiper-tangkap-tangkis.git
   ```

2. **Masuk ke folder project.** Semua perintah berikutnya dijalankan dari folder ini (folder yang berisi `index.html`).

   ```bash
   cd kiper-tangkap-tangkis
   ```

3. **Jalankan server lokal.** Webcam dan mikrofon hanya bisa diakses lewat `localhost` atau HTTPS, jadi `index.html` tidak bisa dibuka langsung dengan klik dua kali. Pilih salah satu:

   Dengan Python:

   ```bash
   python -m http.server 8000
   ```

   Jika perintah `python` tidak dikenali, coba `py` (Windows) atau `python3` (macOS/Linux).

   Dengan Node.js:

   ```bash
   npx serve .
   ```

   Saat pertama kali, `npx` bisa meminta izin mengunduh paket `serve`. Ketik `y` lalu Enter.

4. **Buka di browser.** Untuk Python, buka `http://localhost:8000`. Untuk `npx serve`, buka alamat yang ditampilkan di terminal (biasanya `http://localhost:3000`).

5. **Izinkan kamera dan mikrofon.** Pilih level, tekan **Mulai**, lalu pilih **Izinkan** pada permintaan akses dari browser. Cara bermain ada di bagian [Cara Main](#cara-main).

6. **Matikan server** dengan menekan `Ctrl + C` di terminal setelah selesai.

Untuk mengambil pembaruan terbaru di lain waktu, jalankan `git pull` dari folder project.

### Jika ada kendala

| Kendala                              | Solusi                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Port 8000 sudah dipakai              | Ganti angka port, misalnya `python -m http.server 8080`, lalu buka `http://localhost:8080`                   |
| Kamera atau mikrofon tidak aktif     | Periksa izin situs di ikon sebelah kiri alamat browser, tutup aplikasi lain yang memakai kamera, lalu muat ulang |
| Akses dari perangkat lain lewat IP   | Kamera diblokir pada HTTP selain `localhost`. Gunakan versi yang sudah di-deploy (HTTPS)                     |

## Fitur dan Efek

| No  | Pemicu                        | Efek                                                                      |
| --- | ----------------------------- | ------------------------------------------------------------------------- |
| 1   | Posisi telapak tangan         | Sarung kiper menempel dan berputar mengikuti tangan                       |
| 2   | Buka lalu genggam ≤ 300 ms    | Bola tertangkap, bunyi "dug", skor +3                                     |
| 3   | Ayunan cepat                  | Bola terpental, partikel rumput, bunyi "plak", skor +1                    |
| 4   | Teriakan (maks. 3× per ronde) | Sarung membesar 2 detik, gema stadion                                     |
| 5   | Arah tendangan                | Peluit dari kiri, tengah, atau kanan sesuai sasaran bola (stereo panning) |
| 6   | Bola lolos                    | Jaring bergetar, layar bergoyang, sorak penonton                          |
| 7   | Awal ronde                    | Hitung mundur 3, 2, 1, MULAI! dengan bunyi "tit"                          |
| 8   | Ronde selesai                 | Layar MENANG atau KALAH dengan bunyi menang/kalah                         |

Fitur pendukung: pilihan level, kalibrasi tangan, overlay FPS dan latensi, panel debug, panel samping (gerakan, rekor, beruntun, riwayat tendangan), serta rekam dan unduh video bersuara (`.webm`).

## Rancangan Pipeline

<p align="center">
  <img src="docs/report/figures/diagram-alur-sistem.jpeg" width="640" alt="Diagram alur sistem: webcam dan mikrofon diproses, diteruskan ke aturan game, lalu menjadi efek visual, suara, dan rekaman">
</p>

Semuanya jalan di browser. Tiap frame, game membaca posisi tangan dan volume mic, menghitung apa yang terjadi dengan bolanya, lalu menggambar dan membunyikan hasilnya.

Beberapa hal yang kami pilih, dan alasannya:

- Kami tidak pakai server. Kalau tiap gambar kamera harus dikirim dulu, sarungnya akan telat mengikuti tangan. Lagi pula dengan begini muka dan suara pemain tidak perlu keluar dari laptopnya.
- Tangan cuma dideteksi kalau ada frame baru dari kamera, karena layar refresh lebih sering daripada kamera. Kalau frame yang sama diproses lagi, laptop kerja dua kali dan tangan terbaca diam, padahal tepisan dideteksi dari kecepatan tangan.
- `game.js` tidak mengurus suara atau gambar. Dia cuma melaporkan "bola ketangkap" atau "gol", terus `main.js` yang memutar bunyi dan efeknya. Jadi aturan mainnya bisa kami tes di Node.js tanpa menyalakan kamera, dan kami bertiga bisa mengerjakan game, audio, dan vision barengan.
- Supaya pemain kelihatan berdiri di depan gawang, badannya harus dipisahkan dulu dari background (pakai Selfie Segmenter dari MediaPipe, mirip blur background di Zoom). Proses ini berat, jadi di laptop yang lemot kami jalankan tiap 2 sampai 4 frame atau dimatikan sekalian, biar kontrolnya tetap responsif.
- Gambar kamera dicerminkan di canvas. Kalau pakai CSS, video rekamannya akan kebalik dari yang dilihat pemain, soalnya rekaman diambil dari canvas.

## Performa

Diukur dengan merekam satu ronde di tiap laptop, lalu merata-ratakan angka FPS dan latensi yang tampil di pojok kiri bawah layar game.

| Perangkat            | Browser        | FPS rata-rata | Latensi rata-rata |
| -------------------- | -------------- | ------------- | ----------------- |
| HP Victus 15         | Chrome         | 34,5          | 33,1 ms           |
| ASUS VivoBook 14 (1) | Microsoft Edge | 21,2          | 51,3 ms           |
| ASUS VivoBook 14 (2) | Microsoft Edge | 15,5          | 72,6 ms           |

## Logbook

- [Mohd. Musyaffa Alief Athallah (@Escavora)](logbook/Escavora.md)
- [Elfa Noviana Sari (@ElfaNovianaa)](logbook/ElfaNovianaa.md)
- [Romualdus Hary Prabowo (@RomualdusHaryPrabowo)](logbook/RomualdusHaryPrabowo.md)

Riwayat perubahan lengkap ada di [`CHANGELOG.md`](CHANGELOG.md).

## Keterbatasan

- Deteksi tangan memakai satu titik di tengah telapak, dan ayunan yang terlalu cepat membuat gambar tangan buram sehingga posisi tangan bisa hilang sesaat.
- Deteksi tangan menurun kalau pemain membelakangi lampu atau berdiri sekitar 2 m dari kamera. Hasil terbaik di ruangan terang dengan jarak sekitar 1 m.
- Performa bergantung pada laptop. Di tiga laptop yang diuji, FPS rata-ratanya 15,5 sampai 34,5.
- Library dan model MediaPipe dimuat dari internet, jadi game tidak bisa dimainkan tanpa koneksi.
- Arah peluit paling jelas terdengar dengan headphone. Di speaker laptop yang kiri-kanannya berdekatan, beda kiri, tengah, dan kanan kurang terasa.
- Peluit mengikuti sasaran awal bola. Bola bisa berbelok di tengah lintasan (paling sering di level Hard), sehingga arah peluit tidak selalu sama dengan arah akhir bola.
- Rekaman `.webm` dari Chrome tidak menyimpan durasi, jadi videonya tidak bisa digeser (seek) di beberapa pemutar.

## Bagian yang Dibantu AI

Kami pakai asisten AI selama mengerjakan proyek ini, untuk:

- menulis dan merapikan sebagian kode, mencari bug, dan membuat test
- menyusun draf laporan, README, dan logbook
- membuat diagram pipeline dan memotong video main jadi GIF demo
- membuat gambar sarung, bola, dan gawang (pakai generator gambar AI)

Idenya, aturan mainnya, dan keputusan apa yang masuk atau dibuang tetap dari kami.

Cara kami ngecek hasilnya:

- Logika game dan hitungan tangan dites di Node.js (folder `tests/`).
- Selebihnya kami mainkan sendiri pakai kamera dan mic, karena banyak masalah baru kelihatan di situ. Contohnya batas volume teriak: di 0,10 ngobrol biasa sudah kebaca teriak, jadi kami naikkan ke 0,15.
- Angka FPS, latensi, dan uji ketahanan di laporan diambil dari pengujian kami di laptop sungguhan.
- Draf tulisan kami baca dan revisi dulu, dan klaim teknisnya dicocokkan lagi dengan kode.

## Sumber Aset

| Aset                                              | Sumber                                                                                                                                                                       | Lisensi               |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Sorak penonton (`assets/audio/sorak_gol.mp3`)     | ["goalloop.wav" oleh huubjeroen](https://freesound.org/people/huubjeroen/sounds/113698/), diubah ke MP3                                                                      | CC0                   |
| Bunyi menang (`assets/audio/menang.mp3`)          | ["8-Bit Level Complete" oleh Qvantor](https://freesound.org/people/Qvantor/sounds/878321/), diubah ke MP3                                                                    | CC0                   |
| Bunyi kalah (`assets/audio/kalah.mp3`)            | ["8-bit Game Over Sound/Tune" oleh EVRetro](https://freesound.org/people/EVRetro/sounds/533034/), diubah ke MP3                                                              | CC0                   |
| Bunyi tangkap, tepis, peluit, gema, hitung mundur | Dibuat sendiri dengan Web Audio API                                                                                                                                          | –                     |
| Huruf judul dan HUD (`assets/fonts/`)             | Big Shoulders Display 800, subset latin                                                                                                                                      | SIL Open Font License |
| Sarung, bola, dan gawang (`assets/sprites/`)      | Dibuat dengan generator gambar AI, lalu dipotong dan diperkecil sendiri oleh tim                                                                                                                                                        | Karya tim (hasil AI)  |
| Library deteksi tangan dan pemotongan orang       | [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) 1.2.3 lewat jsDelivr, model Hand Landmarker dan Selfie Segmenter dari Google | Apache 2.0            |

## Privasi

- Gambar kamera dan suara mikrofon diproses langsung di browser pemain. Tidak ada frame atau suara yang dikirim ke server.
- Dari internet, halaman hanya mengunduh library dan model MediaPipe. Data pemain tidak ikut terkirim.
- Rekaman video hanya dibuat kalau pemain menekan **Rekam**, dan hasilnya hanya diunduh ke perangkat pemain, tidak diunggah ke mana pun.
- Yang disimpan di browser (localStorage) hanya angka rekor skor.

## Teknologi

- [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker): Hand Landmarker untuk deteksi tangan, Image Segmenter untuk memisahkan pemain dari latar
- Web Audio API: analisis volume, efek gema, stereo panning, dan bunyi efek
- Canvas 2D: rendering efek visual
- MediaRecorder: rekaman video bersuara

## Struktur Project

```
.
├── index.html
├── css/style.css
├── assets/
│   ├── audio/          # sorak penonton, bunyi menang dan kalah
│   ├── fonts/          # huruf judul dan HUD
│   └── sprites/        # sarung, bola, gawang
├── src/
│   ├── main.js         # game loop, FPS dan latensi, menyambungkan semua modul
│   ├── capture.js      # akses webcam dan mikrofon
│   ├── landmark.js     # Hand Landmarker dan pelacak tangan
│   ├── game.js         # aturan permainan, skor, ronde, hitung mundur
│   ├── audio_fx.js     # analisis volume dan efek audio
│   ├── video_fx.js     # sprite, partikel, HUD, layar hasil
│   ├── side_panels.js  # panel samping: gerakan, rekor, beruntun
│   └── recorder.js     # rekam dan unduh .webm
├── tests/              # test logika (Node.js) dan halaman tes audio/render
├── docs/               # diagram, rencana fitur, catatan diskusi
├── logbook/            # logbook tiap anggota
└── referensi/          # spesifikasi tugas dan pembagian tugas tim
```

---

<div align="center">
<img src="assets/sprites/bola.png" width="36" alt=""><br>
<sub>Tugas Besar Sistem Teknologi Multimedia · Institut Teknologi Sumatera · 2026</sub><br>
<a href="#kiper-tangkap-tangkis">⬆ Kembali ke atas</a>
</div>
