# Catatan diskusi: posisi gawang (usulan, belum fiks)

Ditulis oleh @RomualdusHaryPrabowo (bagian C), 2 Des 2026. Untuk dibahas bareng tim.

## Yang bikin aneh

Pas ngetes `tests/game_test.html`, gawangnya kegambar jauh di seberang (atas layar),
padahal bolanya datang ke arah kita, ke kamera. Jadi bola nggak pernah "masuk" ke
gawang itu. Logikanya jadi kebalik: gawang ada di depan, tapi bolanya malah
nyamperin kita.

## Usulan

Pemain itu kipernya, jadi layar atau kamera itu sendiri yang jadi gawang. Gawang
nggak perlu digambar sebagai objek di seberang. Tampilan webcam full layar sudah
jadi "gawang"-nya, dan bola lolos berarti bola menembus layar, itu kebobolan.

## Kenapa masuk akal

- Lebih nyambung dengan arah bola dan efek 3D semu (bola makin besar mendekati layar).
- Layar nggak penuh, jadi tangan dan sarung lebih leluasa dilihat.
- Lebih simpel, nggak perlu mikirin posisi dan ukuran gawang.
- Efek "layar bergoyang" waktu kebobolan malah lebih terasa, karena yang kena
  memang layar kita.

## Yang perlu dipikirin bareng

- Di proposal ada efek "jaring bergetar" waktu kebobolan. Kalau gawang dihapus,
  jaringnya tampil dari mana? Opsi: gambar jaring tipis di pinggir atau overlay
  layar yang bergetar saat gol.
- `assets/sprites/gawang.jpg` sekarang JPG dan nggak transparan. Kalau dipakai
  sebagai jaring overlay, perlu diganti ke PNG transparan. Kalau nggak dipakai,
  filenya bisa dihapus.
- C5 (gambar webcam, sarung, bola, lingkaran target) dan C6 (jaring dan layar
  bergetar) kena dampaknya. Sebaiknya diputuskan sebelum M2 dimulai.

## Yang nggak berubah

Logika di `src/game.js` (arah tendangan, bola membesar, zona tangkap, event `goal`)
aman, nggak perlu diubah. Ini cuma soal tampilan.

## Pertanyaan buat tim

1. Gawang dihapus dan layar jadi gawang, setuju?
2. Kalau iya, jaring bergetar kita bikin dalam bentuk apa: overlay jaring di
   pinggir, atau cukup layar bergoyang dan sorakan?
3. Siapa yang ngurus perubahan di proposal dan README (bagian cara kerja), supaya
   sama dengan hasil akhir?

## Status

Sudah diputuskan, 8 Des 2026, lewat gambar tampilan final dari @Escavora.

## Keputusan

Gawang **tetap digambar**, tapi tidak di seberang. Kamera dilihat dari depan, seperti
dari posisi penendang:

- Tiang dan mistar mengelilingi pemain di tepi layar, jaring di belakangnya.
- Bola ditendang dari arah kamera dan **mengecil** saat terbang menuju bidang
  gawang. Ini kebalikan dari `src/game.js` sekarang, yang membesarkan bola
  ke arah layar.
- Lingkaran target muncul di titik yang akan dicapai bola, selama bola di zona
  kena (skala 0,8–1,0).
- Kebobolan: jaring bergetar, layar bergoyang, sorak GOOOL.
- Teriak: sarung membesar 2 detik dan suara bergema.
- Di layar: HUD atas (skor, jumlah selamat, kebobolan, sisa teriak), indikator
  REC dan durasi di kanan atas, petunjuk "peluit dari kiri/kanan", serta FPS dan
  latensi di kiri bawah.

Jawaban pertanyaan di atas:

1. Gawang tidak dihapus.
2. Jaring digambar di belakang pemain dan bergetar saat kebobolan, ditambah layar
   bergoyang dan sorakan.
3. Belum ditentukan.

Yang perlu disesuaikan:

- C2: arah skala bola dibalik (mengecil).
- C5 dan C6: gambar tiang, mistar, dan jaring. `assets/sprites/gawang.jpg` tidak
  transparan, jadi perlu PNG transparan atau digambar langsung di kanvas.
- A6: HUD butuh jumlah selamat dan kebobolan, yang belum ada di data game.
