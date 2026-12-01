// Dokumen statis (FAQ, syarat, privasi, retur, pengiriman) dari
// public/document/<locale>/*.md. File tetap di /public supaya URL
// /document/... tidak berubah.
import { remark } from "remark";
import html from "remark-html";
import gfm from "remark-gfm";
import { DEFAULT_LOCALE, type Locale } from "../i18n";

const files = import.meta.glob("/public/document/*/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export type DocName =
  | "faq"
  | "terms"
  | "privacy"
  | "return"
  | "shipping-policy";

export type DocMeta = {
  title?: string;
  description?: string;
  version?: string;
  lastUpdated?: string;
  [key: string]: string | undefined;
};

/** Pengganti gray-matter untuk frontmatter datar `kunci: nilai`. */
function splitFrontmatter(raw: string): { data: DocMeta; content: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, content: raw };
  const data: DocMeta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i < 1) continue;
    let value = line.slice(i + 1).trim();
    if (/^(".*"|'.*')$/.test(value)) value = value.slice(1, -1);
    data[line.slice(0, i).trim()] = value;
  }
  return { data, content: m[2] };
}

function source(locale: Locale, name: DocName): string {
  // Situs lama langsung membaca <locale>/<name>.md. Semua 16 bahasa punya
  // kelima file; fallback ke id hanya jaga-jaga supaya build tidak gagal.
  const raw =
    files[`/public/document/${locale}/${name}.md`] ??
    files[`/public/document/${DEFAULT_LOCALE}/${name}.md`];
  if (raw === undefined)
    throw new Error(`Dokumen tidak ada: ${locale}/${name}.md`);
  return raw;
}

export async function loadDocument(locale: Locale, name: DocName) {
  const { data, content } = splitFrontmatter(source(locale, name));
  const contentHtml = (
    await remark().use(html).use(gfm).process(content)
  ).toString();

  // Daftar isi dari "## " sama dengan situs lama (anchor = judul disederhanakan).
  const sections = [...content.matchAll(/^##\s+(.+)$/gm)].map((m) => {
    const title = m[1].trim();
    const anchor = title
      .toLowerCase()
      .replace(/[^\w\s]/g, "")
      .replace(/\s+/g, "-");
    return { title, anchor };
  });

  // FAQ: pecah per <h2>, jawaban = isi sampai h2 berikutnya.
  const faqs: { question: string; answer: string }[] = [];
  const parts = contentHtml.split("<h2>");
  for (let i = 1; i < parts.length; i++) {
    const section = "<h2>" + parts[i];
    const q = section.match(/<h2>(.*?)<\/h2>/);
    if (!q?.[1]) continue;
    let answer = section.substring(section.indexOf("</h2>") + 5).trim();
    const next = answer.indexOf("<h2>");
    if (next !== -1) answer = answer.substring(0, next);
    faqs.push({ question: q[1], answer });
  }

  return { meta: data, html: contentHtml, sections, faqs };
}
