import fs from "fs";
import path from "path";

// Snapshot dari API lama (scripts/export-api-data.mjs), satu file per locale,
// dengan bentuk respons JSON:API yang sama seperti dulu: { data, included }.
// Hanya dibaca saat build (getStaticPaths/getStaticProps).
type JsonApiResource = {
  id: string;
  type: string;
  attributes: Record<string, any>;
  relationships?: Record<string, { data: { id: string; type: string }[] }>;
};
type JsonApiDocument = {
  data: JsonApiResource[];
  included?: JsonApiResource[];
};

const cache = new Map<string, JsonApiDocument>();

function load(locale: string): JsonApiDocument {
  if (!cache.has(locale)) {
    const file = path.join(process.cwd(), "data", "products", `${locale}.json`);
    cache.set(locale, JSON.parse(fs.readFileSync(file, "utf8")));
  }
  return cache.get(locale)!;
}

export function getProductSlugs(locale: string): string[] {
  return load(locale)
    .data.map((p) => p.attributes.slug)
    .filter(Boolean);
}

/** Dokumen JSON:API untuk satu produk, hanya dengan `included` miliknya. */
export function getProductDocument(
  locale: string,
  slug: string
): JsonApiDocument | null {
  const doc = load(locale);
  const product = doc.data.find((p) => p.attributes.slug === slug);
  if (!product) return null;

  const refs = new Set(
    Object.values(product.relationships || {}).flatMap((rel) =>
      (rel.data || []).map((r) => `${r.type}:${r.id}`)
    )
  );
  const included = (doc.included || []).filter((it) =>
    refs.has(`${it.type}:${it.id}`)
  );
  return { data: [product], included };
}
