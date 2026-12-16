# Laporan Tugas Besar

Sumber LaTeX untuk `report.pdf` (hasil compile `main.pdf` yang di-rename), **maksimal 8 halaman**, mengikuti
[IF ITERA Template](https://www.overleaf.com/latex/templates/if-itera-template/mzszgcxqqxtm)
oleh Martin Clinton Tosima Manullang (CC BY 4.0). Kop di
`figures/ifitera-header.png` diambil dari contoh PDF template tersebut.

## Compile

Butuh TeX Live atau MiKTeX (dengan `latexmk` dan `bibtex`). Dari folder ini:

```bash
latexmk -pdf main.tex   # hasil: main.pdf
latexmk -C main.tex     # hapus hasil compile
```

Kalau lebih dari 8 halaman, muncul peringatan `Laporan lebih dari 8 halaman`.

Kalau muncul `I can't write on file 'main.pdf'`, berkas PDF sedang dikunci
program lain. Tutup pembaca PDF yang membukanya, lalu compile ulang.

## Siapa mengisi apa

| Berkas | Isi | Penanggung jawab |
|--------|-----|------------------|
| `main.tex` | Identitas laporan | Bersama |
| `sections/01-ide.tex` | Ide | Bersama |
| `sections/02-rancangan.tex` | Rancangan sistem | Alief |
| `sections/03-implementasi.tex` | Implementasi tiap efek | Per subbagian (lihat komentar di berkas) |
| `sections/04-deploy.tex` | Deploy | Alief |
| `sections/05-evaluasi.tex` | FPS, latensi, ketahanan | Bersama |
| `sections/06-pembagian-kerja.tex` | Pembagian kerja | Bersama |
| `sections/07-kesimpulan.tex` | Kesimpulan | Bersama |

`preamble.tex` berisi pengaturan format. Tidak perlu diubah saat mengisi.

## Cara mengisi

- Ganti setiap `\isi{...}` (teks biru miring) dengan tulisan sendiri.
- Gambar ditaruh di `figures/`, lalu ganti `\kotakgambar{...}` dengan
  `\includegraphics[width=0.8\linewidth]{nama-berkas}`.
- Rujuk gambar dan tabel dengan `\ref{label}`.
- Tambah pustaka di `references.bib`, rujuk dengan `\cite{kunci}`. Entri yang
  tidak dirujuk tidak muncul di Daftar Pustaka.
