import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { get, headSignals, startSite } from "./harness.mjs";

const { articles } = JSON.parse(
  readFileSync(new URL("./fixtures/article-meta.json", import.meta.url), "utf8")
);

let site;
before(async () => (site = await startSite()), { timeout: 120_000 });
after(async () => site?.stop());

const decode = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

for (const a of articles) {
  test(`judul & deskripsi baru: ${a.path}`, async () => {
    const res = await get(site.base, a.path);
    assert.equal(res.status, 200, "URL artikel tidak boleh berubah");
    const html = await res.text();
    const head = html.split("</head>")[0];
    assert.equal(
      decode(head.match(/<title>([^<]*)<\/title>/)[1]),
      `${a.title} | Million Candles`
    );
    assert.equal(
      decode(head.match(/<meta name="description" content="([^"]*)"/)[1]),
      a.desc
    );
    assert.equal(
      headSignals(html).canonical,
      `https://souvenirlilin.id${a.path}`
    );
  });
}

test("judul dan deskripsi tetap dalam batas yang ditampilkan Google", () => {
  for (const a of articles) {
    assert.ok(
      a.title.length <= 70,
      `${a.path}: judul ${a.title.length} karakter`
    );
    assert.ok(
      a.desc.length >= 120 && a.desc.length <= 200,
      `${a.path}: deskripsi ${a.desc.length} karakter`
    );
  }
});
