// Pesan WhatsApp untuk form kontak. Port dari utils/whatsapp.cjs
// (buildSegmentedInquiryMessage, buildContactInquiryWhatsAppMessage).
// Murni (tanpa dependensi) supaya bisa dipakai di build dan di browser.
export type Segment = "shop" | "church";
export type InquiryLang = "id" | "en";

const COPY = {
  id: {
    shop: "Saya mewakili toko perlengkapan ibadah",
    church: "Saya mewakili gereja",
  },
  en: {
    shop: "I represent a religious-supply shop",
    church: "I represent a church",
  },
} as const;

export const inquiryLang = (locale: string): InquiryLang =>
  locale === "en" ? "en" : "id";

export function segmentedInquiryMessage(
  segment: Segment,
  lang: InquiryLang
): string {
  const intro = COPY[lang][segment];
  return lang === "en"
    ? `${intro}. Could you share information about suitable candle products and ordering?`
    : `${intro}. Mohon informasi produk lilin dan cara pemesanannya.`;
}

export type Inquiry = {
  segment: Segment;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
};

export function contactInquiryMessage(q: Inquiry, lang: InquiryLang): string {
  const en = lang === "en";
  const segment =
    q.segment === "shop"
      ? en
        ? "Religious-supply shop"
        : "Toko perlengkapan ibadah"
      : en
      ? "Church"
      : "Gereja";
  const lines = [
    en ? "Website product inquiry" : "Inquiry produk dari website",
    `${en ? "Buyer type" : "Tipe pembeli"}: ${segment}`,
    `${en ? "Name" : "Nama"}: ${q.name.trim()}`,
    `Email: ${q.email.trim()}`,
  ];
  if (q.phone?.trim())
    lines.push(`${en ? "Phone" : "Telepon"}: ${q.phone.trim()}`);
  lines.push(
    `${
      en ? "Subject / product interest" : "Topik / produk yang diminati"
    }: ${q.subject.trim()}`,
    `${en ? "Message" : "Pesan"}: ${q.message.trim()}`
  );
  return lines.join("\n");
}
