This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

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
