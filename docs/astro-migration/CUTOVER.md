# Cutover ke Cloudflare Workers (Fase 5)

DNS `souvenirlilin.id` sudah di Cloudflare (proxied, saat ini menunjuk ke
Vercel). Cutover tidak perlu pindah nameserver: domain cukup dipasang ke
Worker `souvenirlilin`, dan Cloudflare mengganti record DNS-nya sendiri.

Semua langkah di dashboard Cloudflare dikerjakan pemilik akun.

## 0. Kenapa Workers (dan kenapa ada worker.js)

Cloudflare mengarahkan proyek baru ke Workers (Static Assets) dan menyebut
Pages "legacy", jadi situs ini memakai Workers. Konfigurasinya di
`wrangler.jsonc`; `_redirects` dan `_headers` dibaca sama seperti di Pages.

Uji 1 Des 2026 dengan 1.397 URL lama (`wrangler dev`): tanpa `worker.js`, 139
gagal. Workers mencocokkan path persis seperti nama file, sedangkan URL
artikel yang sudah terindeks ada yang memakai bentuk Unicode non-NFC (ar, bn,
kr, ru, vi; 59 URL → 404) dan karakter `, & : +` tanpa encoding (80 URL →
307 sementara). `worker.js` (±20 baris, hanya untuk `/posts/*`,
`/<lang>/posts/*`, `/Million-Candles/*`) menormalkan permintaan itu dan
menyajikan halaman yang sama dengan 200 di URL aslinya, jadi tidak ada URL
terindeks yang berubah. Nama file artikel di `dist/` dinormalkan ke NFC oleh
`scripts/postbuild.mjs`. Dengan keduanya: 1.397 OK, 0 gagal.

Halaman selain artikel dan foto lama dilayani langsung oleh aset, tanpa
menjalankan Worker (tidak ada biaya Worker, tidak ada batas request Worker).

## 1. Buat project Workers (Git integration)

Workers & Pages → Create application → Continue with GitHub →
`codeverta/million-candles`.

| Isian                                | Nilai                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------- |
| Project/Worker name                  | `souvenirlilin` (harus sama dengan `name` di `wrangler.jsonc`)            |
| Production branch                    | `main`                                                                    |
| Build command                        | `pnpm build`                                                              |
| Deploy command                       | `npx wrangler deploy` (bawaan)                                            |
| Non-production branch deploy command | `npx wrangler versions upload` (bawaan, aktifkan "Enable Preview builds") |
| Variable                             | `NODE_VERSION` = `22`                                                     |

Preview branch lain (termasuk `feat/astro`) mendapat URL
`https://<versi>-souvenirlilin.<subdomain-akun>.workers.dev`, dan semua
`*.workers.dev` mengirim `X-Robots-Tag: noindex` (lihat `public/_headers`).

Selama `main` masih berisi Next.js, build production gagal. Itu tidak apa-apa
karena domain belum dipasang.

## 2. Uji preview

```bash
node scripts/check-url-parity.mjs --base https://<url-preview> \
  --gsc <Pages.csv dari GSC> --urls <daftar URL sitemap lama>
```

Harus 0 gagal. Lalu cek manual: beranda di HP, satu artikel, satu produk,
keranjang → WhatsApp, pencarian `/posts?search=lilin`, satu halaman `/ar`
(RTL), dan `/sitemap.xml`. Cek juga satu artikel bn/vi dengan URL dari GSC.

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

1. Merge `feat/astro` ke `main`, lalu tunggu deploy production hijau.
2. **Catat dulu record DNS apex lama** (A/CNAME ke Vercel) untuk rollback.
3. Worker `souvenirlilin` → Settings → Domains & Routes → Add → Custom
   domain → `souvenirlilin.id`. Kalau Cloudflare menolak karena sudah ada
   record apex, hapus record itu (setelah dicatat) lalu ulangi. Jangan
   tambahkan `www` sebagai custom domain; www diurus Redirect Rule di atas.
4. Cek:
   ```bash
   curl -sI https://souvenirlilin.id/ | grep -iE "^HTTP|x-vercel"            # tanpa x-vercel
   curl -sI https://www.souvenirlilin.id/about | grep -iE "^HTTP|location"   # 301 ke apex
   curl -sI "https://souvenirlilin.id/posts?search=lilin" | grep -i x-robots
   ```
   Lalu `check-url-parity.mjs --base https://souvenirlilin.id`.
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

1. Worker → Domains & Routes → hapus custom domain `souvenirlilin.id`.
2. DNS → kembalikan record apex ke Vercel (nilai yang dicatat di langkah 4.2;
   Vercel biasanya `A 76.76.21.21` atau CNAME `cname.vercel-dns.com`).
3. Redirect Rule www boleh tetap; middleware Vercel melakukan hal yang sama.
