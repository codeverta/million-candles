#!/usr/bin/env node
// Sekali jalan: ubah snapshot API lama (data/products/<locale>.json) menjadi
// satu file YAML per produk di src/content/products/<slug>.yaml.
//
//   node scripts/convert-products.mjs
//
// Foto dibaca dari src/assets/products/<slug>/*.webp (urut nama file).
// Setelah migrasi, YAML inilah sumber data produk: edit langsung, jangan
// jalankan skrip ini lagi kecuali mau menimpa semua perubahan manual.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { stringify } from "yaml";

const LOCALES = [
  "id",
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
const OUT = "src/content/products";
const ASSETS = "src/assets/products";

const byLocale = Object.fromEntries(
  LOCALES.map((l) => [
    l,
    JSON.parse(readFileSync(`data/products/${l}.json`, "utf8")).data,
  ])
);

const clean = (s) => (s ?? "").replace(/\r\n/g, "\n").trim();

mkdirSync(OUT, { recursive: true });
let written = 0;
const missingPhotos = [];

for (const [index, product] of byLocale.id.entries()) {
  const a = product.attributes;
  const slug = a.slug;

  const i18n = {
    id: { name: clean(a.name), description: clean(a.description) },
  };
  for (const locale of LOCALES.slice(1)) {
    const other = byLocale[locale].find(
      (p) => p.attributes.slug === slug
    )?.attributes;
    if (!other) continue;
    const name = clean(other.name);
    const description = clean(other.description);
    // Simpan hanya teks yang benar-benar diterjemahkan; sisanya fallback ke id.
    const entry = {};
    if (name && name !== i18n.id.name) entry.name = name;
    if (description && description !== i18n.id.description)
      entry.description = description;
    if (Object.keys(entry).length) i18n[locale] = entry;
  }

  const dir = join(ASSETS, slug);
  const images = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => /\.(webp|jpe?g|png)$/i.test(f))
        .sort()
        .map((f) => `../../assets/products/${slug}/${f}`)
    : [];
  if (images.length === 0) missingPhotos.push(slug);

  const doc = {
    order: index + 1,
    code: a.code,
    price: Number(a.price),
    stock: Number(a.stock),
    images,
    i18n,
  };

  const header =
    `# ${i18n.id.name}\n` +
    `# URL: /products/${slug} (nama file = slug, jangan diganti tanpa redirect)\n` +
    `# order: urutan di daftar produk (kecil = duluan). price dalam IDR.\n` +
    `# images: path relatif ke file ini, urutan = urutan tampil.\n` +
    `# i18n.id wajib; bahasa lain opsional (yang kosong memakai teks id).\n`;
  writeFileSync(
    join(OUT, `${slug}.yaml`),
    header + stringify(doc, { lineWidth: 0 })
  );
  written++;
}

console.log(`${written} produk ditulis ke ${OUT}/`);
if (missingPhotos.length) {
  console.log(
    `${missingPhotos.length} produk tanpa foto: ${missingPhotos.join(", ")}`
  );
}
