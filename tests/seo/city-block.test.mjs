import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { encodePath, get, startSite } from "./harness.mjs";

const { articles, notCity } = JSON.parse(
  readFileSync(
    new URL("./fixtures/city-articles.json", import.meta.url),
    "utf8"
  )
);

let site;
before(async () => (site = await startSite()), { timeout: 120_000 });
after(async () => site?.stop());

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');

async function block(path) {
  const res = await get(site.base, encodePath(path));
  assert.equal(res.status, 200, path);
  const html = await res.text();
  return (
    html.match(/<section[^>]*data-city-block[^>]*>[\s\S]*?<\/section>/)?.[0] ??
    null
  );
}

test("artikel kota memuat blok pabrik dengan nama kotanya", async () => {
  for (const [path, city] of Object.entries(articles)) {
    const b = await block(path);
    assert.ok(b, `${path}: blok kota tidak ada`);
    assert.match(b, new RegExp(`data-city-block="${city}"`), path);
    assert.ok(
      b.includes(city),
      `${path}: nama kota ${city} tidak muncul di teks`
    );
  }
});

test("blok kota menautkan 3 produk, cara pesan, dan WhatsApp yang menyebut kota", async () => {
  for (const [path, city] of Object.entries(articles)) {
    const b = await block(path);
    const products = new Set(
      [...b.matchAll(/href="(\/products\/[^"]+)"/g)].map((m) => m[1])
    );
    assert.equal(products.size, 3, `${path}: ${products.size} produk`);
    assert.match(b, /href="\/cara-order"/, `${path}: tautan cara pesan`);
    const wa = b.match(/<a[^>]*data-wa-placement="article-city"[^>]*>/)?.[0];
    assert.ok(wa, `${path}: tombol WhatsApp`);
    const href = decode(wa.match(/href="([^"]+)"/)[1]);
    assert.ok(href.startsWith("https://wa.me/"), href);
    assert.ok(
      decodeURIComponent(new URL(href).searchParams.get("text")).includes(city),
      `${path}: pesan WA tanpa ${city}`
    );
  }
});

test("artikel yang bukan artikel kota tidak memuat blok", async () => {
  for (const path of notCity) assert.equal(await block(path), null, path);
});
