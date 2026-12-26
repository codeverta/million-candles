#!/usr/bin/env node
// Menulis public/_redirects (format Cloudflare Pages: "dari ke status").
//
//   node scripts/generate-redirects.mjs
//
// Daftar foto lama dibaca dari riwayat git: file .jpg/.png/.heic di
// public/Million-Candles yang dulu dihapus setelah dikonversi ke .webp.
// Redirect lain ditulis tangan di RULES di bawah. Jalankan ulang setelah
// mengubah RULES; jangan edit public/_redirects langsung.
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const LOCALES = [
  "ar",
  "bn",
  "de",
  "en",
  "es",
  "fr",
  "hi",
  "ja",
  "kr",
  "ms",
  "pt",
  "ru",
  "th",
  "vi",
  "zh",
];

/** Percent-encoding baku (sama dengan bentuk Workers; `, & : +` ikut di-encode). */
const enc = (path) => path.split("/").map(encodeURIComponent).join("/");

/** Halaman yang dibuang, berlaku juga untuk versi /<lang>/. */
const REMOVED_PAGES = [
  ["/checkout", "/cara-order"],
  ["/checkout/success", "/cara-order"],
  ["/cek-order", "/cara-order"],
  ["/store", "/products"],
  ["/store/cart", "/cart"],
  ["/store/orders", "/products"],
  ["/store/profile", "/products"],
  ["/products/glass-candle", "/products"],
  ["/products/wadah-kaleng-aluminium-hitam", "/products"],
  ["/products/tali-goni-tali-rami", "/products"],
];

/** Artikel kota yang digabung (isi hampir sama) atau pindah alamat. */
const MERGED_POSTS = [
  [
    "80-jual-lilin-terdekat-di-surabaya",
    "38-rekomendasi-toko-lilin-terdekat-di-surabaya",
  ],
  ["63-rekomendasi-toko-lilin-terdekat-di-surabaya", "106-toko-lilin-di-bali"],
  [
    "35-rekomendasi-toko-lilin-aromaterapi-di-jakarta",
    "42-rekomendasi-toko-lilin-di-jakarta",
  ],
  [
    "36-toko-lilin-aromaterapi-terdekat-di-jakarta",
    "42-rekomendasi-toko-lilin-di-jakarta",
  ],
  [
    "29-jual-lilin-jogja-termurah",
    "75-tempat-jual-lilin-terdekat-di-jogja-yang-wajib-kamu-kunjungi",
  ],
  [
    "34-panduan-terlengkap-menemukan-toko-lilin-terdekat-dan-lilin-aromaterapi-jogja",
    "75-tempat-jual-lilin-terdekat-di-jogja-yang-wajib-kamu-kunjungi",
  ],
  [
    "50-tempat-jual-lilin-aromaterapi-di-jogja-dari-wewangian-menenangkan-hingga-dekorasi-unik",
    "75-tempat-jual-lilin-terdekat-di-jogja-yang-wajib-kamu-kunjungi",
  ],
];

