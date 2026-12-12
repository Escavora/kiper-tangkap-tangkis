# Laporan Tugas Besar

Template LaTeX untuk `report.pdf`.

## Compile

Butuh TeX Live atau MiKTeX (dengan `latexmk` dan `biber`). Dari folder ini:

```bash
latexmk        # hasil: report.pdf
latexmk -C     # hapus hasil compile
```

Kalau muncul `I can't write on file 'report.pdf'`, berkas PDF sedang dikunci
program lain. Tutup pembaca PDF yang membukanya, lalu compile ulang.

## Siapa mengisi apa

| Berkas | Isi | Penanggung jawab |
|--------|-----|------------------|
| `main.tex` | Identitas laporan (dosen, prodi, kampus) | Bersama |
| `frontmatter/abstrak.tex` | Abstrak | Bersama |
| `chapters/01-pendahuluan.tex` | Bab I | Bersama |
| `chapters/02-rancangan.tex` | Bab II, rancangan dan pipeline | Alief |
| `chapters/03-vision.tex` | Bab III, vision dan integrasi | Alief |
| `chapters/04-audio.tex` | Bab IV, audio dan rekaman | Elfa |
| `chapters/05-game.tex` | Bab V, game dan visual | Romualdus |
| `chapters/06-pengujian.tex`, `07-penutup.tex` | Bab VI dan VII | Bersama |
| `chapters/lampiran.tex` | Lampiran | Bersama |

`preamble.tex` berisi pengaturan format. Tidak perlu diubah saat mengisi.

## Cara mengisi

- Ganti setiap `\isi{...}` (teks biru miring) dengan tulisan sendiri.
- Gambar ditaruh di `figures/`, lalu ganti `\kotakgambar{...}` dengan
  `\includegraphics[width=0.9\linewidth]{nama-berkas}`.
- Rujuk gambar dan tabel dengan `\cref{label}`.
- Tambah pustaka di `references.bib`, rujuk dengan `\cite{kunci}`. Entri yang
  tidak dirujuk tidak muncul di Daftar Pustaka.
