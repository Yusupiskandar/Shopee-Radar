# Rencana Teknis: Radar versi SaaS sewa

Status: tahap 1–5 sudah dikerjakan di branch `fitur/saas` (2026-12-05). Tahap 6 menunggu nama aplikasi, akun Neon/Vercel,
harga, dan nomor WhatsApp (lihat bagian 9).

Perbedaan dari rencana awal:
- **Login memakai sesi sendiri** (JWT di cookie httpOnly + `session_version` di database, `jose` + `bcryptjs`), bukan Auth.js.
  Fiturnya sama (email + password, satu sesi per akun) dengan kode yang lebih sedikit.
- **Database lokal PGlite** saat `DATABASE_URL` kosong, supaya bisa dicoba tanpa akun Neon.
- **Panel unggah dipindah** dari dashboard ke `/admin/data`; dashboard menjadi read-only untuk semua peran.
- **Menghapus snapshot** juga menghapus produk yang terakhir diperbarui oleh snapshot itu.
- Rate limit disimpan di memori per instance server (cukup untuk tahap awal).

**Cakupan:** fitur Radar saja (Buat Video tidak ikut), pembayaran manual. Hanya admin yang
memasukkan data, pelanggan hanya bisa melihat.

> **Penting: link affiliate.** Data produk sekarang menyimpan `affiliateLink`, yaitu link affiliate
> yang terikat ke akun pengambil data. Karena admin yang mengambil data, link itu milik admin.
> Kalau ditampilkan ke pelanggan, komisi promosi mereka masuk ke admin. `affiliateLink` tidak
> disimpan dan tidak ditampilkan; pelanggan diberi `productLink` untuk dibuatkan link mereka sendiri.

## 1. Stack

| Bagian | Pilihan | Alasan |
|---|---|---|
| Hosting | Vercel | Tanpa fitur video, aplikasi bisa jalan serverless |
| Database | Postgres (Neon atau Supabase) | Paket gratisnya cukup untuk tahap awal |
| ORM | Drizzle | Ringan, TypeScript, migrasi sederhana |
| Login | Auth.js dengan email dan password | Akun dibuat oleh admin, tanpa pendaftaran publik |
| Hash password | bcrypt/argon2 | |

Menu **Buat Video** disembunyikan di versi online dengan flag env `FEATURE_VIDEO=false`, tapi tetap
bisa dipakai saat aplikasi dijalankan secara lokal.

## 2. Skema database

```
users
  id, email (unik), password_hash, name, phone
  role            'admin' | 'customer'
  active_until    timestamp            ← masa sewa
  disabled        boolean
  session_version int                  ← untuk mencegah satu akun dipakai ramai-ramai
  created_at

payments                               ← catatan pembayaran manual
  id, user_id, amount, days_added, method, note, created_by, created_at

snapshots                              ← satu kali unggahan dari admin
  id, label, list_type, category_id, total_count, product_count
  fetched_at, uploaded_by, created_at

products                               ← data terkini yang dibaca pelanggan
  id (itemid Shopee), shop_id, category_id, name, shop_name, shop_location,
  image, created_at_shopee, official, verified, product_link,
  sold30, sold_total, sold_total_text, price, price_before, discount,
  commission, commission_seller, commission_default, commission_max,
  commission_per_sale, rating, rating_count, likes, stock,
  sources text[], last_snapshot_id, updated_at
  -- affiliate_link TIDAK disimpan

product_history                        ← riwayat, untuk tren di kemudian hari
  snapshot_id, product_id, sold30, sold_total, price, commission, stock
  PK (snapshot_id, product_id)

user_settings
  user_id, criteria jsonb             ← Kriteria milik masing-masing pelanggan
```

Catatan:
- `ageMonths` dan `momentum` **tidak disimpan**, tapi dihitung saat data dibaca dari
  `created_at_shopee`. Kalau disimpan, umur produk akan berhenti di tanggal unggah.
- `product_history` sudah dicatat sejak hari pertama walaupun belum ditampilkan, supaya grafik tren
  nanti punya riwayat data.

## 3. Alur admin: memasukkan data

1. Admin menjalankan snippet yang sudah ada di portal affiliate dan mendapatkan file JSON.
2. Di `/admin/data`, file diunggah. **Parsing dilakukan di browser** dengan `parsePayload` yang sudah
   ada di `src/lib/shopee.ts`. Alasannya, JSON mentah dari Shopee bisa melebihi batas body Vercel
   (4,5 MB).
3. Hasil parsing dikirim ke `POST /api/admin/snapshots` dalam potongan sekitar 500 produk.
4. Server membuat baris `snapshots`, melakukan upsert ke `products`, lalu menambah baris di
   `product_history`.
5. Halaman admin menampilkan daftar snapshot (tanggal, kategori, jumlah produk) beserta tombol hapus.

Produk yang lama tidak diperbarui tetap ditampilkan dengan label "data per [tanggal]", jadi
pelanggan tahu seberapa segar datanya.

## 4. Alur pelanggan: melihat data