const RULES = [
  "# Halaman yang dibuang (situs lama Next.js + Laravel)",
  ...REMOVED_PAGES.flatMap(([from, to]) => [
    `${from} ${to} 301`,
    ...LOCALES.map((l) => `/${l}${from} /${l}${to} 301`),
  ]),
  "/admin / 301",
  "/dashboard / 301",
  "/sentry-example-page / 301",
  "",
  "# Artikel yang digabung atau pindah alamat",
  ...MERGED_POSTS.map(([from, to]) => `/posts/${from} /posts/${to} 301`),
  // Halaman tag yang artikelnya tinggal kurang dari 3 setelah digabung.
  "/posts/tag/jual-lilin /posts 301",
  "/posts/tag/lilin-dekorasi /posts 301",
  "",
  "# Artikel yang nama filenya diperbaiki",
  `${enc(
    "/ms/posts/114-50 -Idea-Hiasan-Lilin-Ruang-Tamu-Cipta-Suasana-Cozy-&-Elegan"
  )} ${enc(
    "/ms/posts/114-50+-Idea-Hiasan-Lilin-Ruang-Tamu-Cipta-Suasana-Cozy-&-Elegan"
  )} 301`,
  `${enc(
    "/ms/posts/165-50 -Idea-Dekorasi-Lilin-Halloween-Kreatif-&-Menyeramkan"
  )} ${enc(
    "/ms/posts/165-50+-Idea-Dekorasi-Lilin-Halloween-Kreatif-&-Menyeramkan"
  )} 301`,
  // Versi tanpa prefix bahasa dari dua artikel ms di atas (404 di Search Console).
  ...[
    "114-50 -Idea-Hiasan-Lilin-Ruang-Tamu-Cipta-Suasana-Cozy-&-Elegan",
    "165-50 -Idea-Dekorasi-Lilin-Halloween-Kreatif-&-Menyeramkan",
  ].map(
    (slug) =>
      `${enc(`/posts/${slug}`)} ${enc(
        `/ms/posts/${slug.replace("50 -", "50+-")}`
      )} 301`
  ),
  "/posts/83-kenapa-orang-meninggal-dikasi-lilin /posts/83-kenapa-orang-meninggal-dikasih-lilin 301",
  // Nama file lama berbentuk NFD (dari macOS); bentuk NFC ikut dialihkan.
  ...["NFD", "NFC"].map(
    (form) =>
      `${enc(
        "/fr/posts/03-Où-Acheter-des-Mèches-de-Bougie?-Voici-5-Meilleurs-Endroits-et-Conseils-pour-Bien-les-Choisir".normalize(
          form
        )
      )} ${enc(
        "/fr/posts/03-Où-Acheter-des-Mèches-de-Bougie-Voici-5-Meilleurs-Endroits-et-Conseils-pour-Bien-les-Choisir"
      )} 301`
  ),
  `${enc("/hi/posts/01-कोलकाता में मोमबत्ती खरीदने के लिए ")} ${enc(
    "/hi/posts/01-कोलकाता में मोमबत्ती खरीदने के लिए"
  )} 301`,
  `${enc("/hi/posts/03-बेंगलुरु में मोमबत्ती खरीदने की सबसे अच्छी ")} ${enc(
    "/hi/posts/03-बेंगलुरु में मोमबत्ती खरीदने की सबसे अच्छी"
  )} 301`,
  "",
  "# Prefix /id lama: bahasa Indonesia tidak memakai prefix",
  "/id / 301",
];

// Aturan dengan * dihitung "dinamis" (maks. 100) dan setiap aturan statis
// yang muncul sesudahnya juga ikut dihitung dinamis, jadi semuanya di akhir.
const DYNAMIC = [
  "# Aturan dinamis (harus paling bawah)",
  ...["", ...LOCALES.map((l) => `/${l}`)].map(
    (p) => `${p}/store/orders/* ${p}/products 301`
  ),
  "/admin/* / 301",
  "/dashboard/* / 301",
  "/id/* /:splat 301",
];

// Foto lama -> .webp-nya (Google Images masih menyimpan URL lama).
const deleted = execFileSync(
  "git",
  [
    "log",
    "--all",
    "--diff-filter=D",
    "--name-only",
    "--format=",
    "--",
    "public/Million-Candles/",
  ],
  { encoding: "utf8" }
)
  .split("\n")
  .filter((f) => /\.(jpe?g|png|heic)$/i.test(f));

const photoRules = [...new Set(deleted)].sort().flatMap((file) => {
  const webp = file.replace(/\.[^.]+$/, ".webp");
  if (!existsSync(webp)) return [];
  const from = file.replace(/^public/, "");
  const to = webp.replace(/^public/, "");
  return [`${enc(from)} ${enc(to)} 301`];
});

const output = [
  "# Dibuat oleh scripts/generate-redirects.mjs. Jangan edit langsung.",
  "# www/http -> https://souvenirlilin.id diatur di Redirect Rule Cloudflare.",
  "",
  ...RULES,
  "",
  "# Foto lama (.jpg/.png/.heic) yang sudah dikonversi ke .webp",
  ...photoRules,
  "",
  ...DYNAMIC,
  "",
].join("\n");

writeFileSync("public/_redirects", output);
const count = output.split("\n").filter((l) => l && !l.startsWith("#")).length;
console.log(`public/_redirects: ${count} aturan (${photoRules.length} foto).`);
