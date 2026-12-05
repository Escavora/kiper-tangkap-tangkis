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
  - Menambah tombol tes gema, peluit, dan sorak gol di `tests/audio_test.html`
  - Mengetes B2, B3, B5 di localhost dan di link Vercel: tanpa error, peluit
    terdengar dari sisi yang benar, sorak gol termuat dan berbunyi
  - Menulis changelog B2, B3, B5 (9927fdc)
- Kendala:
  - Sorak gol (5 detik) masih berbunyi saat bola berikutnya datang, jadi terasa
    mepet. Sorakan dipotong jadi maksimal 3 detik dan diredam saat peluit
    berikutnya berbunyi (460152c)
  - Suara pertama yang ditemukan berlisensi CC BY-NC, jadi dicari pengganti
    yang CC0 supaya aman dipakai
  - File asli berformat WAV, padahal `.wav` di repo masuk Git LFS, jadi diubah
    ke MP3 (±150 KB)
  - Di game asli, gema dan bunyi tangkap/tangkis belum bisa dites karena masih
    menunggu C3 dan C4 dari anggota C
- Rencana: B6 rekam game + suara jadi `.webm` dengan tombol Rekam (M3), dan
  memberi tahu anggota C bahwa `detectShout()` siap dipakai untuk C4
