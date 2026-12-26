import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { get, headSignals, startSite } from "./harness.mjs";

const ORIGIN = "https://souvenirlilin.id";
let site;
let entries;
before(
  async () => {
    site = await startSite();
    const xml = await (await get(site.base, "/sitemap.xml")).text();
    const unescape = (s) =>
      s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, block]) => ({
      loc: unescape(block.match(/<loc>([^<]+)<\/loc>/)[1]),
      lastmod: block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1],
      alternates: [...block.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(
        (m) => ({
          hreflang: m[1],
          href: unescape(m[2]),
        })
      ),
    }));
  },
  { timeout: 120_000 }
);
after(async () => site?.stop());

const local = (u) => {
  const { pathname, search } = new URL(u);
  return pathname + search;
};
const same = (a, b) =>
  decodeURI(a).normalize("NFC") === decodeURI(b).normalize("NFC");

test("sitemap berisi URL unik di domain apex", () => {
  // Turun dari 1.200-an setelah artikel asing tanpa pembaca diberi noindex.
  assert.ok(entries.length > 650, `${entries.length} URL`);
  const locs = entries.map((e) => decodeURI(e.loc).normalize("NFC"));
  assert.equal(new Set(locs).size, locs.length, "ada URL ganda");
  for (const e of entries) assert.ok(e.loc.startsWith(`${ORIGIN}/`), e.loc);
});

test("setiap URL di sitemap menjawab 200 langsung, indexable, dan canonical ke dirinya sendiri", async () => {
  const failures = [];
  for (const e of entries) {
    const res = await get(site.base, local(e.loc));
    if (res.status !== 200) {
      failures.push(`${res.status} ${e.loc}`);
      continue;
    }
    const s = headSignals(await res.text());
    if (!s.robots?.startsWith("index"))
      failures.push(`robots=${s.robots} ${e.loc}`);
    if (!s.canonical || !same(s.canonical, e.loc))
      failures.push(`canonical=${s.canonical} ${e.loc}`);
  }
  assert.deepEqual(failures.slice(0, 15), [], `${failures.length} masalah`);
});

test("hreflang di sitemap timbal balik dan hanya menunjuk URL yang ada di sitemap", () => {
  const inSitemap = new Set(
    entries.map((e) => decodeURI(e.loc).normalize("NFC"))
  );
  const byLoc = new Map(
    entries.map((e) => [decodeURI(e.loc).normalize("NFC"), e])
  );
  const failures = [];
  for (const e of entries) {
    const self = decodeURI(e.loc).normalize("NFC");
    for (const a of e.alternates) {
      const target = decodeURI(a.href).normalize("NFC");
      if (!inSitemap.has(target)) {
        failures.push(`${self} -> ${a.hreflang} ${target} (tidak di sitemap)`);
        continue;
      }
      if (a.hreflang === "x-default") continue;
      const back = byLoc
        .get(target)
        .alternates.some((b) => decodeURI(b.href).normalize("NFC") === self);
      if (!back) failures.push(`${target} tidak menautkan balik ${self}`);
    }
  }
  assert.deepEqual(failures.slice(0, 15), [], `${failures.length} masalah`);
});

test("lastmod, kalau ada, berformat tanggal ISO dan tidak di masa depan", () => {
  const today = new Date().toISOString().slice(0, 10);
  for (const e of entries.filter((x) => x.lastmod)) {
    assert.match(e.lastmod, /^\d{4}-\d{2}-\d{2}$/, e.loc);
    assert.ok(e.lastmod <= today, `${e.loc} lastmod ${e.lastmod}`);
  }
  const articles = entries.filter((e) =>
    /\/posts\/[^/]+$/.test(new URL(e.loc).pathname)
  );
  const withDate = articles.filter((e) => e.lastmod).length;
  assert.ok(
    withDate / articles.length > 0.98,
    `hanya ${withDate}/${articles.length} artikel punya lastmod`
  );
});
