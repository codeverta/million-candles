# Rencana migrasi souvenirlilin.id ke Astro

Status: **draf, menunggu konfirmasi pemilik** · Dibuat 2026-12-01

## Tujuan

Mengganti situs Next.js 16 + backend Laravel dengan **situs statis Astro** yang
sederhana, tanpa server dan tanpa admin. Data produk dan artikel hidup di
repo, jadi update cukup lewat commit. **Syarat utama: SEO tidak boleh turun.**

## Fakta dasar (Search Console, 29 Agu sampai 30 Nov 2026)

- Total 1.102 klik dan 69.700 impresi. Mobile 85%. Posisi rata-rata membaik
  dari 10,4 ke sekitar 6,8.
- **Artikel blog menyumbang 90% klik** (990). Halaman statis 73 klik, halaman
  produk 9 klik.
- **Bahasa Indonesia 94%** (1.036 klik). Sisanya ms 31, ja 12, en 9, th 7, dan
  bahasa lain 0–2 klik.
- Artikel teratas: `/posts/75-tempat-jual-lilin-terdekat-di-jogja-…` (86),
  `/posts/76-…-solo-dan-surakarta` (80), `/posts/38-…-surabaya` (75),
  `/posts/42-…-jakarta` (69), `/posts/39-…-semarang` (55), `/` (51).
- Google masih mencatat sebagian besar URL di `www.souvenirlilin.id`, padahal
  sejak 24 Okt situs me-redirect www ke tanpa-www. Perpindahan ini sedang
  diproses Google, jadi **arahnya tidak boleh dibalik**.
- Dari 757 URL di laporan, hanya 5 yang tidak akan ada di situs baru (total 1
  klik). Kelimanya diberi redirect 301 (lihat bagian Redirect).

## Keputusan yang sudah disepakati

