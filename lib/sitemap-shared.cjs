const fs = require("node:fs");
const path = require("node:path");

const PUBLIC_SITEMAP_PATHS = [
  "/",
  "/about",
  "/address",
  "/candles/15",
  "/cara-order",
  "/contact",
  "/faq",
  "/gallery",
  "/posts",
  "/products",
  "/privacy",
  "/return-policy",
  "/shipping-policy",
  "/terms",
];

const SITEMAP_LOCALES = [
  "ar",
  "bn",
  "de",
  "en",
  "es",
  "fr",
  "hi",
  "id",
  "ja",
  "kr",
  "ms",
  "ru",
  "pt",
  "th",
  "vi",
  "zh",
];

const TRANSLATED_STATIC_PAGES = {
  "/": { namespace: "common", key: "homepage.title" },
  "/about": { namespace: "common", key: "about.title" },
  "/cara-order": { namespace: "order", key: "howToOrder.title" },
  "/contact": { namespace: "common", key: "contact.hero_title" },
  "/gallery": { namespace: "common", key: "gallery.title" },
  "/posts": { namespace: "common", key: "blog.title" },
  "/products": { namespace: "common", key: "products.title" },
};

const DOCUMENT_PAGES = {
  "/faq": "faq.md",
  "/privacy": "privacy.md",
  "/return-policy": "return.md",
  "/shipping-policy": "shipping-policy.md",
  "/terms": "terms.md",
};

const translationCache = new Map();

function localizedPathname(pathname, locale, defaultLocale) {
  if (locale === defaultLocale) return pathname;
  return pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
}

function hasLocalizedStaticPage(pathname, locale, defaultLocale) {
  if (locale === defaultLocale) return true;

  const documentName = DOCUMENT_PAGES[pathname];
  if (documentName) {
    return fs.existsSync(
      path.join(process.cwd(), "public", "document", locale, documentName)
    );
  }

  const requirement = TRANSLATED_STATIC_PAGES[pathname];
  if (!requirement) return false;

  const translationPath = path.join(
    process.cwd(),
    "public",
    "locales",
    locale,
    `${requirement.namespace}.json`
  );
  if (!fs.existsSync(translationPath)) return false;

  let translations = translationCache.get(translationPath);
  if (!translations) {
    try {
      translations = JSON.parse(fs.readFileSync(translationPath, "utf8"));
    } catch (_error) {
      return false;
    }
    translationCache.set(translationPath, translations);
  }

  const value = requirement.key.split(".").reduce((result, segment) => {
    return result && typeof result === "object" ? result[segment] : undefined;
  }, translations);

  return typeof value === "string" && value.trim().length > 0;
}

function listPublicSitemapPaths({
  blogDirectory = path.join(process.cwd(), "blog"),
  locales = SITEMAP_LOCALES,
  defaultLocale = "id",
  productSlugs = [],
} = {}) {
  const paths = new Set();

  for (const locale of locales) {
    const localeBlogDirectory = path.join(blogDirectory, locale);
    const localePrefix = locale === defaultLocale ? "" : `/${locale}`;

    for (const pathname of PUBLIC_SITEMAP_PATHS) {
      if (!hasLocalizedStaticPage(pathname, locale, defaultLocale)) continue;
      paths.add(localizedPathname(pathname, locale, defaultLocale));
    }

    if (fs.existsSync(localeBlogDirectory)) {
      for (const filename of fs.readdirSync(localeBlogDirectory)) {
        if (!filename.toLowerCase().endsWith(".md")) continue;
        const slug = filename.slice(0, -3);
        paths.add(`${localePrefix}/posts/${encodeURIComponent(slug)}`);
      }
    }

    // The product API does not expose a verified translation map, so only
    // default-language product URLs are eligible for this sitemap.
    if (locale === defaultLocale) {
      for (const slug of productSlugs) {
        if (typeof slug === "string" && slug.trim()) {
          paths.add(`/products/${encodeURIComponent(slug.trim())}`);
        }
      }
    }
  }

  return [...paths].sort();
}

// Slug produk dibaca dari snapshot data/products/id.json
// (scripts/export-api-data.mjs), bukan dari API, supaya build tidak gagal saat
// backend lama tidak bisa diakses. Argumen lama diabaikan demi kompatibilitas.
async function fetchPublicProductSlugs() {
  const fs = require("fs");
  const path = require("path");
  const file = path.join(process.cwd(), "data", "products", "id.json");
  const payload = JSON.parse(fs.readFileSync(file, "utf8"));
  const slugs = new Set();
  for (const product of payload?.data || []) {
    const slug = product?.attributes?.slug;
    if (typeof slug === "string" && slug.trim()) slugs.add(slug.trim());
  }
  return [...slugs];
}

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

module.exports = {
  PUBLIC_SITEMAP_PATHS,
  SITEMAP_LOCALES,
  listPublicSitemapPaths,
  fetchPublicProductSlugs,
  escapeXml,
};
