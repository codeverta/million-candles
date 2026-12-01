# Cutover ke Cloudflare Pages (Fase 5)

DNS `souvenirlilin.id` sudah di Cloudflare (proxied, saat ini menunjuk ke
Vercel). Cutover tidak perlu pindah nameserver: domain cukup dipasang ke
project Pages, dan Cloudflare mengganti record DNS-nya sendiri.

Semua langkah di dashboard Cloudflare dikerjakan pemilik akun.

## 0. Kenapa Pages, bukan Workers

Cloudflare menyarankan Workers untuk proyek baru, dan dashboard menyebut Pages
"legacy". Pages belum dihentikan dan project yang ada tetap berjalan. Untuk
situs ini dipilih Pages karena diuji 1 Des 2026 dengan 1.397 URL lama:

| Runtime lokal                          | Hasil             |
| -------------------------------------- | ----------------- |
| `wrangler pages dev dist`              | 1.397 OK, 0 gagal |
| `wrangler dev` (Workers Static Assets) | 139 gagal         |

Penyebab di Workers: 59 URL artikel dengan nama file Unicode non-NFC
(ar, bn, kr, ru, vi) menjadi 404, dan 80 URL ber-karakter `, & : (` yang tidak
di-encode (sebagian besar dari GSC) dialihkan dulu lewat 307 sementara.
Karena URL itu sudah terindeks, jangan pindah ke Workers sebelum diuji ulang di
deployment nyata. Pindah belakangan hanya soal mengganti `wrangler.toml` jadi
konfigurasi `assets`.

## 1. Buat project Pages (Git integration)

Di dashboard: Workers & Pages → Create application → klik link kecil
"Continue to Pages" (bukan "Continue with GitHub" di alur Workers).

Pakai Git integration, bukan upload manual. Project upload manual tidak bisa
diubah ke Git integration belakangan, padahal alur "edit kode, push, situs
ter-update" butuh Git integration.

Workers & Pages → Create → Pages → Connect to Git → `codeverta/million-candles`.

| Isian                  | Nilai                                    |
| ---------------------- | ---------------------------------------- |
| Project name           | `souvenirlilin`                          |
| Production branch      | `main`                                   |
| Framework preset       | Astro                                    |
| Build command          | `pnpm build`                             |
| Build output directory | `dist`                                   |
| Environment variable   | `NODE_VERSION` = `22` (`.nvmrc` juga 22) |

Preview deployment otomatis dibuat untuk branch lain, termasuk `feat/astro`,
di `https://feat-astro.souvenirlilin.pages.dev`. Semua `*.pages.dev`
mengirim `X-Robots-Tag: noindex` (lihat `public/_headers`), jadi tidak
bersaing dengan domain asli.

Selama `main` masih berisi Next.js, build production akan gagal. Itu tidak
apa-apa karena domain belum dipasang.

## 2. Uji preview

```bash
node scripts/check-url-parity.mjs --base https://feat-astro.souvenirlilin.pages.dev \
  --gsc <Pages.csv dari GSC> --urls <daftar URL sitemap lama>
```

Harus 0 gagal. Lalu cek manual: beranda di HP, satu artikel, satu produk,
keranjang → WhatsApp, pencarian `/posts?search=lilin`, satu halaman `/ar`
(RTL), dan `/sitemap.xml`.

## 3. Aturan Cloudflare (sebelum domain dipindah)

Zona `souvenirlilin.id`. Selama ini kedua aturan ini dikerjakan
`middleware.ts` di Vercel, jadi harus aktif sebelum Vercel dilepas.

**SSL/TLS → Edge Certificates → Always Use HTTPS: On.**

**Rules → Redirect Rules → Create rule** ("www ke apex"):

- If: Custom filter expression → `(http.host eq "www.souvenirlilin.id")`
- Then: Dynamic, expression
  `concat("https://souvenirlilin.id", http.request.uri.path)`,
  status 301, **Preserve query string** dicentang.

Record DNS `www` tetap ada dan proxied (awan oranye) supaya aturan ini jalan.

**Rules → Transform Rules → Modify Response Header → Create rule**
("noindex pencarian artikel"):

- If (expression):
  ```
  (http.request.uri.path in {"/posts" "/ar/posts" "/bn/posts" "/de/posts" "/en/posts" "/es/posts" "/fr/posts" "/hi/posts" "/ja/posts" "/kr/posts" "/ms/posts" "/pt/posts" "/ru/posts" "/th/posts" "/vi/posts" "/zh/posts"} and (http.request.uri.query contains "search=" or http.request.uri.query contains "category="))
  ```
- Then: Set static → `X-Robots-Tag` = `noindex, follow`.

(Ekspresi `matches`/regex butuh paket Pro, jadi dipakai daftar path.)

## 4. Pindahkan domain

1. Merge `feat/astro` ke `main`, lalu tunggu deploy production Pages hijau.
2. Pages → `souvenirlilin` → Custom domains → Set up a custom domain →
   `souvenirlilin.id`. Cloudflare mengganti record DNS apex dari Vercel ke
   Pages. Perubahannya terasa dalam hitungan menit.
3. Jangan tambahkan `www` sebagai custom domain Pages; www diurus Redirect
   Rule di atas.
4. Cek:
   ```bash
   curl -sI https://souvenirlilin.id/ | grep -iE "^HTTP|server|x-vercel"   # tanpa x-vercel
   curl -sI https://www.souvenirlilin.id/about | grep -iE "^HTTP|location"  # 301 ke apex
   curl -sI "https://souvenirlilin.id/posts?search=lilin" | grep -i x-robots
   ```
   Lalu jalankan `check-url-parity.mjs --base https://souvenirlilin.id`.
5. Biarkan project Vercel tetap hidup selama 2 minggu (jalur rollback).

## 5. Search Console

1. Sitemaps → submit `https://souvenirlilin.id/sitemap.xml` dan
   `https://souvenirlilin.id/image-sitemap.xml`.
2. URL Inspection → Request indexing untuk 10 URL teratas di laporan Pages.
3. Rich Results Test untuk satu produk dan satu artikel.

## 6. Pemantauan (2 minggu)

Setiap hari: GSC Performance (klik, tayangan) dibandingkan dengan hari yang
sama minggu sebelumnya, laporan Pages → Not found (404), dan Crawl stats.

## Rollback

Pemicunya: klik turun lebih dari 20% secara konsisten dibandingkan minggu
yang sama sebelum cutover, atau ada error besar.

1. Pages → Custom domains → hapus `souvenirlilin.id`.
2. DNS → kembalikan record apex ke Vercel (catat nilai lamanya sebelum
   langkah 4.2: Vercel memakai `A 76.76.21.21` atau CNAME
   `cname.vercel-dns.com`).
3. Redirect Rule www boleh tetap; middleware Vercel melakukan hal yang sama.
