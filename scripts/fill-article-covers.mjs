#!/usr/bin/env node
// Isi `image:` artikel yang kosong dengan foto produk dari situs sendiri.
// Pilihan foto mengikuti topik (kata kunci judul/tag semua bahasa) dan nomor
// artikel, jadi terjemahan satu artikel memakai cover yang sama.
//
//   node scripts/fill-article-covers.mjs          # tulis perubahan
//   node scripts/fill-article-covers.mjs --dry    # hanya hitung
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const M = "/Million-Candles";
// Semua foto .webp di folder-folder ini (tanpa gambar hasil AI "ChatGPT").
const dirs = (...names) =>
  names.flatMap((d) =>
    readdirSync(`public${M}/${d}`)
      .filter((f) => f.endsWith(".webp") && !/ChatGPT/.test(f))
      .sort()
      .map((f) => `${M}/${d}/${f}`)
  );
const POOLS = [
  [
    /aroma|essential|wangi|fragran|scent|diffuser/i,
    [
      ...dirs(
        "Lilin Gelas Ungu",
        "Lilin-Gelas-Biru",
        "Lilin Gelas Putih",
        "Lilin Kristal Kecil Biru"
      ),
      "/images/blog/lilin-aromaterapi.webp",
    ],
  ],
  [
    /ibadah|gereja|church|altar|worship|misa|rohani|doa|prayer|vigil|arwah|rosario|kudus/i,
    [
      ...dirs("Lilin TL Putih", "TL Putih Tumpul"),
      "/images/blog/lilin-pilar-ibadah.webp",
    ],
  ],
  [
    /natal|christmas|advent|paskah|easter|imlek|lunar/i,
    dirs("Lilin TL Merah", "Lilin Kristal Merah Sedang ", "KL20 Merah"),
  ],
  [
    /gelas|jar|glass|wadah|container|kaleng/i,
    dirs("Lilin Gelas Ungu", "Lilin-Gelas-Biru", "Lilin Gelas Putih"),
  ],
  [
    /souvenir|pernikahan|wedding|hadiah|gift|hampers|favor|ulang tahun|birthday|memories/i,
    dirs("Lilin Memories Putih  ", "Memories 2 Biji", "Lilin MT", "Lilin MK"),
  ],
  [
    /kristal|crystal|marbel|marble|stearin|stearic|parafin|paraffin/i,
    dirs(
      "Lilin Kristal Putih Sedang",
      "Lilin Kristal Merah Sedang ",
      "BCM",
      "Lilin Kristal Kecil Biru",
      "Lilin KL10 Kuning",
      "Lilin KL20 Pink"
    ),
  ],
  [
    /pilar|pillar|tall|besar|large|tinggi|jumbo/i,
    dirs(
      "Lilin TL Putih",
      "Lilin TL Kuning",
      "Lilin TL Merah",
      "Lilin TL Hitam"
    ),
  ],
];
const DEFAULT = dirs(
  "Lilin TL Putih",
  "Lilin Kristal Putih Sedang",
  "Lilin MK",
  "Lilin MT",
  "BCM",
  "Lilin KL20 Pink",
  "Lilin TL Kuning",
  "Lilin Gelas Ungu",
  "Lilin Memories Putih  ",
  "Lilin KL10 Kuning",
  "Lilin TL Hitam",
  "BCS Pink"
);

const dry = process.argv.includes("--dry");
const field = (fm, k) =>
  fm
    .match(new RegExp(`^${k}:\\s*(.*)$`, "m"))?.[1]
    ?.trim()
    .replace(/^["']|["']$/g, "") ?? "";
const num = (f) => f.match(/^(\d+)/)?.[1];

const files = readdirSync("blog", { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) =>
    readdirSync(`blog/${d.name}`)
      .filter((f) => f.endsWith(".md"))
      .map((f) => `blog/${d.name}/${f}`)
  );

// Teks topik per nomor artikel dari semua bahasa.
const topic = new Map();
for (const p of files) {
  const t = readFileSync(p, "utf8");
  const fm = t.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const n = num(p.split("/").pop());
  if (n) topic.set(n, `${topic.get(n) ?? ""} ${field(fm, "title")}`);
}

let filled = 0;
const used = {};
for (const p of files) {
  const t = readFileSync(p, "utf8");
  const m = t.match(/^---\n([\s\S]*?)\n---/);
  if (!m) continue;
  const fm = m[1];
  if (field(fm, "image")) continue;
  const n = num(p.split("/").pop());
  const text = n ? topic.get(n) : field(fm, "title");
  const key = Number(n ?? [...p].reduce((a, c) => a + c.charCodeAt(0), 0));
  const pool = POOLS.find(([re]) => re.test(text))?.[1] ?? DEFAULT;
  const pick = pool[key % pool.length];
  if (!existsSync(`public${pick}`))
    throw new Error(`gambar tidak ada: public${pick}`);
  const line = `image: "${pick}"`;
  const fmNew = /^image:/m.test(fm)
    ? fm.replace(/^image:.*$/m, line)
    : /^date:/m.test(fm)
    ? fm.replace(/^(date:.*)$/m, `$1\n${line}`)
    : `${fm}\n${line}`;
  used[pick] = (used[pick] ?? 0) + 1;
  filled++;
  if (!dry) writeFileSync(p, t.replace(m[0], `---\n${fmNew}\n---`));
}
console.log(`${filled} artikel diisi cover${dry ? " (dry)" : ""}`);
console.table(used);
