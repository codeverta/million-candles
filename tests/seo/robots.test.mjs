import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { get, startSite } from "./harness.mjs";

let site;
let robots;
before(
  async () => {
    site = await startSite();
    const res = await get(site.base, "/robots.txt");
    assert.equal(res.status, 200);
    robots = await res.text();
  },
  { timeout: 120_000 }
);
after(async () => site?.stop());

/** Grup aturan untuk user-agent tertentu (atau "*"), seperti cara Google membacanya. */
function rulesFor(agent) {
  const groups = [];
  let current = null;
  for (const raw of robots.split("\n")) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const [, key, value] = m;
    const k = key.toLowerCase();
    if (k === "user-agent") {
      if (!current || current.rules.length)
        groups.push((current = { agents: [], rules: [] }));
      current.agents.push(value.toLowerCase());
    } else if ((k === "allow" || k === "disallow") && current) {
      current.rules.push({ allow: k === "allow", pattern: value });
    }
  }
  const own = groups.filter((g) => g.agents.includes(agent.toLowerCase()));
  return (
    own.length ? own : groups.filter((g) => g.agents.includes("*"))
  ).flatMap((g) => g.rules);
}

/** Pencocokan gaya Google: `*` wildcard, `$` akhir, aturan terpanjang menang, seri = allow. */
function allowed(agent, url) {
  let best = null;
  for (const r of rulesFor(agent)) {
    if (r.pattern === "") continue;
    const re = new RegExp(
      "^" +
        r.pattern
          .replace(/[.+?^{}()|[\]\\]/g, "\\$&")
          .replace(/\*/g, ".*")
          .replace(/\\\$$/, "$")
    );
    if (!re.test(url)) continue;
    if (
      !best ||
      r.pattern.length > best.pattern.length ||
      (r.pattern.length === best.pattern.length && r.allow)
    ) {
      best = r;
    }
  }
  return best ? best.allow : true;
}

test("halaman pencarian dan filter artikel tidak dirayapi", () => {
  for (const url of [
    "/posts?search=lilin",
    "/en/posts?search=candle",
    "/posts?page=2&search=lilin",
    "/posts?category=tips",
    "/ms/posts?page=1&category=tips",
  ]) {
    assert.equal(allowed("Googlebot", url), false, url);
  }
});

test("sisa URL Next.js lama tidak dirayapi", () => {
  for (const url of [
    "/_next/static/chunks/main.js",
    "/_next/image?url=x",
    "/api/products",
    "/api/v1/posts",
  ]) {
    assert.equal(allowed("Googlebot", url), false, url);
  }
});

test("artikel, produk, filter kategori produk, dan aset tetap boleh dirayapi", () => {
  for (const url of [
    "/",
    "/posts",
    "/posts?page=2",
    "/posts/38-rekomendasi-toko-lilin-terdekat-di-surabaya",
    "/en/posts/38-Soy-Wax-Price-Per-KG-A-Comprehensive-Guide-to-Market-Rates",
    "/products",
    "/products?kategori=ibadah",
    "/products/lilin-gelas",
    "/_astro/index.css",
    "/Million-Candles/BCM/1.webp",
    "/videos/home/packing-loop.mp4",
  ]) {
    assert.equal(allowed("Googlebot", url), true, url);
  }
});

test("crawler pencarian AI boleh merayapi artikel dan produk", () => {
  for (const bot of [
    "OAI-SearchBot",
    "Claude-SearchBot",
    "PerplexityBot",
    "Bingbot",
    "Applebot",
  ]) {
    for (const url of [
      "/",
      "/posts/38-rekomendasi-toko-lilin-terdekat-di-surabaya",
      "/products/lilin-gelas",
    ]) {
      assert.equal(allowed(bot, url), true, `${bot} ${url}`);
    }
  }
});

test("sitemap tetap dicantumkan", () => {
  assert.match(robots, /^Sitemap: https:\/\/souvenirlilin\.id\/sitemap\.xml$/m);
  assert.match(
    robots,
    /^Sitemap: https:\/\/souvenirlilin\.id\/image-sitemap\.xml$/m
  );
});