1. Pelanggan login di `/login`.
2. Middleware memeriksa sesi. Kalau `active_until` sudah lewat atau akun `disabled`, pelanggan
   diarahkan ke `/langganan-habis`.
3. Dashboard memanggil `GET /api/products`, yang mengembalikan semua produk tanpa `affiliateLink`.
4. Penyaringan, pengurutan, dan Sinyal tetap berjalan di browser memakai logika yang sudah ada,
   jadi perubahan pada `src/components/Dashboard.tsx` kecil:
   - sumber data diganti dari `localStorage` ke API;
   - panel unggah payload dan `src/components/FetchHelper.tsx` hanya muncul untuk admin;
   - Kriteria disimpan ke `user_settings` lewat `PUT /api/me/settings`;
   - tombol salin link affiliate diganti "Buka produk" (memakai `productLink`).
5. Ekspor CSV ditiadakan untuk pelanggan, atau dibatasi misalnya hanya hasil yang lolos dan maksimal
   50 baris.

## 5. Alur sewa dan pembayaran manual

1. Calon pelanggan menghubungi admin lewat WhatsApp, lalu membayar dengan transfer.
2. Di `/admin/pelanggan` admin menekan **Buat akun** (email dan password sementara) atau
   **Perpanjang +30 hari**.
3. Setiap perpanjangan tercatat di `payments`, dengan aturan
   `active_until = max(sekarang, active_until) + days`.
4. Pelanggan melihat status sewanya di `/akun`, termasuk sisa hari, ganti password, dan instruksi
   pembayaran beserta tombol WhatsApp.
5. Mulai H-3, dashboard menampilkan banner "Sewa berakhir 3 hari lagi".

## 6. Perlindungan data dan akun

- **Satu sesi aktif per akun.** Login baru menaikkan `session_version`, sehingga sesi lama otomatis
  keluar. Ini mencegah satu akun sewaan dipakai bersama.
- **Rate limit** pada `/api/products` dan `/login`.
- Semua route `/api/admin/*` hanya bisa diakses peran `admin`, dan dicek di server, bukan sekadar
  disembunyikan di tampilan.
- Konsekuensi yang diterima: karena data dikirim utuh ke browser, pelanggan yang paham teknis tetap
  bisa menyalinnya. Kalau nanti ini jadi masalah, penyaringan bisa dipindah ke server dengan
  pagination.

## 7. Halaman dan route

| Path | Akses | Isi |
|---|---|---|
| `/login` | publik | Form login |
| `/` | pelanggan aktif dan admin | Dashboard Radar |
| `/akun` | login | Status sewa, ganti password |
| `/langganan-habis` | login | Info perpanjangan dan tombol WhatsApp |
| `/admin/data` | admin | Unggah dan daftar snapshot |
| `/admin/pelanggan` | admin | Daftar pelanggan, buat akun, perpanjang, nonaktifkan, riwayat bayar |
| `/api/products` | pelanggan aktif | Data produk |
| `/api/me/settings` | login | Simpan Kriteria |
| `/api/admin/*` | admin | Snapshot dan pelanggan |

## 8. Tahapan kerja

| Tahap | Isi | Hasil yang bisa dicek |
|---|---|---|
| 1 | Setup Drizzle, Postgres, skema, dan akun admin pertama (script seed) | Bisa login sebagai admin |
| 2 | Panel `/admin/data`: unggah dan simpan snapshot | Data masuk ke database |
| 3 | Dashboard membaca dari API, panel unggah hanya untuk admin, `affiliateLink` disembunyikan | Pelanggan melihat data read-only |
| 4 | `/admin/pelanggan`, pengecekan `active_until`, `/akun`, `/langganan-habis` | Sewa bisa dibuat, diperpanjang, dan habis |
| 5 | Satu sesi per akun, rate limit, batas ekspor, flag video | Siap dipakai pelanggan |
| 6 | Ganti nama aplikasi, deploy ke Vercel dan Neon, halaman S&K dan kebijakan privasi | Online |

Tahap 1–4 adalah inti agar aplikasi bisa disewakan. Tahap 5–6 merapikan sebelum dibuka ke pelanggan.

## 9. Yang perlu disiapkan pemilik

- **Nama aplikasi baru**, karena "Shopee Radar" memakai merek dagang Shopee.
- **Akun Neon/Supabase dan Vercel.**
- **Harga dan durasi sewa**, misalnya Rp X per 30 hari, untuk ditampilkan di `/langganan-habis`.
- **Nomor WhatsApp** untuk tombol pembayaran.

## 10. Risiko yang diterima

- **Akun affiliate admin bisa diblokir** kalau pengambilan data terlihat seperti scraping. Ambil
  secukupnya dengan jeda, dan siapkan akun cadangan.
- **Ketentuan Shopee:** menjual ulang data dari portal affiliate termasuk area abu-abu.
- **Endpoint bisa berubah:** kalau Shopee mengubah API portal affiliate, snippet pengambil data
  perlu diperbaiki.
- **Komisi bisa berbeda per akun:** tampilkan catatan bahwa persentase komisi mengikuti data admin.
