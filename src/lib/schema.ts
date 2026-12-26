// Data terstruktur bersama (schema.org). Hanya fakta yang sudah dikonfirmasi
// pemilik usaha: alamat, WhatsApp, berdiri 2007, melayani seluruh Indonesia.
// Alamat, titik peta, dan jam buka mengikuti profil Google Maps usaha.
import { WHATSAPP_NUMBER } from "../site";
import { SITE_URL } from "../i18n";

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

export function organizationSchema(name: string) {
  return {
    "@context": "https://schema.org",
    "@type": ["Organization", "LocalBusiness"],
    "@id": ORGANIZATION_ID,
    name,
    alternateName: "Million Candles",
    description:
      "Pabrik lilin stearin di Sleman, Yogyakarta, sejak 2007: lilin ibadah, lilin gelas, dan lilin grosir untuk seluruh Indonesia.",
    url: SITE_URL,
    logo: `${SITE_URL}/logolilin.png`,
    image: `${SITE_URL}/logolilin.png`,
    telephone: `+${WHATSAPP_NUMBER}`,
    foundingDate: "2007",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Jalan Kaliurang KM 9.5, Gondangan, Sardonoharjo, Ngaglik",
      addressLocality: "Sleman",
      addressRegion: "Daerah Istimewa Yogyakarta",
      postalCode: "55581",
      addressCountry: "ID",
    },
    // Titik pin usaha di Google Maps (hasMap), bukan titik tengah peta.
    geo: {
      "@type": "GeoCoordinates",
      latitude: -7.7248921,
      longitude: 110.3979528,
    },
    // Sama dengan jam di Google Maps dan teks di /address.
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: "09:00",
      closes: "17:00",
    },
    areaServed: { "@type": "Country", name: "Indonesia" },
    // Profil yang terverifikasi milik usaha ini. Akun media sosial di site.ts
    // belum dikonfirmasi, jadi belum dicantumkan.
    sameAs: [
      "https://shopee.co.id/shop/1319254291",
      "https://maps.app.goo.gl/3Ra5s2FPP32RiG4F8",
      "https://www.indonesiacandle.com/",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: `+${WHATSAPP_NUMBER}`,
      contactType: "sales",
      areaServed: "ID",
      availableLanguage: ["id", "en"],
    },
    knowsAbout: [
      "lilin stearin",
      "lilin ibadah",
      "lilin gereja",
      "lilin grosir",
      "sumbu lilin",
    ],
    hasMap: "https://maps.app.goo.gl/3Ra5s2FPP32RiG4F8",
  };
}

/** "2025-04-8" -> "2025-04-08"; tanggal yang tidak bisa dibaca -> undefined. */
export function isoDate(value: string | undefined): string | undefined {
  const m = value?.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return undefined;
  const [, y, mo, d] = m;
  const iso = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  return Number.isNaN(Date.parse(iso)) ? undefined : iso;
}

/** Teks polos dari markdown ringan (link, tebal, miring) untuk deskripsi schema. */
export const plainText = (s: string) =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
