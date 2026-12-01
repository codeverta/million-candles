#!/usr/bin/env node
// Snapshot data produk & galeri dari API Laravel ke data/*.json, supaya situs
// tidak bergantung ke backend saat build maupun runtime.
//
//   node scripts/export-api-data.mjs
//
// Output:
//   data/products/<locale>.json  respons JSON:API produk per locale (+documents)
//   data/gallery.json            semua dokumen (foto) galeri
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { i18n } = require("../next-i18next.config.js");

const API =
  process.env.EXPORT_API_BASE || "https://api.souvenirlilin.id/api/v1";
const HEADERS = { Accept: "application/vnd.api+json" };

async function get(path, params) {
  const url = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} ${url}`);
  return res.json();
}

await mkdir("data/products", { recursive: true });

let baseline;
for (const locale of i18n.locales) {
  const json = await get("products", {
    "page[size]": "500",
    locale,
    currency: "IDR",
    include: "documents",
  });
  const count = json.data?.length ?? 0;
  if (baseline === undefined) baseline = count;
  if (count === 0 || count !== baseline) {
    throw new Error(`locale ${locale}: ${count} produk (harusnya ${baseline})`);
  }
  delete json.links;
  await writeFile(
    `data/products/${locale}.json`,
    JSON.stringify(json, null, 2) + "\n"
  );
  console.log(`products ${locale}: ${count}`);
}

const gallery = await get("documents", { "page[size]": "500" });
delete gallery.links;
await writeFile("data/gallery.json", JSON.stringify(gallery, null, 2) + "\n");
console.log(`gallery: ${gallery.data?.length ?? 0}`);
