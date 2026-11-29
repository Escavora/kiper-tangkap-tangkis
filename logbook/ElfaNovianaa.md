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
