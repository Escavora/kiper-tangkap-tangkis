# Logbook: Elfa Noviana Sari (@ElfaNovianaa)

Bagian: **B, Audio & Rekaman**

## Minggu 1 (19–25 Nov)

- Dikerjakan:
  - Menentukan kelompok dan memilih ide Kiper Tangkap-Tangkis
- Kendala: belum ada
- Rencana: terima pembagian tugas, mulai modul audio

## Minggu 2 (26 Nov – 2 Des)

- Dikerjakan:
  - Clone repo, atur akun Git, dan login GitHub di laptop
  - Halaman tes audio `tests/audio_test.html` untuk mengetes suara tanpa menunggu
    game jadi (9648385)
  - B1: baca volume mic (RMS) dan deteksi teriakan, batas 0.15 dari hasil ukur
    (puncak bicara 0.012, puncak teriak 0.405) (#10, 544ffd0)
  - B4: bunyi "dug" saat tangkap dan "plak" saat tangkis (#11, 544ffd0)
  - Mengetes B1 dan B4 di halaman tes (localhost): RMS terbaca, teriakan
    terdeteksi sekali per teriakan, bicara biasa tidak memicu, bunyi dug/plak
    jelas berbeda dan tidak pecah saat beruntun
  - Menulis changelog B1, B4, dan halaman tes (fa36f48)
- Kendala:
  - Setting mic di halaman tes beda dengan `capture.js` (noiseSuppression),
    jadi disamakan supaya hasil ukur RMS sesuai kondisi game
- Rencana: melanjutkan tugas audio M2

## Minggu 3 (3 Des – 9 Des)

- Dikerjakan:
  - B2: gema stadion pada suara mic selama 2 detik saat teriak (DelayNode +
    feedback), sisa gema meredup pelan dan teriakan baru memperpanjang gema
    (#12, 0be5ab8)
  - B3: peluit terdengar dari kiri/kanan sesuai arah bola dengan StereoPannerNode,
    pan = (x_target / lebar) × 2 − 1 (#13, 0be5ab8)
  - B5: mencari suara sorak penonton, memilih "goalloop.wav" oleh huubjeroen
    dari Freesound (lisensi CC0), diubah ke MP3, lalu diputar saat kebobolan
    (#14, bb5fc6a)
  - Mengetes B2, B3, B5 di localhost dan di link Vercel: tanpa error, peluit
    terdengar dari sisi yang benar, sorak gol termuat dan berbunyi
  - Menulis changelog B2, B3, B5 (9927fdc)
  - B6: rekam game beserta suara jadi `.webm` lewat tombol Rekam/Berhenti dan link
    unduh. Video kanvas (30 fps) dan campuran suara setelah compressor masuk ke satu
    MediaRecorder, mencoba VP9, lalu VP8 (Firefox) (7db5b84, 1321211, b6f24d2)
  - Memperbaiki bunyi "dug" yang hampir tidak terdengar di speaker laptop: ditambah
    ketukan pendek di nada menengah (±1,2 kHz) dan nada dentumnya dinaikkan (87ef879)
  - Menurunkan batas teriakan dari 0.15 ke 0.10 supaya sarung lebih mudah membesar
    (87ef879, b0cb1c0)
  - Mencari bunyi menang dan kalah berlisensi CC0 di Freesound: "8-Bit Level
    Complete" oleh Qvantor (diputar 2× supaya sepanjang bunyi kalah) dan "8-bit Game
    Over Sound/Tune" oleh EVRetro (e036f62)
  - Aturan ronde: menang di 20 poin, kalah saat kebobolan 3 kali, layar hasil
    MENANG/KALAH dengan efek, lalu pilih Main lagi atau Selesai dengan menahan sarung
    di tombol, klik, atau Enter/Esc (dcc0b1b)
  - Menghapus panah dan tulisan arah peluit di layar, supaya arah tendangan ditebak
    dari bunyi peluit kiri/kanan (dd66168)
  - Layar cara main sebelum game dimulai (8c3e1e9)
  - Menulis changelog untuk semua perubahan di atas (217fe2c)
- Kendala:
  - Sorak gol (5 detik) masih berbunyi saat bola berikutnya datang, jadi terasa
    mepet. Sorakan dipotong jadi maksimal 3 detik dan diredam saat peluit
    berikutnya berbunyi (460152c)
  - Suara pertama yang ditemukan berlisensi CC BY-NC, jadi dicari pengganti
    yang CC0 supaya aman dipakai
  - Bunyi "dug" awalnya hampir semuanya nada rendah (di bawah 400 Hz) yang tidak
    terdengar di speaker laptop, baru terdengar jelas di headphone
  - Rekaman `.webm` dari Chrome tidak menyimpan durasi, jadi videonya tidak bisa
    digeser (seek), dan ±1 detik suara pertama hilang kalau Rekam ditekan tepat
    setelah game dimulai
- Rencana: B7 tes audio di Chrome dan Firefox bersama 1 teman (#16), lalu video demo
  dan bab Audio di laporan (paling lambat 17 Des)

## Minggu 4 (10 Des – 16 Des)

- Dikerjakan:
  - B7: tes audio di Chrome dan Firefox (#16) selesai
  - Panel samping menyesuaikan ukuran layar: game sedikit dikecilkan supaya panel muat,
    dan huruf panel ikut berskala dengan lebarnya (0f3bb18, f2736b9)
  - Bunyi hitung mundur: "tit" pendek di tiap angka dan nada lebih tinggi saat MULAI,
    dibuat langsung dengan Web Audio (gelombang segitiga) tanpa file audio baru
    (51b4e61, b250ecf)
  - Hitung mundur 3, 2, 1, MULAI! di awal tiap ronde supaya pemain sempat bersiap;
    selama hitungan belum ada tendangan dan teriakan tidak memakan jatah (8677d31)
  - Aturan menang baru (Bagian A): menang kalau skor 20 **atau** menahan 5×
    berturut-turut, kebobolan mengulang beruntun dari 0, kalah tetap di 3× kebobolan.
    Papan skor menampilkan BERUNTUN x/5, layar cara main punya kartu Menang dan Kalah
    terpisah, dan layar hasil menyebut cara menangnya (8677d31, 3fbb779)
  - Teks peluit diperbaiki jadi "kiri, tengah, atau kanan", karena arah peluit
    mengikuti posisi sasaran bola dan bisa terdengar dari tengah (8677d31)
  - Bagian "Aturan Main" di README dan Bagian A di rencana fitur disesuaikan dengan
    aturan baru (2020cfd, 423c24c)
  - Memperbarui diagram cara kerja game: versi lengkap untuk laporan dan versi ringkas
    untuk README
- Kendala:
  - Usulan awal "menang 3 tahan beruntun" membuat ronde bisa selesai hanya dalam 3
    tendangan dan membingungkan karena skor tidak lagi menentukan menang, jadi
    diputuskan dua cara menang: skor 20 atau 5 beruntun
- Rencana: video demo (2–4 menit) dan bab Audio di laporan, melengkapi README
  bersama kelompok (paling lambat 17 Des)
