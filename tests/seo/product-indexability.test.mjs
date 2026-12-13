import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { get, headSignals, startSite } from "./harness.mjs";

// Produk contoh:
// - TRANSLATED: produk lama dengan teks sendiri di 16 bahasa.
// - ID_EN: produk baru dengan teks id dan en saja.
// - ID_ONLY: produk dengan teks id saja.
const TRANSLATED = "crystal-small-candle";
const ID_EN = "lilin-altar-warna-putih-tinggi-20cm-diameter-2-3cm-42403540654";
const ID_ONLY = "lilin-gelas";

let site;
let sitemap;
before(
  async () => {
    site = await startSite();
    sitemap = await (await get(site.base, "/sitemap.xml")).text();
  },
  { timeout: 120_000 }
);
after(async () => site?.stop());

async function page(path) {
  const res = await get(site.base, path);
  assert.equal(res.status, 200, `${path} harus tetap bisa dibuka`);
  return headSignals(await res.text());
}
const indexable = (s) => s.robots?.startsWith("index");
const inSitemap = (path) =>
  sitemap.includes(`<loc>https://souvenirlilin.id${path}</loc>`);

test("versi id selalu terindeks", async () => {
  for (const slug of [TRANSLATED, ID_EN, ID_ONLY]) {
    assert.ok(indexable(await page(`/products/${slug}`)), slug);
    assert.ok(inSitemap(`/products/${slug}`), `${slug} di sitemap`);
  }
});

test("produk tanpa terjemahan sendiri: versi bahasa lain noindex dan tidak di sitemap", async () => {
  for (const path of [
    `/de/products/${ID_EN}`,
    `/ja/products/${ID_EN}`,
    `/ar/products/${ID_ONLY}`,
  ]) {
    const s = await page(path);
    assert.match(s.robots ?? "", /^noindex/, path);
    assert.equal(inSitemap(path), false, `${path} tidak boleh di sitemap`);
  }
});

test("produk dengan teks en sendiri: versi en terindeks", async () => {
  const s = await page(`/en/products/${ID_EN}`);
  assert.ok(indexable(s));
  assert.ok(inSitemap(`/en/products/${ID_EN}`));
});

test("produk yang hanya punya teks id: versi en noindex karena isinya sama dengan id", async () => {
  const s = await page(`/en/products/${ID_ONLY}`);
  assert.match(s.robots ?? "", /^noindex/);
  assert.equal(inSitemap(`/en/products/${ID_ONLY}`), false);
});

test("hreflang hanya menautkan versi yang terindeks", async () => {
  const s = await page(`/products/${ID_EN}`);
  assert.deepEqual(Object.keys(s.hreflang).sort(), ["en", "id", "x-default"]);
  const only = await page(`/products/${ID_ONLY}`);
  assert.deepEqual(Object.keys(only.hreflang).sort(), ["id", "x-default"]);
});

test("produk yang diterjemahkan ke semua bahasa tetap terindeks di semua bahasa", async () => {
  for (const loc of ["de", "ja", "ar", "zh", "ms"]) {
    const s = await page(`/${loc}/products/${TRANSLATED}`);
    assert.ok(indexable(s), loc);
    assert.ok(inSitemap(`/${loc}/products/${TRANSLATED}`), `${loc} di sitemap`);
  }
  const s = await page(`/products/${TRANSLATED}`);
  assert.equal(Object.keys(s.hreflang).length, 17, "16 bahasa + x-default");
});

test("menu pilihan bahasa di halaman produk tetap menautkan versi produk, bukan beranda", async () => {
  const html = await (await get(site.base, `/products/${ID_EN}`)).text();
  assert.match(html, new RegExp(`href="/de/products/${ID_EN}"`));
  assert.match(html, new RegExp(`href="/ja/products/${ID_EN}"`));
});
