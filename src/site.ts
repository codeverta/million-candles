// Konstanta situs yang dipakai banyak komponen. Nilai disalin dari
// utils/whatsapp.cjs dan komponen lama.

export const WHATSAPP_NUMBER = "6281578956156";
export const WHATSAPP_DEFAULT_MESSAGE =
  "Halo, saya ingin bertanya tentang produk lilin.";

export function whatsappLink(
  message: string = WHATSAPP_DEFAULT_MESSAGE
): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/** Pesan order satu produk, format sama dengan situs lama (useProduct.ts). */
export function orderMessage(name: string, code: string, qty: number): string {
  return `Halo saya ingin memesan \n${name} (${code}) ${qty}`;
}

export const ADDRESS_LINE =
  "Jalan Kaliurang KM 9.5, Gondangan, Sardonoharjo, Ngaglik, Sleman, Yogyakarta 55581, Indonesia";

export const SOCIAL = {
  instagram: "https://instagram.com/souvenirlilin.id",
  facebook: "https://facebook.com/souvenirlilin.id",
  twitter: "https://twitter.com/souvenirlilin.id",
} as const;

/** Daftar bahasa untuk pemilih bahasa (urutan, nama, dan bendera dari komponen lama). */
export const LANGUAGES = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "zh", name: "中文", flag: "🇨🇳" },
  { code: "hi", name: "हिन्दी", flag: "🇮🇳" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "ar", name: "Standard Arabic", flag: "🇸🇦" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "bn", name: "Bengali", flag: "🇧🇩" },
  { code: "pt", name: "Português", flag: "🇵🇹" },
  { code: "ru", name: "Русский", flag: "🇷🇺" },
  { code: "id", name: "Bahasa Indonesia", flag: "🇮🇩" },
  { code: "ja", name: "日本語", flag: "🇯🇵" },
  { code: "kr", name: "한국어", flag: "🇰🇷" },
  { code: "th", name: "ภาษาไทย", flag: "🇹🇭" },
  { code: "vi", name: "Tiếng Việt", flag: "🇻🇳" },
  { code: "ms", name: "Bahasa Melayu", flag: "🇲🇾" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
] as const;

/** Title & description bawaan situs lama (pages/_app.tsx), dipakai halaman yang tidak punya milik sendiri. */
export const DEFAULT_TITLE =
  "Produsen Lilin Terdekat di Jogja, Jakarta & Seluruh Indonesia";
export const DEFAULT_DESCRIPTION =
  "Million Candles adalah produsen lilin aromaterapi handmade dengan wangi menenangkan, cocok untuk dekorasi, kado, dan relaksasi. Tersedia pengiriman ke Jogja, Jakarta, Bandung, Bali, dan seluruh Indonesia.";
