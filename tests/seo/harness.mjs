// Seam pengujian SEO: situs hasil build (dist/) dijalankan lewat `wrangler dev`,
// yang membaca _redirects, _headers, dan worker.js persis seperti Cloudflare.
// Tes hanya melihat respons HTTP, seperti Googlebot.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");

async function freePort() {
  return new Promise((ok, fail) => {
    const s = net.createServer();
    s.once("error", fail);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

/** Jalankan situs; kembalikan { base, stop }. Gagal jelas kalau dist/ belum dibuild. */
export async function startSite() {
  if (!existsSync(resolve(root, "dist/index.html"))) {
    throw new Error("dist/ belum ada: jalankan `pnpm build` dulu.");
  }
  const port = await freePort();
  const child = spawn(
    "npx",
    ["wrangler", "dev", "--local", "--port", String(port)],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 90_000;
  for (;;) {
    if (child.exitCode !== null)
      throw new Error(`wrangler dev berhenti:\n${log}`);
    try {
      const r = await fetch(`${base}/`, { redirect: "manual" });
      if (r.status > 0) break;
    } catch {}
    if (Date.now() > deadline) {
      child.kill();
      throw new Error(`wrangler dev tidak siap dalam 90 detik:\n${log}`);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  const stop = () =>
    new Promise((done) => {
      child.once("exit", done);
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 5000).unref();
    });
  return { base, stop };
}

/** GET tanpa mengikuti redirect. `path` boleh path relatif atau URL absolut. */
export const get = (base, path) =>
  fetch(/^https?:\/\//.test(path) ? path : `${base}${path}`, {
    redirect: "manual",
  });

/** Path dari header Location (absolut atau relatif), dalam bentuk ter-decode NFC. */
export function locationPath(res) {
  const loc = res.headers.get("location");
  if (!loc) return null;
  return decodeURIComponent(new URL(loc, "http://x").pathname).normalize("NFC");
}

/** Sama seperti worker: path ditulis ke URL dengan percent-encoding baku. */
export const encodePath = (p) => p.split("/").map(encodeURIComponent).join("/");

/** Ambil tag SEO penting dari HTML: meta robots, canonical, dan hreflang. */
export function headSignals(html) {
  const head = html.split("</head>")[0];
  // Nilai atribut HTML (&amp; dst.) di-decode seperti yang dilakukan browser.
  const dec = (v) =>
    v == null
      ? v
      : v
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&amp;/g, "&");
  const robots = dec(
    head.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? null
  );
  const canonical = dec(
    head.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? null
  );
  const hreflang = Object.fromEntries(
    [
      ...head.matchAll(
        /<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g
      ),
    ].map((m) => [m[1], dec(m[2])])
  );
  return { robots, canonical, hreflang };
}
