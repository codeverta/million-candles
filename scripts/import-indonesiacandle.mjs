#!/usr/bin/env node
// Sekali jalan: impor katalog repo indonesiacandle.com (foto, video, nama dan
// deskripsi id + en) menjadi file YAML produk di src/content/products.
//
//   node --experimental-strip-types scripts/import-indonesiacandle.mjs [path-repo]
//
// Produk yang sudah ada dengan nama sama hanya diperbarui media dan teksnya
// (slug, harga, kode tetap). Produk lain dibuat baru dengan slug katalog.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parse, stringify } from "yaml";

const SRC = process.argv[2] ?? "/Users/rabihutomo/code/indonesiacandle.com";
const { catalogProducts } = await import(
  pathToFileURL(join(SRC, "src/data/catalog.ts")).href
);
const { catalogTranslations } = await import(
  pathToFileURL(join(SRC, "src/data/catalog-translations.ts")).href
);

const OUT = "src/content/products";
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const existing = new Map(
  readdirSync(OUT).map((f) => {
    const d = parse(readFileSync(join(OUT, f), "utf8"));
    return [norm(d.i18n.id.name), { slug: f.replace(".yaml", ""), d }];
  })
);

const clean = (s) =>
  (s ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
const withVariations = (text, variations, label) =>
  clean(text) +
  (variations.length
    ? "\n\n" +
      variations
        .map((v) => `**${label(v.name)}:** ${v.options.join(", ")}`)
        .join("\n\n")
    : "");

let order = 30;
for (const p of catalogProducts) {
  const t = catalogTranslations[p.slug];
  const idName = clean(t.id.name || p.name);
  const hit = existing.get(norm(idName));
  const slug = hit?.slug ?? p.slug;
  const dir = `src/assets/products/${slug}`;
  mkdirSync(dir, { recursive: true });

  const images = p.images.map((src, i) => {
    const file = `${String(i + 1).padStart(2, "0")}.webp`;
    copyFileSync(join(SRC, "public", src), join(dir, file));
    return `../../assets/products/${slug}/${file}`;
  });

  let video;
  if (p.video) {
    mkdirSync("public/videos/products", { recursive: true });
    copyFileSync(
      join(SRC, "public", p.video.src),
      `public/videos/products/${slug}.mp4`
    );
    copyFileSync(join(SRC, "public", p.video.poster), join(dir, "poster.webp"));
    video = {
      src: `/videos/products/${slug}.mp4`,
      poster: `../../assets/products/${slug}/poster.webp`,
      duration: p.video.duration,
    };
  }

  const i18n = {
    id: {
      name: idName,
      description: withVariations(
        t.id.description,
        t.id.variations ?? [],
        (n) => `Pilihan ${n}`
      ),
    },
    en: {
      name: clean(t.en.name),
      description: withVariations(
        t.en.description,
        t.en.variations ?? [],
        (n) => `Options: ${n}`
      ),
    },
  };

  const base = hit?.d ?? {
    order: order++,
    code: p.slug.match(/(\d{8,})$/)[1],
    price: p.price,
    stock: 999,
  };
  const doc = {
    order: base.order,
    code: base.code,
    price: base.price,
    stock: base.stock,
    images,
    ...(video ? { video } : {}),
    i18n: { ...(hit?.d.i18n ?? {}), ...i18n },
  };
  const header =
    `# ${i18n.id.name}\n` +
    `# URL: /products/${slug} (nama file = slug, jangan diganti tanpa redirect)\n` +
    `# order: urutan di daftar produk (kecil = duluan). price dalam IDR.\n` +
    `# images: path relatif ke file ini, urutan = urutan tampil.\n` +
    `# video: opsional; src di public/, poster di src/assets.\n` +
    `# i18n.id wajib; bahasa lain opsional (kosong: en, lalu id).\n`;
  writeFileSync(
    join(OUT, `${slug}.yaml`),
    header + stringify(doc, { lineWidth: 0 })
  );
  console.log(hit ? "update" : "baru  ", slug);
}
