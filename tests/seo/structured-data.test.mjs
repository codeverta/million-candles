import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { get, startSite } from "./harness.mjs";

const ORG_ID = "https://souvenirlilin.id/#organization";

let site;
before(async () => (site = await startSite()), { timeout: 120_000 });
after(async () => site?.stop());

async function jsonLd(path) {
  const res = await get(site.base, path);
  assert.equal(res.status, 200, path);
  const html = await res.text();
  return [
    ...html.matchAll(
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g
    ),
  ].flatMap((m) => [].concat(JSON.parse(m[1])));
}
const types = (x) => [].concat(x["@type"]);
const byType = (items, t) => items.filter((x) => types(x).includes(t));

test("beranda: entitas Organization + LocalBusiness lengkap dengan fakta yang dikonfirmasi", async () => {
  const items = await jsonLd("/");
  const org = items.find((x) => x["@id"] === ORG_ID);
  assert.ok(org, "entitas organisasi dengan @id tetap");
  assert.ok(
    types(org).includes("Organization") && types(org).includes("LocalBusiness"),
    types(org).join()
  );
  assert.match(org.address.streetAddress, /Kaliurang KM 9\.5/);
  assert.equal(org.address.postalCode, "55581");
  assert.equal(org.address.addressLocality, "Sleman");
  assert.equal(org.address.addressCountry, "ID");
  assert.equal(org.telephone, "+6281578956156");
  assert.equal(org.foundingDate, "2007");
  assert.equal(org.areaServed?.name, "Indonesia");
  assert.equal(org.geo?.latitude, -7.7248921);
  assert.equal(org.geo?.longitude, 110.3979528);
  assert.ok(
    org.sameAs?.some((u) => u.includes("shopee.co.id")),
    "sameAs Shopee"
  );
  assert.equal(org.openingHoursSpecification.dayOfWeek.length, 7);
  assert.equal(org.openingHoursSpecification.opens, "09:00");
  assert.equal(org.openingHoursSpecification.closes, "17:00");
});

test("beranda tidak memuat FAQPage untuk pertanyaan yang tidak tampil di halaman", async () => {
  assert.equal(byType(await jsonLd("/"), "FAQPage").length, 0);
});

test("organisasi yang sama dipakai di semua halaman (satu @id)", async () => {
  for (const path of [
    "/products",
    "/posts/17-lilin-dan-manfaatnya",
    "/about",
  ]) {
    const orgs = (await jsonLd(path)).filter((x) =>
      types(x).includes("Organization")
    );
    assert.ok(orgs.length >= 1, path);
    for (const o of orgs) assert.equal(o["@id"], ORG_ID, path);
  }
});

test("artikel: schema Article dengan tanggal ISO, gambar, penerbit, dan deskripsi tanpa markdown", async () => {
  for (const path of [
    "/posts/38-rekomendasi-toko-lilin-terdekat-di-surabaya",
    "/posts/17-lilin-dan-manfaatnya",
    "/en/posts/38-Soy-Wax-Price-Per-KG-A-Comprehensive-Guide-to-Market-Rates",
  ]) {
    const [a] = byType(await jsonLd(path), "Article");
    assert.ok(a, path);
    assert.match(
      a.datePublished,
      /^\d{4}-\d{2}-\d{2}$/,
      `${path} datePublished ${a.datePublished}`
    );
    assert.match(a.dateModified, /^\d{4}-\d{2}-\d{2}$/, `${path} dateModified`);
    assert.ok(a.dateModified >= a.datePublished, path);
    assert.match(a.image, /^https:\/\/souvenirlilin\.id\//, path);
    assert.equal(a.publisher?.["@id"], ORG_ID, path);
    assert.doesNotMatch(
      a.description,
      /\]\(|\*\*/,
      `${path}: deskripsi masih berisi markdown`
    );
  }
});

test("produk: Product schema hanya untuk produk berharga", async () => {
  const altar = byType(
    await jsonLd(
      "/products/lilin-altar-warna-putih-tinggi-20cm-diameter-2-3cm-42403540654"
    ),
    "Product"
  );
  assert.equal(altar.length, 1);
  assert.ok(Number(altar[0].offers.price) > 0);
  const wick = byType(
    await jsonLd("/products/cotton-candle-wick-thread"),
    "Product"
  );
  assert.equal(wick.length, 0, "produk tanpa harga tidak boleh punya Offer");
});
