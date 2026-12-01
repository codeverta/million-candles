import { tRaw, type Locale } from "../i18n";

/**
 * Terjemahan dengan default kalau key tidak ada di locale mana pun. Meniru
 * `t(key, default)` i18next di situs lama (mis. `contact.*`, `about_us.stats.*`
 * tidak ada di JSON, jadi semua bahasa memakai teks default).
 */
export function tOr(
  locale: Locale,
  key: string,
  fallback: string,
  namespace = "common"
): string {
  try {
    const v = tRaw<unknown>(locale, key, namespace);
    return typeof v === "string" ? v : fallback;
  } catch {
    return fallback;
  }
}
