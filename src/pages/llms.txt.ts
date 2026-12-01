// /llms.txt (https://llmstxt.org): ringkasan situs untuk asisten AI, dibuat
// dari data produk dan artikel yang sama dengan halaman.
import { absoluteUrl } from "../i18n";
import { getPosts } from "../lib/blog";
import {
  formatPrice,
  getProducts,
  productText,
  summarize,
} from "../lib/products";
import { ADDRESS_LINE, DEFAULT_DESCRIPTION, WHATSAPP_NUMBER } from "../site";

export async function GET() {
  const products = await getProducts();
  const posts = (await getPosts("id")).slice(0, 30);

  const lines = [
    "# UD Million Candles (souvenirlilin.id)",
    "",
    `> ${DEFAULT_DESCRIPTION}`,
    "",
    `Produsen lilin di ${ADDRESS_LINE}. Pemesanan lewat WhatsApp +${WHATSAPP_NUMBER}; harga dalam Rupiah (IDR) dan bisa dikonfirmasi via WhatsApp. Situs tersedia dalam 16 bahasa; bahasa Indonesia tanpa prefix, bahasa lain memakai prefix seperti /en atau /ja.`,
    "",
    "## Halaman utama",
    "",
    `- [Produk](${absoluteUrl(
      "/products",
      "id"
    )}): katalog lilin dan bahan lilin`,
    `- [Cara order](${absoluteUrl(
      "/cara-order",
      "id"
    )}): langkah pemesanan via WhatsApp`,
    `- [Tentang kami](${absoluteUrl("/about", "id")})`,
    `- [Alamat](${absoluteUrl("/address", "id")})`,
    `- [FAQ](${absoluteUrl("/faq", "id")})`,
    `- [Kebijakan pengembalian](${absoluteUrl("/return-policy", "id")})`,
    `- [Galeri](${absoluteUrl("/gallery", "id")})`,
    "",
    "## Produk",
    "",
    ...products.map((p) => {
      const { name, description } = productText(p, "id");
      return `- [${name}](${absoluteUrl(
        `/products/${p.slug}`,
        "id"
      )}): ${formatPrice(p.price)}, kode ${p.code}. ${summarize(
        description,
        140
      )}`;
    }),
    "",
    "## Artikel terbaru",
    "",
    ...posts.map(
      (post) =>
        `- [${post.title}](${encodeURI(
          absoluteUrl(`/posts/${post.slug}`, "id")
        )}): ${summarize(post.desc, 140)}`
    ),
    "",
    "## Lainnya",
    "",
    `- [Semua artikel](${absoluteUrl("/posts", "id")})`,
    `- [RSS](${absoluteUrl("/rss.xml", "id")})`,
    `- [Sitemap](${absoluteUrl("/sitemap.xml", "id")})`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
