#!/usr/bin/env node
// Dijalankan setelah `astro build`:
// 1. Nama file HTML dinormalkan ke Unicode NFC. Beberapa artikel (bn, ar, kr,
//    ru, vi) bernama file non-NFC dan URL terindeksnya juga; Cloudflare
//    mencocokkan path persis, jadi worker.js menormalkan permintaan ke NFC.
// 2. Membuat dist/sitemap.xml dan dist/image-sitemap.xml dari HTML hasil build.
// 3. Menambah redirect ke dist/_redirects untuk artikel berbahasa asing yang
//    diminta tanpa prefix bahasa (/posts/<slug> -> /<bahasa>/posts/<slug>).
//
// Sitemap dibaca dari tag yang benar-benar ada di tiap halaman, jadi selalu
// cocok dengan halaman: hanya halaman yang `index` dan canonical-nya menunjuk
// dirinya sendiri yang masuk, lengkap dengan hreflang yang sama dengan <head>.
import {
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";

const DIST = "dist";
const SITE = "https://souvenirlilin.id";

function* htmlFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "_astro" || entry.name === "pagefind") continue;
      yield* htmlFiles(full);
    } else if (entry.name.endsWith(".html")) {
      yield full;
    }
  }
}

/** dist/ar/posts/x.html -> /ar/posts/x ; dist/index.html -> / */
function pathOf(file) {
  const rel = relative(DIST, file)
    .split(sep)
    .join("/")
    .replace(/\.html$/, "");
  return rel === "index" ? "/" : `/${rel}`;
}

const decodeHtml = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? decodeHtml(m[1]) : undefined;
};

/** URL absolut yang aman di XML: path di-percent-encode, & di-escape. */
function xmlUrl(url) {
  const u = new URL(url);
  const encoded = `${u.origin}${encodeURI(decodeURI(u.pathname))}${u.search}`;
  return encoded
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const xmlText = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const pages = [];
const skipped = { noindex: 0, canonical: 0 };
let renamed = 0;

for (const file of htmlFiles(DIST)) {
  let path = pathOf(file);
  if (path === "/404") continue;
  const html = readFileSync(file, "utf8");
  const head = html.slice(0, html.indexOf("</head>"));
  const tags = head.match(/<(?:link|meta)\b[^>]*>/g) ?? [];

  const robots = tags
    .map((t) => attr(t, "name") === "robots" && attr(t, "content"))
    .find(Boolean);
  if (robots && /noindex/i.test(robots)) {
    skipped.noindex++;
    continue;
  }
  const canonical = tags
    .map((t) => attr(t, "rel") === "canonical" && attr(t, "href"))
    .find(Boolean);
  const canonicalPath = canonical && decodeURI(new URL(canonical).pathname);
  if (
    canonicalPath &&
    canonicalPath !== path &&
    canonicalPath.normalize("NFC") === path.normalize("NFC")
  ) {
    // URL terindeks memakai bentuk Unicode non-NFC; canonical, sitemap, dan
    // hreflang tetap memakai bentuk itu, jadi path dianggap sama.
    path = canonicalPath;
  }
  // Nama file selalu NFC; worker.js menyajikannya di URL bentuk apa pun.
  const nfcFile = join(dirname(file), basename(file).normalize("NFC"));
  if (nfcFile !== file) {
    renameSync(file, nfcFile);
    renamed++;
  }
  if (!canonical || canonicalPath !== path) {
    skipped.canonical++;
    console.warn(`  canonical lain: ${path} -> ${canonical}`);
    continue;
  }

  const alternates = tags
    .filter((t) => attr(t, "rel") === "alternate" && attr(t, "hreflang"))
    .map((t) => ({ hreflang: attr(t, "hreflang"), href: attr(t, "href") }));

  // Tanggal artikel dari JSON-LD Article (dateModified kalau ada).
  const date =
    html.match(/"dateModified":"(\d{4}-\d{2}-\d{2})/)?.[1] ??
    html.match(/"datePublished":"(\d{4}-\d{2}-\d{2})/)?.[1];

  pages.push({ path, canonical, alternates, date, html });
}

pages.sort((a, b) => a.path.localeCompare(b.path));

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...pages.map((p) =>
    [
      "<url>",
      `<loc>${xmlUrl(p.canonical)}</loc>`,
      p.date ? `<lastmod>${p.date}</lastmod>` : "",
      ...p.alternates.map(
        (a) =>
          `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${xmlUrl(
            a.href
          )}"/>`
      ),
      "</url>",
    ].join("")
  ),
  "</urlset>",
  "",
].join("\n");
writeFileSync(join(DIST, "sitemap.xml"), sitemap);

// Image sitemap: foto produk (dari JSON-LD Product) dan galeri, hanya di
// halaman bahasa Indonesia supaya foto yang sama tidak terdaftar 16 kali.
const imagePages = [];
for (const p of pages) {
  const isProduct = /^\/products\/[^/]+$/.test(p.path);
  if (!isProduct && p.path !== "/gallery") continue;
  let images = [];
  if (isProduct) {
    const ld = [
      ...p.html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
      ),
    ]
      .map((m) => JSON.parse(m[1]))
      .find((d) => d["@type"] === "Product");
    images = (ld?.image ?? []).filter((src) => !src.endsWith("/logolilin.png"));
  } else {
    // Ambil versi terbesar dari srcset tiap foto galeri.
    for (const tag of p.html.match(/<img\b[^>]*>/g) ?? []) {
      const srcset = attr(tag, "srcset");
      if (!srcset) continue;
      const largest = srcset
        .split(",")
        .map((s) => s.trim().split(/\s+/)[0])
        .pop();
      images.push(new URL(largest, SITE).href);
    }
  }
  if (images.length)
    imagePages.push({ loc: p.canonical, images: [...new Set(images)] });
}

const imageSitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...imagePages.map((p) =>
    [
      "<url>",
      `<loc>${xmlUrl(p.loc)}</loc>`,
      ...p.images.map(
        (src) =>
          `<image:image><image:loc>${xmlText(src)}</image:loc></image:image>`
      ),
      "</url>",
    ].join("")
  ),
  "</urlset>",
  "",
].join("\n");
writeFileSync(join(DIST, "image-sitemap.xml"), imageSitemap);

