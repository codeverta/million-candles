#!/usr/bin/env node
// Bandingkan tag SEO hasil build Astro (dist/) dengan situs live, per URL.
// Dicek: <title>, meta description, canonical, dan teks <h1>.
//
//   node scripts/check-seo-parity.mjs --paths /,/en,/posts/abc
//   node scripts/check-seo-parity.mjs --gsc ~/Downloads/gsc/Pages.csv --top 50
//
// --gsc: export "Pages.csv" dari Search Console (Performance > Export). File
// ini berisi metrik trafik: jangan di-commit, repo ini publik.
// Keluar dengan kode 1 kalau ada perbedaan atau file build tidak ditemukan.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const LIVE = process.env.LIVE_ORIGIN || "https://souvenirlilin.id";
const DIST = process.env.DIST_DIR || "dist";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, arg, i, all) => {
    if (arg.startsWith("--")) acc.push([arg.slice(2), all[i + 1]]);
    return acc;
  }, [])
);

// Kolom pertama CSV; URL bisa mengandung koma dan baris baru di dalam kutip.
function firstColumns(csv) {
  const out = [];
  let i = 0;
  while (i < csv.length) {
    let value = "";
    if (csv[i] === '"') {
      i++;
      while (i < csv.length && !(csv[i] === '"' && csv[i + 1] !== '"')) {
        value += csv[i] === '"' ? (i++, '"') : csv[i];
        i++;
      }
      i++;
    } else {
      while (i < csv.length && csv[i] !== "," && csv[i] !== "\n")
        value += csv[i++];
    }
    out.push(value);
    while (i < csv.length && csv[i] !== "\n") {
      if (csv[i] === '"') {
        i++;
        while (i < csv.length && !(csv[i] === '"' && csv[i + 1] !== '"'))
          i += csv[i] === '"' ? 2 : 1;
      }
      i++;
    }
    i++;
  }
  return out;
}

function pathsFromGsc(file, top) {
  const urls = firstColumns(
    readFileSync(file, "utf8").replace(/\r\n/g, "\n")
  ).slice(1);
  const seen = new Set();
  const paths = [];
  for (const url of urls) {
    if (!url?.startsWith("http")) continue;
    const u = new URL(url);
    if (u.search) continue; // URL pencarian tidak diindeks (noindex)
    const path = decodeURIComponent(u.pathname).replace(/\/+$/, "") || "/";
    if (seen.has(path)) continue; // www dan non-www digabung
    seen.add(path);
    paths.push(path);
    if (paths.length >= top) break;
  }
  return paths;
}

const paths = args.gsc
  ? pathsFromGsc(args.gsc, Number(args.top || 50))
  : (args.paths || "/").split(",");

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  "#39": "'",
  nbsp: " ",
};
const decode = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) =>
      String.fromCodePoint(parseInt(h, 16))
    )
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z0-9#]+);/gi, (m, n) => ENTITIES[n] ?? m);
const clean = (s) =>
  s == null
    ? null
    : decode(s.replace(/<[^>]+>/g, ""))
        .replace(/\s+/g, " ")
        .trim();

function extract(html) {
  const head = html.slice(0, html.indexOf("</head>") + 7);
  const attr = (re) => clean(head.match(re)?.[1] ?? null);
  return {
    title: clean(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? null),
    // Situs lama kadang punya dua meta description (bawaan _app + milik halaman);
    // yang dibandingkan adalah yang terakhir, yaitu milik halaman.
    description: clean(
      [...head.matchAll(/<meta\s+name="description"\s+content="([^"]*)"/gi)].at(
        -1
      )?.[1] ?? null
    ),
    canonical: attr(/<link\s+rel="canonical"\s+href="([^"]*)"/i),
    h1: clean(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? null),
  };
}

function distFile(path) {
  if (path === "/") return join(DIST, "index.html");
  return join(DIST, `${path.replace(/^\//, "")}.html`);
}

let failures = 0;
for (const path of paths) {
  const file = distFile(path);
  if (!existsSync(file)) {
    failures++;
    console.log(`✗ ${path}\n    build tidak punya ${file}`);
    continue;
  }
  const res = await fetch(LIVE + encodeURI(path), { redirect: "follow" });
  if (!res.ok) {
    console.log(
      `? ${path}\n    live mengembalikan HTTP ${res.status}, dilewati`
    );
    continue;
  }
  const live = extract(await res.text());
  const built = extract(readFileSync(file, "utf8"));
  const diffs = Object.keys(live).filter((k) => live[k] !== built[k]);
  if (diffs.length === 0) {
    console.log(`✓ ${path}`);
    continue;
  }
  failures++;
  console.log(`✗ ${path}`);
  for (const k of diffs) {
    console.log(`    ${k}\n      live : ${live[k]}\n      build: ${built[k]}`);
  }
}

console.log(`\n${paths.length - failures}/${paths.length} cocok`);
process.exit(failures ? 1 : 0);
