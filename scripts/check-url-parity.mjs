#!/usr/bin/env node
// Cek bahwa setiap URL lama masih hidup di situs baru: 200, atau 301/308 ke
// halaman yang 200. Dijalankan terhadap server yang meniru produksi, mis.
// `wrangler pages dev dist` (membaca _redirects persis seperti Cloudflare).
//
//   node scripts/check-url-parity.mjs --base http://localhost:8788 \
//     --gsc Pages.csv --urls old-sitemap.txt [--urls lain.txt]
//
// --gsc  : ekspor "Pages.csv" dari Search Console (kolom pertama = URL)
// --urls : file teks, satu URL absolut per baris
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const opt = (name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []));
const base = (opt("--base")[0] ?? "http://localhost:8788").replace(/\/$/, "");

/** Kolom pertama CSV; paham kutip ganda, koma, dan baris baru di dalam kutip. */
function csvFirstColumn(text) {
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows
    .slice(1)
    .map((r) => r[0])
    .filter((u) => u && u.startsWith("http"));
}

const sources = new Map(); // path -> sumber
for (const file of opt("--gsc")) {
  for (const url of csvFirstColumn(readFileSync(file, "utf8"))) add(url, "gsc");
}
for (const file of opt("--urls")) {
  for (const url of readFileSync(file, "utf8").split(/\r?\n/))
    if (url.trim()) add(url.trim(), "sitemap");
}

function add(url, source) {
  const u = new URL(url);
  // Host lama (www/http) diurus Redirect Rule Cloudflare; yang dicek path-nya.
  const key = u.pathname + u.search;
  sources.set(
    key,
    sources.has(key) && sources.get(key) !== source ? "gsc+sitemap" : source
  );
}

async function resolve(path) {
  const chain = [];
  let url = base + path;
  for (let hop = 0; hop < 6; hop++) {
    const res = await fetch(url, { redirect: "manual" });
    chain.push(res.status);
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      url = new URL(location, url).href;
      continue;
    }
    const finalPath = url.slice(base.length) || "/";
    return { status: res.status, chain, finalPath };
  }
  return { status: 0, chain, finalPath: url };
}

const failures = [];
const redirects = [];
let ok = 0;
const paths = [...sources.keys()];
const CONCURRENCY = 8;
for (let i = 0; i < paths.length; i += CONCURRENCY) {
  await Promise.all(
    paths.slice(i, i + CONCURRENCY).map(async (path) => {
      const r = await resolve(path);
      const permanent = r.chain
        .slice(0, -1)
        .every((s) => s === 301 || s === 308);
      if (r.status === 200 && permanent) {
        ok++;
        if (r.chain.length > 1) redirects.push(`${path}  ->  ${r.finalPath}`);
      } else {
        failures.push(
          `${r.chain.join(">")}  ${path}  [${sources.get(path)}]${
            r.chain.length > 1 ? `  ->  ${r.finalPath}` : ""
          }`
        );
      }
    })
  );
}

console.log(
  `${paths.length} URL dicek: ${ok} OK (${redirects.length} lewat redirect), ${failures.length} gagal.`
);
if (args.includes("--show-redirects"))
  for (const r of redirects.sort()) console.log(`  301 ${r}`);
for (const f of failures.sort()) console.log(`  GAGAL ${f}`);
process.exit(failures.length ? 1 : 0);
