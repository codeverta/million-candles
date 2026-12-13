import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { encodePath, get, locationPath, startSite } from "./harness.mjs";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/prefixless-posts.json", import.meta.url),
    "utf8"
  )
);

let site;
before(async () => (site = await startSite()), { timeout: 120_000 });
after(async () => site?.stop());

async function expectRedirect(path, to) {
  const res = await get(site.base, encodePath(path.normalize("NFC")));
  const got = locationPath(res);
  if (res.status !== 301 || got !== to.normalize("NFC")) {
    return `${path}\n   diharapkan 301 -> ${to}\n   didapat    ${res.status} -> ${got}`;
  }
  const target = await get(site.base, res.headers.get("location"));
  if (target.status !== 200)
    return `${path}\n   tujuan ${to} menjawab ${target.status}`;
  return null;
}

test("artikel bahasa asing tanpa prefix dialihkan 301 ke /<bahasa>/posts/<slug> yang 200", async () => {
  assert.ok(
    fixture.redirect.length >= 40,
    `hanya ${fixture.redirect.length} contoh`
  );
  const failures = [];
  for (const { path, to } of fixture.redirect) {
    const f = await expectRedirect(path, to);
    if (f) failures.push(f);
  }
  assert.deepEqual(failures, [], `\n${failures.slice(0, 10).join("\n")}`);
});

test("artikel yang nama filenya diganti juga dialihkan tanpa prefix", async () => {
  for (const { path, to } of fixture.renamed) {
    const res = await get(site.base, encodePath(path));
    assert.equal(res.status, 301, path);
    // Boleh lewat satu redirect perantara (versi berprefix yang lama).
    let loc = res.headers.get("location");
    let hop = await get(site.base, loc);
    if (hop.status === 301) {
      loc = hop.headers.get("location");
      hop = await get(site.base, loc);
    }
    assert.equal(hop.status, 200, `tujuan akhir ${loc}`);
    assert.equal(
      decodeURIComponent(new URL(loc, "http://x").pathname).normalize("NFC"),
      to.normalize("NFC")
    );
  }
});

test("artikel berbahasa Indonesia tetap 200 tanpa redirect", async () => {
  const res = await get(
    site.base,
    "/posts/38-rekomendasi-toko-lilin-terdekat-di-surabaya"
  );
  assert.equal(res.status, 200);
});

test("path tanpa artikel yang cocok tetap 404, tidak dialihkan ke beranda", async () => {
  for (const p of [...fixture.stay404, "/posts/slug-yang-tidak-pernah-ada"]) {
    const res = await get(site.base, encodePath(p));
    assert.equal(res.status, 404, p);
  }
});
