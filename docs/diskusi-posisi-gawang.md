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

Belum ada keputusan. Sementara gawang tetap dipakai seperti sekarang.
