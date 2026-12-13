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

// Situs lama punya link relatif yang menghasilkan URL dobel, mis.
// /posts/A/posts/A atau /ms/posts/A/ms/posts/A. Google masih merayapinya dan
// mencatat 404. Kalau seluruh path adalah satu path artikel yang diulang dua
// kali, alihkan 301 ke path tunggal. Pola lain (mis. /posts/public/locales)
// sengaja tidak disentuh dan tetap 404.
const ARTICLE_PATH =
  /^(?:\/(?:ar|bn|de|en|es|fr|hi|ja|kr|ms|pt|ru|th|vi|zh))?\/posts\/[^/]+$/;
function doubledArticleTarget(url) {
  let decoded;
  try {
    decoded = decodeURIComponent(url.pathname).normalize("NFC");
  } catch {
    return null;
  }
  if (decoded.length % 2 !== 0) return null;
  const half = decoded.slice(0, decoded.length / 2);
  if (decoded.slice(half.length) !== half || !ARTICLE_PATH.test(half))
    return null;
  const target = new URL(url);
  target.pathname = encodePath(half);
  return target;
}

export default {
  async fetch(request, env) {
    const doubled = doubledArticleTarget(new URL(request.url));
    if (doubled) return Response.redirect(doubled.href, 301);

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
