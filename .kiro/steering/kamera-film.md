# Aturan kamera untuk scene film (src/studio/films.ts)

- Aperture (depth of field) tidak dibatasi keras. Pakai preset `APERTURE` di films.ts sebagai patokan:
  establishing 0, wide 2, medium/two-shot 4, close-up/OTS 8, ECU mata 12.
- Saat satu karakter di-highlight, karakter lain boleh kena blur, tapi jangan terlalu blur:
  siluet, warna baju, dan topinya harus tetap bisa dikenali.
- Shader bokeh di src/sim/post.ts sudah mencegah halo di tepi objek yang fokus, jadi blur latar boleh lebih kuat
  tanpa merusak outline karakter.
