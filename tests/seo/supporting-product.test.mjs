import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { get, headSignals, startSite } from "./harness.mjs";

const WICK = "/products/cotton-candle-wick-thread";
const WICK_ARTICLES = [
  "/posts/52-di-mana-beli-sumbu-lilin-ini-5-tempat-terbaik-dan-tips-memilihnya",
  "/posts/87-jenis-jenis-sumbu-lilin",
];

let site;
before(async () => (site = await startSite()), { timeout: 120_000 });
after(async () => site?.stop());

const html = async (path) => {
  const res = await get(site.base, path);
  assert.equal(res.status, 200, path);
  return res.text();
};

test("produk sumbu lilin kembali hidup dan terindeks, tidak lagi dialihkan ke /products", async () => {
  for (const path of [WICK, `/en${WICK}`]) {
    const res = await get(site.base, path);
    assert.equal(res.status, 200, `${path} harus 200, bukan ${res.status}`);
    const s = headSignals(await res.text());
    assert.match(s.robots ?? "", /^index/, path);
  }
});

test("halaman produk sumbu menampilkan foto dan tidak memakai harga palsu", async () => {
  const page = await html(WICK);
  assert.match(page, /<img[^>]+src="\/_astro\/[^"]+"/, "ada foto produk");
  assert.doesNotMatch(
    page,
    /Rp\s?1(?![\d.])/,
    "harga Rp 1 (placeholder) tidak boleh tampil"
  );
});

test("artikel tentang sumbu menautkan produk sumbu", async () => {
  for (const path of WICK_ARTICLES) {
    assert.match(await html(path), new RegExp(`href="${WICK}"`), path);
  }
});

test("produk sumbu tidak tampil di beranda, menu, maupun 'Produk Lainnya' halaman lilin", async () => {
  for (const path of [
    "/",
    "/en",
    "/products/lilin-gelas",
    "/products/crystal-small-candle",
    "/cara-order",
  ]) {
    assert.doesNotMatch(
      await html(path),
      new RegExp(`href="(/en)?${WICK}"`),
      path
    );
  }
});

test("produk sumbu tidak masuk filter segmen lilin", async () => {
  const page = await html("/products");
  // Atribut kosong ditulis Astro sebagai `data-categories` tanpa nilai.
  const cards = [
    ...page.matchAll(
      /<li[^>]*\bdata-categories(?:="([^"]*)")?[^>]*>([\s\S]*?)<\/li>/g
    ),
  ];
  const card = cards.find((m) => m[2].includes(`href="${WICK}"`));
  assert.ok(card, "kartu produk sumbu ada di katalog lengkap");
  assert.equal(
    (card[1] ?? "").trim(),
    "",
    "tanpa kategori ibadah/horeka/darurat"
  );
});
