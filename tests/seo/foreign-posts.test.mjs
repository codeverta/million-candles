import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { get, headSignals, startSite } from "./harness.mjs";

// Artikel bahasa asing: hanya yang ada di daftar yang diindeks. Artikel
// Indonesia tidak boleh ikut kena noindex.
const list = JSON.parse(
  await readFile(
    new URL("../../src/lib/blog/foreign-posts-index.json", import.meta.url),
    "utf8"
  )
);

let site;
let sitemapPaths;
before(
  async () => {
    site = await startSite();
    const xml = await (await get(site.base, "/sitemap.xml")).text();
    sitemapPaths = new Set(
      [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) =>
        decodeURI(new URL(loc.replaceAll("&amp;", "&")).pathname).normalize(
          "NFC"
        )
      )
    );
  },
  { timeout: 120_000 }
);
after(async () => site?.stop());

const signals = async (path) => {
  const res = await get(site.base, encodeURI(path));
  assert.equal(res.status, 200, path);
  return headSignals(await res.text());
};

test("artikel asing di sitemap persis sama dengan daftar yang dipertahankan", () => {
  const foreign = [...sitemapPaths]
    .filter((p) => /^\/[a-z]{2}\/posts\/[^/]+$/.test(p))
    .map((p) => decodeURIComponent(p.slice(1)).replace("/posts/", "/"))
    .sort();
  const kept = list.keep.map((k) => k.normalize("NFC")).sort();
  assert.deepEqual(foreign, kept);
});

test("artikel asing di luar daftar tetap bisa dibuka tetapi noindex tanpa hreflang", async () => {
  const slug = "38-Soy-Wax-Price-Per-KG-A-Comprehensive-Guide-to-Market-Rates";
  assert.equal(
    list.keep.includes(`en/${slug}`),
    false,
    "contoh harus di luar daftar"
  );
  const s = await signals(`/en/posts/${slug}`);
  assert.match(s.robots ?? "", /^noindex/);
  assert.deepEqual(Object.keys(s.hreflang), []);
});

test("artikel Indonesia tetap diindeks", async () => {
  for (const p of [
    "/posts/87-jenis-jenis-sumbu-lilin",
    "/posts/38-rekomendasi-toko-lilin-terdekat-di-surabaya",
  ]) {
    assert.match((await signals(p)).robots ?? "", /^index/, p);
    assert.ok(sitemapPaths.has(p), p);
  }
});
