// Locale, terjemahan UI, dan helper URL. Satu-satunya sumber kebenaran untuk
// struktur URL multibahasa: `id` tanpa prefix, locale lain `/<locale>/...`.
// Struktur ini HARUS identik dengan situs Next.js lama (sudah terindeks).

export const SITE_URL = "https://souvenirlilin.id";
export const DEFAULT_LOCALE = "id";

export const LOCALES = [
  "id",
  "ar",
  "bn",
  "de",
  "en",
  "es",
  "fr",
  "hi",
  "ja",
  "kr",
  "ms",
  "pt",
  "ru",
  "th",
  "vi",
  "zh",
] as const;
export type Locale = (typeof LOCALES)[number];

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" && (LOCALES as readonly string[]).includes(value)
  );
}

/** Tag bahasa BCP 47 untuk `<html lang>` dan hreflang (`kr` di URL = `ko`). */
export function langTag(locale: Locale): string {
  return locale === "kr" ? "ko" : locale;
}

export function textDirection(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

const OG_LOCALES: Record<Locale, string> = {
  id: "id_ID",
  ar: "ar_AR",
  bn: "bn_BD",
  de: "de_DE",
  en: "en_US",
  es: "es_ES",
  fr: "fr_FR",
  hi: "hi_IN",
  ja: "ja_JP",
  kr: "ko_KR",
  ms: "ms_MY",
  pt: "pt_BR",
  ru: "ru_RU",
  th: "th_TH",
  vi: "vi_VN",
  zh: "zh_CN",
};

export function ogLocale(locale: Locale): string {
  return OG_LOCALES[locale];
}

// ---------------------------------------------------------------- routing

/**
 * Path untuk `locale`. `path` adalah path tanpa locale, diawali "/", tanpa
 * trailing slash (kecuali root). Contoh: ("/posts/a", "en") -> "/en/posts/a",
 * ("/", "en") -> "/en", ("/", "id") -> "/".
 */
export function localizedPath(path: string, locale: Locale): string {
  const clean = normalizePath(path);
  if (locale === DEFAULT_LOCALE) return clean;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}

export function absoluteUrl(path: string, locale: Locale): string {
  return `${SITE_URL}${localizedPath(path, locale)}`;
}

export function normalizePath(path: string): string {
  let p = (path || "/").split(/[?#]/, 1)[0];
  if (!p.startsWith("/")) p = `/${p}`;
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p;
}

/** Pecah pathname request menjadi locale + path tanpa locale. */
export function splitLocale(pathname: string): {
  locale: Locale;
  path: string;
} {
  const p = normalizePath(pathname);
  const [, first, ...rest] = p.split("/");
  if (isLocale(first) && first !== DEFAULT_LOCALE) {
    return { locale: first, path: normalizePath(`/${rest.join("/")}`) };
  }
  return { locale: DEFAULT_LOCALE, path: p };
}

/** Nilai param `[...lang]`: undefined untuk locale default. */
export function langParam(locale: Locale): string | undefined {
  return locale === DEFAULT_LOCALE ? undefined : locale;
}

export function localeFromParam(lang: string | undefined): Locale {
  if (lang === undefined) return DEFAULT_LOCALE;
  if (!isLocale(lang) || lang === DEFAULT_LOCALE) {
    throw new Error(`Locale tidak dikenal di URL: "${lang}"`);
  }
  return lang;
}

/** getStaticPaths untuk halaman yang ada di semua locale. */
export function allLocalePaths() {
  return LOCALES.map((locale) => ({
    params: { lang: langParam(locale) },
    props: { locale },
  }));
}

export type Alternate = { hreflang: string; href: string };

/**
 * Link hreflang untuk `path` di locale yang tersedia + x-default (versi `id`,
 * atau locale pertama kalau `id` tidak tersedia).
 */
export function alternates(
  path: string,
  available: readonly Locale[] = LOCALES
): Alternate[] {
  if (available.length === 0) return [];
  const links = available.map((locale) => ({
    hreflang: langTag(locale),
    href: absoluteUrl(path, locale),
  }));
  const fallback = available.includes(DEFAULT_LOCALE)
    ? DEFAULT_LOCALE
    : available[0];
  links.push({ hreflang: "x-default", href: absoluteUrl(path, fallback) });
  return links;
}

// ---------------------------------------------------------------- translations

type Dict = { [key: string]: string | Dict | Dict[] | string[] };

const files = import.meta.glob<Dict>("../locales/*/*.json", {
  eager: true,
  import: "default",
});

const dictionaries: Record<string, Record<string, Dict>> = {};
for (const [file, dict] of Object.entries(files)) {
  const match = file.match(/locales\/([^/]+)\/([^/]+)\.json$/);
  if (!match) continue;
  const [, locale, namespace] = match;
  (dictionaries[locale] ??= {})[namespace] = dict;
}

function lookup(dict: Dict | undefined, key: string): unknown {
  return key
    .split(".")
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === "object" ? (node as Dict)[part] : undefined,
      dict
    );
}

/**
 * Ambil nilai terjemahan mentah (string, array, atau objek). Fallback ke `en`, lalu `id`.
 * Build gagal kalau key tidak ada di `id`, supaya teks tidak hilang diam-diam.
 */
export function tRaw<T = unknown>(
  locale: Locale,
  key: string,
  namespace = "common"
): T {
  const own = lookup(dictionaries[locale]?.[namespace], key);
  if (own !== undefined && own !== "") return own as T;
  // Teks baru ditulis id + en dulu; bahasa lain memakai en sebelum id.
  if (locale !== DEFAULT_LOCALE) {
    const en = lookup(dictionaries.en?.[namespace], key);
    if (en !== undefined && en !== "") return en as T;
  }
  const fallback = lookup(dictionaries[DEFAULT_LOCALE]?.[namespace], key);
  if (fallback === undefined) {
    throw new Error(`Key terjemahan tidak ada: ${namespace}:${key}`);
  }
  return fallback as T;
}

/** Terjemahan string dengan interpolasi `{{nama}}` ala i18next. */
export function t(
  locale: Locale,
  key: string,
  vars: Record<string, string | number> = {},
  namespace = "common"
): string {
  const value = tRaw(locale, key, namespace);
  if (typeof value !== "string") {
    throw new Error(`Key terjemahan bukan string: ${namespace}:${key}`);
  }
  return value.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) =>
    name in vars ? String(vars[name]) : `{{${name}}}`
  );
}

/** Pembuat `t` yang sudah terikat ke satu locale, untuk dipakai di komponen. */
export function useTranslations(locale: Locale, namespace = "common") {
  return (key: string, vars?: Record<string, string | number>) =>
    t(locale, key, vars, namespace);
}