const imageCount = imagePages.reduce((n, p) => n + p.images.length, 0);
console.log(
  `${renamed} file dinormalkan ke NFC. ` +
    `sitemap.xml: ${pages.length} URL (dilewati: ${skipped.noindex} noindex, ${skipped.canonical} canonical lain). ` +
    `image-sitemap.xml: ${imageCount} foto di ${imagePages.length} halaman.`
);

// ---------------------------------------------------------------- redirect
// Situs lama sering menautkan artikel bahasa asing tanpa prefix bahasa, mis.
// /posts/18-自制香薰蜡烛… padahal artikelnya ada di /zh/posts/18-…. Google
// mencatatnya 404. Untuk setiap artikel non-id yang slug-nya tidak dipakai
// artikel id dan hanya ada di satu bahasa, alihkan /posts/<slug> ke sana.
// Slug yang ada di lebih dari satu bahasa dibiarkan (tidak bisa dipastikan).
const enc = (path) => path.split("/").map(encodeURIComponent).join("/");
const postSlugs = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isFile() && e.name.endsWith(".html"))
        .map((e) => e.name.slice(0, -5).normalize("NFC"))
    : [];

const idSlugs = new Set(postSlugs(join(DIST, "posts")));
const owners = new Map();
for (const entry of readdirSync(DIST, { withFileTypes: true })) {
  if (!entry.isDirectory() || !/^[a-z]{2}$/.test(entry.name)) continue;
  for (const slug of postSlugs(join(DIST, entry.name, "posts"))) {
    if (idSlugs.has(slug)) continue;
    owners.set(slug, [...(owners.get(slug) ?? []), entry.name]);
  }
}

const redirectsFile = join(DIST, "_redirects");
const existing = readFileSync(redirectsFile, "utf8");
const taken = new Set(
  existing
    .split("\n")
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.split(/\s+/)[0])
);
const prefixless = [...owners]
  .filter(([, locales]) => locales.length === 1)
  .map(([slug, [locale]]) => [
    enc(`/posts/${slug}`),
    enc(`/${locale}/posts/${slug}`),
  ])
  .filter(([from]) => !taken.has(from))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([from, to]) => `${from} ${to} 301`);

// Aturan statis harus di atas aturan dinamis (yang memakai *).
const marker = "# Aturan dinamis (harus paling bawah)";
if (!existing.includes(marker))
  throw new Error(`Penanda "${marker}" tidak ada di _redirects`);
const block = [
  "# Artikel bahasa asing tanpa prefix bahasa (dibuat postbuild)",
  ...prefixless,
  "",
  "",
].join("\n");
writeFileSync(redirectsFile, existing.replace(marker, block + marker));
const staticRules = (existing + block)
  .split("\n")
  .filter((l) => l && !l.startsWith("#") && !l.includes("*")).length;
if (staticRules > 2000)
  throw new Error(
    `_redirects: ${staticRules} aturan statis, batas Cloudflare 2000`
  );
console.log(
  `_redirects: ${prefixless.length} artikel tanpa prefix bahasa (${staticRules} aturan statis).`
);
