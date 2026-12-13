import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { get, startSite } from "./harness.mjs";

let site;
let body;
before(
  async () => {
    site = await startSite();
    const res = await get(site.base, "/llms.txt");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^text\/plain/);
    body = await res.text();
  },
  { timeout: 120_000 }
);
after(async () => site?.stop());

test("llms.txt menggambarkan usaha sesuai fakta yang dikonfirmasi", () => {
  assert.match(body, /^# /);
  for (const fact of [
    "stearin",
    "Sleman",
    "2007",
    "tanpa minimum order",
    "seluruh Indonesia",
  ]) {
    assert.ok(body.includes(fact), `tidak menyebut "${fact}"`);
  }
  assert.doesNotMatch(
    body,
    /aromaterapi handmade/i,
    "deskripsi lama (bukan pabrik stearin)"
  );
  assert.doesNotMatch(
    body,
    /bahan lilin\b/i,
    "situs tidak menjual bahan lilin selain sumbu"
  );
});

test("llms.txt menautkan katalog per segmen, artikel kota, dan situs ekspor", () => {
  for (const seg of ["ibadah", "horeka", "darurat"]) {
    assert.ok(
      body.includes(`https://souvenirlilin.id/products?kategori=${seg}`),
      seg
    );
  }
  assert.ok(
    body.includes("/posts/38-rekomendasi-toko-lilin-terdekat-di-surabaya"),
    "artikel kota Surabaya"
  );
  assert.ok(body.includes("https://www.indonesiacandle.com/"), "situs ekspor");
});

test("semua tautan souvenirlilin.id di llms.txt menjawab 200", async () => {
  const urls = [
    ...new Set(
      [...body.matchAll(/\((https:\/\/souvenirlilin\.id[^)\s]*)\)/g)].map(
        (m) => m[1]
      )
    ),
  ];
  assert.ok(urls.length > 20, `${urls.length} tautan`);
  const failures = [];
  for (const u of urls) {
    const { pathname, search } = new URL(u);
    const res = await get(site.base, pathname + search);
    if (res.status !== 200) failures.push(`${res.status} ${u}`);
  }
  assert.deepEqual(failures, []);
});
