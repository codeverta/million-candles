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

// Situs lama juga menautkan artikel bahasa asing tanpa prefix bahasa, mis.
// /posts/18-自制香薰蜡烛… padahal artikelnya ada di /zh/posts/18-…. Kalau
// /posts/<slug> tidak ada, cari slug yang sama di bahasa lain; kalau tepat satu
// bahasa punya artikel itu, alihkan 301 ke sana. Dilakukan di worker, bukan di
// _redirects: judul non-Latin yang di-encode bisa melebihi batas 1024 karakter
// per baris _redirects (deploy ditolak Cloudflare).
const OTHER_LOCALES = [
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
];
async function prefixlessArticleTarget(decodedPath, url, request, env) {
  const m = decodedPath.match(/^\/posts\/([^/]+)$/);
  if (!m) return null;
  const slug = m[1];
  const found = [];
  await Promise.all(
    OTHER_LOCALES.map(async (locale) => {
      const probe = new URL(url);
      probe.pathname = encodePath(`/${locale}/posts/${slug}`);
      probe.search = "";
      const res = await env.ASSETS.fetch(
        new Request(probe, { method: "GET", headers: request.headers })
      );
      if (res.status === 200) found.push(probe.pathname);
    })
  );
  if (found.length !== 1) return null;
  const target = new URL(url);
  target.pathname = found[0];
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
      decoded = decodeURIComponent(url.pathname).normalize("NFC");
    } catch {
      return first;
    }
    const canonicalPath = encodePath(decoded);
    if (canonicalPath !== url.pathname) {
      const target = new URL(url);
      target.pathname = canonicalPath;
      const retry = await env.ASSETS.fetch(new Request(target, request));
      // 200 (halaman) atau 301 (aturan _redirects) dari path baku dipakai langsung.
      if (retry.status !== 404 && retry.status !== 307) return retry;
    }

    const prefixless = await prefixlessArticleTarget(
      decoded,
      url,
      request,
      env
    );
    if (prefixless) return Response.redirect(prefixless.href, 301);
    return first;
  },
};
