# Daftar tugas Search Console setelah 12 fase SEO (#129)

Semua perubahan kode sudah live per 13 Des 2026. Yang tersisa hanya bisa
dikerjakan di Google Search Console dan dashboard Cloudflare. Dokumen ini
sengaja tidak memuat angka trafik (repo publik).

## A. Lakukan sekarang (±30 menit)

- [ ] **Sitemap**: Search Console → Sitemaps → kirim ulang
      `https://souvenirlilin.id/sitemap.xml` dan `image-sitemap.xml`.
      Isinya 1.267 URL (sebelumnya ±1.900; halaman produk duplikat sudah keluar).
- [ ] **Validate fix per masalah**: Pages → klik tiap alasan → **Validate fix**.
      Urutan: _Not found (404)_ (fase 1–2), _Excluded by 'noindex' tag_ (fase 3),
      _Duplicate, Google chose different canonical_ (fase 4).
      Validasi butuh sampai beberapa minggu; Google memeriksa ulang sebagian
      sampel URL.
- [ ] **Inspeksi URL** untuk 5 URL penting, lalu "Request indexing":
      beranda `/`, `/cara-order`, `/about`, `/products`, dan
      `/products/cotton-candle-wick-thread`.
- [ ] **Properti**: pastikan properti yang dipantau adalah
      `souvenirlilin.id` (apex). Kalau masih ada properti `www`, tambahkan
      properti Domain (`sc-domain:souvenirlilin.id`) supaya data lama dan baru
      terlihat bersama.
- [ ] **Rich Results Test** (search.google.com/test/rich-results) untuk
      beranda, satu artikel kota (mis. `/posts/38-…`), dan satu produk berharga.
      Harapan: Organization/LocalBusiness, Article, dan Product terbaca tanpa
      error.

## B. Keputusan untuk pemilik usaha

- [ ] **ClaudeBot (403)**: Cloudflare memblokir crawler pelatihan Anthropic,
      sementara crawler pelatihan lain diizinkan. Pilih konsisten: buka semua
      atau blokir semua crawler pelatihan. Tidak memengaruhi Google dan kutipan
      di Claude. Rincian: `ai-crawlers-2026-12-13.md`.
- [ ] **Matikan build preview Cloudflare** untuk branch non-production
      (Settings → Builds → Branch control), supaya PR tidak lagi memunculkan
      check merah palsu.
- [ ] **Harga sumbu lilin** (produk `cotton-candle-wick-thread`): kirim harga
      yang benar. Sekarang tampil "Tanya harga".
- [ ] **Artikel 66** menyebut 10 toko di 5 kota (mis. "The Candle House",
      "Aromateca"). Pastikan toko-toko itu nyata; kalau tidak, artikel
      berisiko menurunkan kepercayaan pembaca dan penilaian kualitas.
- [ ] **Jam buka dan akun media sosial resmi**: kirim kalau ingin dicantumkan
      di data terstruktur (belum ada karena belum dikonfirmasi).
- [ ] **Artikel bahasa asing "crawled – not indexed"** (±200 artikel, terbanyak
      ms, en, ja, pt): putuskan setelah pemeriksaan minggu ke-4 apakah
      dirapikan, digabung, atau diberi noindex. Di luar lingkup 12 fase.

## C. Jadwal pemeriksaan ulang

Tanggal acuan: **13 Des 2026** (semua fase live). Bandingkan selalu periode
yang sama panjangnya, dan hindari periode Natal–Tahun Baru sebagai pembanding
tunggal (musim lilin ibadah menaikkan tayangan secara alami).

| Kapan                  | Cek                                                       | Di mana                             | Harapan                                                                     |
| ---------------------- | --------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------- |
| 20 Des 2026 (minggu 1) | Status sitemap & jumlah URL terkirim                      | Sitemaps                            | 1.267 URL, tanpa error                                                      |
| 27 Des 2026 (minggu 2) | Not found (404), noindex, duplikat                        | Pages                               | Angka turun bertahap; "Blocked by robots.txt" untuk URL pencarian itu wajar |
| 10 Jan 2027 (minggu 4) | CTR 10 artikel yang judulnya diganti (fase 6–7)           | Performance → Pages, filter per URL | CTR naik dibanding 28 hari sebelum 13 Des                                   |
| 10 Jan 2027 (minggu 4) | Klik `whatsapp_click` dengan `cta_placement=article-city` | GA4 → Events                        | Ada klik dari artikel kota                                                  |
| 10 Jan 2027 (minggu 4) | Kueri "sumbu lilin"                                       | Performance → Queries               | Klik naik; produk sumbu mulai muncul                                        |
| 7 Feb 2027 (minggu 8)  | Indexed vs not indexed                                    | Pages                               | Indexed naik (sebelumnya ±600), "Crawled – not indexed" turun               |
| 7 Feb 2027 (minggu 8)  | Klik organik total                                        | Performance                         | Pemulihan menuju level sebelum migrasi; belum tentu penuh                   |

### Cara membandingkan CTR artikel (fase 6–7)

1. Performance → Search results → **Pages**: filter URL tepat (satu per satu),
   atau pakai regex untuk sepuluh URL sekaligus.
2. Pilih rentang: 28 hari sesudah 13 Des 2026 vs 28 hari sebelumnya.
3. Catat klik, tayangan, CTR, dan posisi. Judul yang lebih baik menaikkan CTR;
   kalau posisi turun, itu sinyal judul terlalu menyimpang dari isi.

Sepuluh artikel (semuanya berbahasa Indonesia): 14, 17, 27, 40, 53, 58, 66,
79, 80, 87. Judul lama → baru ada di komentar issue #129.

## D. Kalau hasilnya tidak seperti harapan

- **404 tidak turun setelah 4 minggu**: ambil contoh URL dari laporan, uji
  dengan `curl -I`; redirect fase 1–2 diatur di `worker.js`.
- **CTR tidak naik tapi posisi tetap**: tulis ulang judul batch itu dengan
  sudut berbeda (jangan ubah URL).
- **Produk duplikat masih muncul**: periksa apakah produk itu punya teks di
  bahasa tersebut (`indexableLocales()` di `src/lib/products.ts`).
- **Build Cloudflare gagal**: biasanya baris `_redirects` > 1024 karakter.
  `pnpm build` sekarang menggagalkan build lokal untuk kasus itu.

## E. Tes regresi

Sebelum push perubahan yang menyentuh redirect, robots, sitemap, schema, atau
judul artikel: `pnpm build && pnpm test:seo` (55 tes, ±2 menit).
