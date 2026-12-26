import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { encodePath, get, locationPath, startSite } from "./harness.mjs";

const { paths: doubled } = JSON.parse(
  readFileSync(
    new URL("./fixtures/doubled-paths.json", import.meta.url),
    "utf8"
  )
);

let site;
before(async () => (site = await startSite()), { timeout: 120_000 });
after(async () => site?.stop());

const half = (p) => p.slice(0, p.length / 2);

test("fixture berisi path dobel dari semua bahasa", () => {
  assert.ok(doubled.length >= 100, `hanya ${doubled.length} path`);
  assert.ok(
    doubled.some((p) => p.startsWith("/ms/")),
    "tidak ada contoh /ms/"
  );
  assert.ok(
    doubled.some((p) => p.startsWith("/posts/")),
    "tidak ada contoh id"
  );
});

test("path dobel /posts/A/posts/A dialihkan 301 ke /posts/A", async () => {
  const failures = [];
  for (const p of doubled) {
    const res = await get(site.base, encodePath(p));
    const want = half(p).normalize("NFC");
    const got = locationPath(res);
    if (res.status !== 301 || got !== want) {
      failures.push(
        `${p}\n   diharapkan 301 -> ${want}\n   didapat    ${res.status} -> ${got}`
      );
    }
  }
  assert.deepEqual(failures, [], `\n${failures.slice(0, 10).join("\n")}`);
});

test("tujuan redirect path dobel yang artikelnya ada menjawab 200", async () => {
  const samples = [
    "/posts/58-cara-membuat-soy-wax-panduan-lengkap-untuk-pemula",
    "/posts/103-rekomendasi-tempat-jual-lilin-di-lhokseumawe",
    "/posts/104-migrasi-dari-marketplace-ke-website-sendiri-souvenirlilin-id",
  ];
  for (const s of samples) {
    const res = await get(site.base, encodePath(s + s));
    assert.equal(res.status, 301, s);
    const target = await get(site.base, res.headers.get("location"));
    assert.equal(target.status, 200, `tujuan ${s}`);
  }
});

test("query string ikut terbawa saat path dobel dialihkan", async () => {
  const s = "/posts/58-cara-membuat-soy-wax-panduan-lengkap-untuk-pemula";
  const res = await get(site.base, `${encodePath(s + s)}?utm_source=x`);
  assert.equal(res.status, 301);
  assert.match(res.headers.get("location"), /\?utm_source=x$/);
});

test("path yang bukan dobel tidak dialihkan", async () => {
  for (const p of [
    "/posts/58-cara-membuat-soy-wax-panduan-lengkap-untuk-pemula",
    "/en/posts/38-Soy-Wax-Price-Per-KG-A-Comprehensive-Guide-to-Market-Rates",
  ]) {
    const res = await get(site.base, encodePath(p));
    assert.equal(res.status, 200, p);
  }
});

test("sisa path yang bukan pengulangan tetap 404, bukan dialihkan", async () => {
  for (const p of [
    "/posts/public/locales",
    "/vi/posts/public/locales",
    "/posts/58-cara-membuat-soy-wax-panduan-lengkap-untuk-pemula/lainnya",
    "/posts/artikel-yang-tidak-ada/posts/artikel-yang-tidak-ada-lain",
  ]) {
    const res = await get(site.base, encodePath(p));
    assert.equal(res.status, 404, p);
  }
});

test("path dobel untuk artikel yang tidak ada tetap dialihkan ke path tunggal (lalu 404 di sana)", async () => {
  const s = "/posts/999-artikel-tidak-ada";
  const res = await get(site.base, s + s);
  assert.equal(res.status, 301);
  assert.equal(locationPath(res), s);
});

test("_redirects memenuhi batas Cloudflare (≤1024 karakter per baris, ≤2000 aturan statis)", async () => {
  const { readFileSync } = await import("node:fs");
  const lines = readFileSync(
    new URL("../../dist/_redirects", import.meta.url),
    "utf8"
  ).split("\n");
  const long = lines
    .map((l, i) => [i + 1, l.length])
    .filter(([, n]) => n > 1024);
  assert.deepEqual(long, [], "baris terlalu panjang");
  const statics = lines.filter(
    (l) => l && !l.startsWith("#") && !l.includes("*")
  ).length;
  assert.ok(statics <= 2000, `${statics} aturan statis`);
});

test("artikel kota yang digabung dialihkan 301 ke artikel tujuan yang 200", async () => {
  const merged = {
    "/posts/80-jual-lilin-terdekat-di-surabaya":
      "/posts/38-rekomendasi-toko-lilin-terdekat-di-surabaya",
    "/posts/63-rekomendasi-toko-lilin-terdekat-di-surabaya":
      "/posts/106-toko-lilin-di-bali",
    "/posts/35-rekomendasi-toko-lilin-aromaterapi-di-jakarta":
      "/posts/42-rekomendasi-toko-lilin-di-jakarta",
    "/posts/36-toko-lilin-aromaterapi-terdekat-di-jakarta":
      "/posts/42-rekomendasi-toko-lilin-di-jakarta",
    "/posts/29-jual-lilin-jogja-termurah":
      "/posts/75-tempat-jual-lilin-terdekat-di-jogja-yang-wajib-kamu-kunjungi",
    "/posts/34-panduan-terlengkap-menemukan-toko-lilin-terdekat-dan-lilin-aromaterapi-jogja":
      "/posts/75-tempat-jual-lilin-terdekat-di-jogja-yang-wajib-kamu-kunjungi",
    "/posts/50-tempat-jual-lilin-aromaterapi-di-jogja-dari-wewangian-menenangkan-hingga-dekorasi-unik":
      "/posts/75-tempat-jual-lilin-terdekat-di-jogja-yang-wajib-kamu-kunjungi",
  };
  for (const [from, to] of Object.entries(merged)) {
    const res = await get(site.base, from);
    assert.equal(res.status, 301, from);
    assert.equal(new URL(res.headers.get("location"), site.base).pathname, to);
    assert.equal((await get(site.base, to)).status, 200, to);
  }
});