| #   | Keputusan                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------- |
| Q1  | Tambalan sementara: halaman produk statis dari snapshot `data/*.json` (PR #123)                          |
| Q2  | Order lewat WhatsApp + keranjang di browser (localStorage) yang menyusun satu pesan WA                   |
| Q3  | Tetap 16 bahasa, struktur URL sama (`id` tanpa prefix, lainnya `/<lang>`)                                |
| Q4  | URL publik identik. Halaman yang dibuang diberi redirect 301                                             |
| Q5  | Hosting di Cloudflare Workers (Static Assets)                                                            |
| Q6  | Dibangun di repo ini, branch `feat/astro`. Sebelum kode lama dihapus dibuat tag `legacy-nextjs-laravel`  |
| Q7  | Harga IDR di semua bahasa + catatan "konfirmasi harga & stok via WhatsApp"                               |
| Q8  | Buang Sentry, Firebase, Disqus. Keep GA4. AdSense hanya di artikel blog                                  |
| Q9  | Laravel dimatikan setelah Astro stabil ±1 minggu, dengan dump DB lebih dulu                              |
| Q10 | Form kontak menyusun pesan WhatsApp, tanpa server                                                        |
| Q11 | Buang `cek-order`, `store/*`, `checkout/*`, `admin/*`. Keep `invoice` (noindex), `address`, `candles/15` |
| Q12 | Foto galeri diunduh dari API ke repo, galeri jadi statis                                                 |
| Q13 | Kategori blog diambil dari `tags` asli. Waktu baca dihitung dari jumlah kata                             |
| Q14 | Artikel hanya dibuat untuk bahasa yang filenya ada. Hreflang hanya menunjuk versi yang ada               |
| R1  | Routing satu set halaman dengan segmen opsional `[...lang]`                                              |
| R2  | Teks UI memakai ulang `public/locales/<lang>/{common,order}.json`                                        |
| R3  | Satu file YAML per produk berisi semua bahasa, divalidasi schema saat build                              |
| R4  | Semua foto diunduh ke repo dan dioptimasi dengan `astro:assets`                                          |
| R5  | Tanpa trailing slash (`build.format: 'file'`, `trailingSlash: 'never'`)                                  |
| R6  | Porting tampilan sekarang ke Tailwind 4, tanpa MUI/Emotion                                               |
| R7  | Hreflang + x-default, structured data jujur, `llms.txt`, RSS, dan sitemap dibuat dari data               |
| R8  | Halaman tag statis + pencarian Pagefind                                                                  |
| R9  | `/invoice` tetap React, dijalankan sebagai island lewat `@astrojs/react`                                 |
| R10 | Preview di Cloudflare Workers (Static Assets) + cek paritas URL sebelum cutover                          |
| F1  | Canonical `souvenirlilin.id` (tanpa www). 301 dari www/http lewat Redirect Rule Cloudflare               |
| F2  | `/posts?search=` diberi noindex lewat Transform Rule Cloudflare. Canonical `/posts`                      |
| F3  | Isi 584 artikel dibekukan: judul, deskripsi, isi, slug, tanggal tidak berubah                            |
| F4  | Artikel tetap di `blog/<lang>/*.md` dengan frontmatter yang sama                                         |
| F5  | Cutover bertahap, dengan rollback ke Vercel selama 2 minggu                                              |

## Arsitektur

```
astro.config.mjs        output static, site https://souvenirlilin.id,
                        build.format 'file', trailingSlash 'never',
                        integrasi: sitemap, react (hanya invoice), pagefind
blog/<lang>/*.md        artikel (tidak dipindah, format tidak diubah)
public/document/<lang>/ faq, terms, privacy, return, shipping (sudah ada)
public/locales/<lang>/  teks UI (sudah ada)
public/Million-Candles/ foto lama, tetap di path yang sama
public/_redirects       redirect 301 (lihat bawah)
src/
  content.config.ts     collections: posts (glob blog/**), products, docs
  content/products/     <slug>.yaml, satu file per produk
  assets/products/      foto produk dan galeri hasil unduhan (diolah astro:assets)
  i18n/                 daftar locale, t(), localizedPath(), alternates()
  layouts/Base.astro    SELURUH tag <head>: title, meta, canonical, hreflang,
                        OG, JSON-LD, GA4
  components/           Header, Footer, ProductCard, WaCart, Breadcrumb, …
  pages/[...lang]/      index, products/, products/[slug], posts/, posts/[id],
                        posts/tag/[tag], gallery, about, contact, faq, terms,
                        privacy, return-policy, shipping-policy, cara-order,
                        address, cart (noindex), invoice (noindex),
                        candles/15, privacy-and-policy/jiwaku, 404
  pages/robots.txt.ts, llms.txt.ts, rss.xml.ts
scripts/
  export-api-data.mjs   (sudah ada) snapshot dari API lama
  convert-products.mjs  snapshot JSON:API ke src/content/products/*.yaml + unduh foto
  check-url-parity.mjs  cek URL dari GSC + sitemap lama terhadap build/preview
  check-seo-parity.mjs  bandingkan title, description, canonical, H1 dengan situs live
```

### Schema produk (`src/content/products/<slug>.yaml`)

```yaml
code: MK # dipakai sebagai SKU
price: 6000 # IDR
stock: 999
images: [./million-kecil/01.webp, ./million-kecil/02.webp]
i18n:
  id: { name: "Million Kecil", description: "…markdown…" } # wajib
  fr: { name: "Bougie d’Urgence …", description: "…" } # opsional
```

Bahasa yang tidak diisi otomatis memakai `id`. Build gagal kalau `id` kosong,
harga bukan angka, atau ada file foto yang hilang.

## SEO: yang dipertahankan dan yang ditingkatkan

Dipertahankan persis:

- Semua URL publik, termasuk `/posts/<id>` per bahasa dan `/products/<slug>`
  per bahasa.
- `<title>`, meta description, canonical, dan H1 untuk setiap artikel.
  Diverifikasi otomatis untuk 50 artikel teratas.
- Canonical tanpa www, dan `id` tanpa prefix bahasa.
- `noindex` untuk cart, invoice, jiwaku, dan URL `?search=`.
- `ads.txt`, `robots.txt` dengan alamat sitemap, dan `rss.xml`.

Ditingkatkan:

- **hreflang + x-default** di semua halaman. Sekarang belum ada sama sekali.
- Structured data: Organization, LocalBusiness tanpa rating atau data palsu,
  Product + Offer (IDR, stok, MerchantReturnPolicy), BreadcrumbList,
  BlogPosting, dan FAQPage di `/faq`. Semua JSON-LD di-escape.
- Gambar responsif (`srcset`, AVIF/WebP, width/height) untuk Core Web Vitals
  dan Google Images.
- Halaman statis tanpa JS framework: LCP dan INP jauh lebih baik dari Next +
  MUI.
- Sitemap berisi semua pasangan bahasa yang ada (produk × 16 bahasa), plus
  image sitemap.
- `llms.txt` dibuat dari data.
- Halaman tag dari `tags` asli menggantikan kategori palsu.

Sengaja **tidak** dilakukan:

- Rating, ulasan, atau harga yang tidak punya sumber data.
- Mengubah isi artikel (F3).
- Memangkas bahasa. Ini dievaluasi nanti berdasarkan data GSC.

## Redirect (`public/_redirects` + Cloudflare)

| Dari                                                                     | Ke                                               | Cara                                                      |
| ------------------------------------------------------------------------ | ------------------------------------------------ | --------------------------------------------------------- |
| `www.souvenirlilin.id/*`, `http://*`                                     | `https://souvenirlilin.id/:splat`                | Redirect Rule Cloudflare                                  |
| `/checkout`, `/checkout/success` (+ `/<lang>/…`)                         | `/cara-order`                                    | `_redirects`                                              |
| `/cek-order` (+ lang)                                                    | `/cara-order`                                    | `_redirects`                                              |
| `/store`, `/store/*` (+ lang)                                            | `/products`                                      | `_redirects`                                              |
| `/admin`, `/admin/*`                                                     | `/`                                              | `_redirects`                                              |
| `/sentry-example-page`                                                   | `/`                                              | `_redirects`                                              |
| `/products/glass-candle` (+ lang)                                        | `/products`                                      | `_redirects`                                              |
| 2 URL artikel `ms` dengan judul rusak (`165-50 …`, `114-50 …`)           | artikel yang sesuai                              | `_redirects`                                              |
| `/posts/83-kenapa-orang-meninggal-dikasi-lilin` (salah ketik)            | `/posts/83-kenapa-orang-meninggal-dikasih-lilin` | `_redirects`                                              |
| `/Million-Candles/<nama>.png\|jpg\|jpeg\|heic`                           | `.webp`-nya                                      | `_redirects`, dibuat per file oleh skrip                  |
| `cdn.souvenirlilin.id/images/*`, `api.souvenirlilin.id/storage/images/*` | path foto baru                                   | Redirect Rule Cloudflare, dipasang saat Laravel dimatikan |

Artikel yang dulu muncul lewat fallback bahasa (misalnya `/fr/posts/<id>`
tanpa file `fr`) diberi 301 ke versi aslinya. Daftarnya dibuat skrip dari
URL GSC dan sitemap lama.

## Tahapan

**Fase 0 — tambalan (selesai, PR #123).** Halaman produk statis dari
snapshot. Merge sebelum Fase 1.

**Fase 1 — fondasi.** Branch `feat/astro`. Setup Astro + Tailwind 4,
`Base.astro`, i18n (`[...lang]`, `t()`, alternates), layout header/footer
hasil porting.
Selesai kalau: build lulus dan beranda tampil di 16 bahasa dengan hreflang
yang benar.

**Fase 2 — konten.** Collection `posts` dari `blog/`, halaman artikel, daftar
artikel, halaman tag, Pagefind, RSS. Halaman dokumen (faq, terms, …).
Selesai kalau: 584 artikel ter-build di URL yang sama dan `check-seo-parity`
lulus untuk 50 artikel teratas.

**Fase 3 — produk dan order.** `convert-products.mjs` (YAML + unduh foto),
daftar produk, detail produk, galeri, keranjang WA, form kontak WA,
`/invoice` (React island), `candles/15`, `address`.
Selesai kalau: 24 × 16 halaman produk ada dan pesan WA berisi item yang
benar.

**Fase 4 — SEO teknis.** Sitemap + image sitemap, `robots.txt`, `llms.txt`,
`_redirects`, JSON-LD (divalidasi Rich Results Test), GA4, AdSense di blog.
Selesai kalau: `check-url-parity` lulus untuk semua 757 URL GSC + sitemap lama
(200, atau 301 ke tujuan yang benar). Lighthouse SEO 100 dan Performance ≥ 90
di mobile untuk beranda, 1 artikel, dan 1 produk.
Status (1 Des 2026): selesai. 1.397 URL lama (757 GSC + sitemap lama +
semua sumber `_redirects`) lulus di `wrangler dev`. Lighthouse mobile:
SEO 100/100/100, Performance 93/95/100. Cara cek ulang:
`pnpm build`, `pnpm exec wrangler dev --port 8788`, lalu
`node scripts/check-url-parity.mjs --gsc <Pages.csv> --urls <daftar.txt>`.
`_redirects` dibuat ulang dengan `node scripts/generate-redirects.mjs`.

**Fase 5 — cutover.** Deploy ke Cloudflare Workers (Static Assets) (preview), uji manual.
Pasang Redirect Rule www/http dan Transform Rule `?search=` noindex. Pindahkan
domain dari Vercel ke Cloudflare Workers (Static Assets). Submit sitemap di GSC, lalu inspeksi
URL 10 artikel teratas. Pantau setiap hari selama 2 minggu.
Rollback: kalau klik turun lebih dari 20% secara konsisten dibanding minggu
yang sama sebelum cutover, domain dikembalikan ke Vercel.

**Fase 6 — bersih-bersih (±1 minggu setelah stabil).** Dump DB Laravel,
matikan `api.souvenirlilin.id` dan workflow deploy, pasang redirect foto lama.
Hapus Next.js, `backend/`, dan `erp/` dari repo (tag `legacy-nextjs-laravel`
dibuat lebih dulu). Matikan project Vercel.

## Yang harus dikerjakan pemilik

- Merge PR #123.
- **Revoke token GitHub yang tersimpan di remote server** (bocor di
  percakapan). Ini mendesak dan tidak bergantung pada migrasi.
- Fase 5: akses Cloudflare untuk membuat Worker dan rule, atau
  jalankan langkahnya sendiri dengan panduan.
- Fase 6: setujui dump DB dan mematikan Laravel.

## Risiko

| Risiko                                          | Mitigasi                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| Ranking turun karena URL atau tag head berubah  | Cek paritas otomatis 757 URL + 50 artikel teratas sebelum cutover. Rollback tersedia |
| Foto hilang saat Laravel mati                   | Semua foto diunduh di Fase 3. Redirect host lama dipasang di Fase 6                  |
| Terjemahan UI yang hilang di Astro              | `t()` gagal build kalau ada key yang hilang di `id`                                  |
| Perpindahan www → tanpa-www di Google terganggu | Arah redirect dan canonical tidak diubah                                             |
