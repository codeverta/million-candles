// Worker tipis di depan aset statis (Cloudflare Workers Static Assets).
//
// Workers mencocokkan path persis seperti ditulis di nama file, sedangkan URL
// artikel yang sudah diindeks Google ada yang memakai bentuk Unicode lain
// (NFD/campuran) dan karakter `, & : +` yang tidak di-encode. Tanpa ini,
// URL tersebut 404 atau dialihkan sementara (307). Di sini path dinormalkan
// (NFC + percent-encoding baku) lalu aset yang sama disajikan dengan 200 di
// URL aslinya, jadi tidak ada URL terindeks yang berubah.
//
// Hanya jalan untuk /posts/*, /<lang>/posts/*, dan /Million-Candles/* (foto
// lama yang di-301 ke .webp; lihat run_worker_first di wrangler.jsonc).
// Semua path lain dilayani langsung oleh aset, tanpa Worker.
// Nama file artikel di dist/ dibuat NFC oleh scripts/postbuild.mjs.
const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");

export default {
  async fetch(request, env) {
    const first = await env.ASSETS.fetch(request);
    if (first.status !== 404 && first.status !== 307) return first;

    const url = new URL(request.url);
    let decoded;
    try {
      decoded = decodeURIComponent(url.pathname);
    } catch {
      return first;
    }
    const canonicalPath = encodePath(decoded.normalize("NFC"));
    if (canonicalPath === url.pathname) return first;

    const target = new URL(url);
    target.pathname = canonicalPath;
    const retry = await env.ASSETS.fetch(new Request(target, request));
    // 200 (halaman) atau 301 (aturan _redirects) dari path baku dipakai langsung.
    return retry.status !== 404 && retry.status !== 307 ? retry : first;
  },
};
