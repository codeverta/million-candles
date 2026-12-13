// /llms.txt (https://llmstxt.org): ringkasan situs untuk asisten AI, dibuat
// dari data produk dan artikel yang sama dengan halaman. Bukan faktor
// peringkat Google; dipakai sebagian sistem AI lain sebagai peta situs.
// Hanya fakta yang sudah dikonfirmasi pemilik usaha.
import { absoluteUrl } from "../i18n";
import { getPosts } from "../lib/blog";
import {
  formatPrice,
  getProducts,
  PRODUCT_CATEGORIES,
  productText,
  summarize,
  type Product,
  type ProductCategory,
} from "../lib/products";
import { ADDRESS_LINE, WHATSAPP_NUMBER } from "../site";

const SEGMENTS: Record<ProductCategory, string> = {
  ibadah: "Gereja dan ibadah",
  horeka: "Hotel, restoran, dan spa",
  darurat: "Darurat dan grosir",
};

// Tanda kurung di-encode supaya tidak memotong tautan markdown, mis. slug
// "...-(2024)".
const url = (path: string) =>
  encodeURI(absoluteUrl(path, "id"))
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");

function productLine(p: Product) {
  const { name, description } = productText(p, "id");
  return `- [${name}](${url(`/products/${p.slug}`)}): ${formatPrice(
    p.price
  )}, kode ${p.code}. ${summarize(description, 140)}`;
}

export async function GET() {
  const products = await getProducts();
  const posts = await getPosts("id");
  const cityPosts = posts.filter((p) => p.city);
  const latest = posts.filter((p) => !p.city).slice(0, 20);

  const lines = [
    "# Million Candles (souvenirlilin.id)",
    "",
    "> Pabrik lilin stearin di Sleman, Yogyakarta, sejak 2007. Membuat lilin ibadah dan gereja, lilin gelas untuk hotel, restoran, dan spa, serta lilin putih dan lilin darurat untuk grosir. Dikirim ke seluruh Indonesia, tanpa minimum order.",
    "",
    `Alamat pabrik: ${ADDRESS_LINE}. Pemesanan lewat WhatsApp +${WHATSAPP_NUMBER}; harga dalam Rupiah (IDR), harga grosir dan ongkos kirim dikonfirmasi via WhatsApp. Kapasitas 2.000–5.000 lilin per hari, 100+ ukuran dan warna, bisa custom warna, ukuran, dan label. Situs tersedia dalam 16 bahasa; bahasa Indonesia tanpa prefix, bahasa lain memakai prefix seperti /en atau /ja.`,
    "",
    "## Halaman utama",
    "",
    `- [Beranda](${url("/")}): siapa kami dan untuk siapa kami membuat lilin`,
    `- [Katalog lengkap](${url("/products")})`,
    ...PRODUCT_CATEGORIES.map(
      // absoluteUrl membuang query string, jadi ?kategori= ditambahkan sesudahnya.
      (c) => `- [Katalog: ${SEGMENTS[c]}](${url("/products")}?kategori=${c})`
    ),
    `- [Cara pesan](${url(
      "/cara-order"
    )}): langkah pemesanan grosir via WhatsApp, pembayaran, dan pengiriman`,
    `- [Tentang kami](${url(
      "/about"
    )}): pabrik, proses produksi, dan wilayah pengiriman`,
    `- [Alamat dan peta](${url("/address")})`,
    `- [FAQ](${url("/faq")})`,
    `- [Kebijakan pengiriman](${url("/shipping-policy")})`,
    `- [Kebijakan pengembalian](${url("/return-policy")})`,
    "",
    ...PRODUCT_CATEGORIES.flatMap((c) => {
      const items = products.filter((p) => p.categories.includes(c));
      return items.length
        ? [`## Produk: ${SEGMENTS[c]}`, "", ...items.map(productLine), ""]
        : [];
    }),
    ...(() => {
      const supporting = products.filter((p) => p.supporting);
      return supporting.length
        ? ["## Produk pendukung", "", ...supporting.map(productLine), ""]
        : [];
    })(),
    "## Membeli lilin di kota Anda",
    "",
    ...cityPosts.map(
      (p) => `- [${p.title}](${url(`/posts/${p.slug}`)}): ${p.city}`
    ),
    "",
    "## Artikel terbaru",
    "",
    ...latest.map(
      (p) =>
        `- [${p.title}](${url(`/posts/${p.slug}`)}): ${summarize(p.desc, 140)}`
    ),
    "",
    "## Lainnya",
    "",
    "- [Ekspor dan pembeli luar negeri](https://www.indonesiacandle.com/): katalog ekspor, permintaan penawaran, dan pengiriman internasional",
    `- [Semua artikel](${url("/posts")})`,
    `- [RSS](${url("/rss.xml")})`,
    `- [Sitemap](${url("/sitemap.xml")})`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
