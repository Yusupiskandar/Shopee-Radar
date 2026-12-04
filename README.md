# Shopee Radar

Riset produk affiliate dengan akun login: admin mengunggah data, pelanggan (sewa) hanya melihat.
Rencana lengkap: [docs/RENCANA-SAAS.md](docs/RENCANA-SAAS.md).

## Menjalankan secara lokal

```bash
npm install
cp .env.example .env.local                           # isi seperlunya; semua boleh kosong untuk lokal
npm run admin:create -- admin@contoh.com passwordKamu  # membuat database + akun admin pertama
npm run dev
```

Tanpa `DATABASE_URL`, data disimpan di database lokal PGlite (folder `.data/`, tidak masuk git).
PGlite hanya bisa dibuka satu proses: jalankan `admin:create` / `db:migrate` saat `npm run dev` **mati**.

## Alur

| Peran | Halaman |
|---|---|
| Admin | `/admin/data`: unggah file hasil script (diparsing di browser, dikirim per 500 produk). `/admin/pelanggan`: buat akun, perpanjang sewa, reset password, nonaktifkan, riwayat bayar |
| Pelanggan | `/`: dashboard read-only (tanpa link affiliate, tombol **Buka produk**). `/akun`: status sewa & ganti password. `/langganan-habis` saat sewa berakhir |

- Satu sesi aktif per akun: login di perangkat baru mengeluarkan perangkat lama.
- Link affiliate (`long_link`) tidak pernah disimpan maupun dikirim ke pelanggan.
- Kriteria tersimpan per akun. Ekspor CSV pelanggan: hanya produk lolos, maksimal `CUSTOMER_EXPORT_LIMIT` baris.

## Database

- Skema: `src/lib/server/schema.ts`. Setelah mengubah skema: `npm run db:generate` lalu `npm run db:migrate`.
- Online (Neon/Supabase): isi `DATABASE_URL` dan `AUTH_SECRET`, jalankan `npm run db:migrate` dan
  `npm run admin:create` sekali dari komputer lokal, lalu set `FEATURE_VIDEO=false` di Vercel.
## Buat Video (`/video`)

Halaman untuk membuat video slideshow produk 9:16 (1080×1920, MP4) dengan Remotion:
foto produk + teks animasi kata demi kata + voiceover dari naskah.

1. Unggah foto (urutkan dengan geser), isi info produk (opsional), lalu tulis naskah.
   Satu baris = satu adegan. Tombol **Rapikan pakai AI** (Gemini) mengubah deskripsi panjang jadi naskah.
2. Pilih suara: ElevenLabs atau Gemini TTS. Durasi tiap adegan mengikuti panjang suaranya.
3. Klik **Buat video** → suara dibuat per kalimat (di-cache), lalu render berjalan di proses
   terpisah (`scripts/render-video.mjs`). Setelah selesai, klik **Download MP4**.

API key dibaca dari `.env.local` atau environment Windows (`setx`):

```
ELEVENLABS_API_KEY=...
GEMINI_API_KEY=...          # opsional: GEMINI_API_KEY_2 … _9 sebagai cadangan
GEMINI_TEXT_MODEL=...       # opsional, default memilih model flash terbaru
```

File kerja (foto, suara, hasil render) disimpan di `.video-work/` (tidak masuk git).
Render butuh server lokal (`npm run dev` / `npm start`), bukan hosting serverless.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
