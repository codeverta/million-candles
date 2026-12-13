import { getCollection, type CollectionEntry } from "astro:content";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "../i18n";

export type ProductEntry = CollectionEntry<"products">;

export type Product = {
  /** Nama file YAML = segmen URL /products/<slug>. */
  slug: string;
  code: string;
  price: number;
  stock: number;
  images: ProductEntry["data"]["images"];
  entry: ProductEntry;
  video?: ProductEntry["data"]["video"];
  categories: ProductCategory[];
  /** Produk pendukung (mis. sumbu): hanya di katalog lengkap dan tautan artikel. */
  supporting: boolean;
};

/** Segmen pembeli; reseller memakai seluruh katalog. */
export const PRODUCT_CATEGORIES = ["ibadah", "horeka", "darurat"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

let cache: Product[] | undefined;

export async function getProducts(): Promise<Product[]> {
  cache ??= (await getCollection("products"))
    .map((entry) => ({
      slug: entry.id,
      code: entry.data.code,
      price: entry.data.price,
      stock: entry.data.stock,
      images: entry.data.images,
      video: entry.data.video,
      categories: entry.data.categories,
      supporting: entry.data.supporting,
      entry,
    }))
    // Field `order` di YAML (awalnya urutan API lama), lalu slug.
    .sort(
      (a, b) =>
        a.entry.data.order - b.entry.data.order || a.slug.localeCompare(b.slug)
    );
  return cache;
}

/** Nama & deskripsi di `locale`, fallback per field ke `en`, lalu `id`. */
export function productText(product: Product, locale: Locale) {
  const i18n = product.entry.data.i18n as Record<
    string,
    { name?: string; description?: string }
  >;
  const base = i18n[DEFAULT_LOCALE] as { name: string; description: string };
  const own = i18n[locale] ?? {};
  // `id` tetap bahasa dasar; bahasa lain tanpa terjemahan memakai `en` bila ada.
  const en = locale === DEFAULT_LOCALE ? {} : i18n.en ?? {};
  return {
    name: own.name || en.name || base.name,
    description: own.description || en.description || base.description,
  };
}

/**
 * Bahasa tempat halaman produk layak diindeks: `id` selalu, bahasa lain hanya
 * kalau produk punya nama atau deskripsi sendiri di bahasa itu. Tanpa teks
 * sendiri, halamannya menampilkan teks fallback yang sama persis dengan versi
 * lain, jadi Google menganggapnya duplikat. Dipakai untuk meta robots dan
 * hreflang; sitemap mengikuti meta robots di HTML.
 */
export function indexableLocales(product: Product): Locale[] {
  const i18n = product.entry.data.i18n as Record<
    string,
    { name?: string; description?: string } | undefined
  >;
  return LOCALES.filter(
    (locale) =>
      locale === DEFAULT_LOCALE ||
      Boolean(i18n[locale]?.name || i18n[locale]?.description)
  );
}

const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

/** Format harga IDR, mis. "Rp 6.000". Semua bahasa memakai IDR. */
export function formatPrice(price: number): string {
  if (price <= 0) return "Tanya harga";
  return idr.format(price).replace(/ /g, " ");
}

/** Ringkasan polos untuk meta description (± 155 karakter). */
export function summarize(text: string, max = 155): string {
  const plain = text
    .replace(/[#*_>`~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  return `${cut.slice(
    0,
    cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : cut.length
  )}…`;
}
