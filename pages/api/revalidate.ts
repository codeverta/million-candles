import type { NextApiRequest, NextApiResponse } from "next/types";
import { i18n } from "../../next-i18next.config";

// Dipanggil Laravel (backend/app/Services/FrontendRevalidator.php) setiap kali
// data produk berubah, supaya halaman ISR /[locale]/products/[slug] dibangun
// ulang hanya saat perlu.
//
// POST { slugs: string[] } dengan header Authorization: Bearer <REVALIDATE_SECRET>

const SLUG_PATTERN = /^[a-z0-9-]+$/;

function productPaths(slug: string) {
  return i18n.locales.map((locale) =>
    locale === i18n.defaultLocale
      ? `/products/${slug}`
      : `/${locale}/products/${slug}`
  );
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const slugs: unknown = req.body?.slugs;
  if (
    !Array.isArray(slugs) ||
    slugs.length === 0 ||
    slugs.length > 50 ||
    !slugs.every((s) => typeof s === "string" && SLUG_PATTERN.test(s))
  ) {
    return res.status(400).json({ error: "Invalid slugs" });
  }

  const paths = [...new Set(slugs as string[])].flatMap(productPaths);
  const results = await Promise.allSettled(
    paths.map((path) => res.revalidate(path))
  );
  const failed = paths.filter((_, i) => results[i].status === "rejected");

  if (failed.length > 0) {
    console.error("Revalidate gagal:", failed);
    return res.status(500).json({ revalidated: false, failed });
  }

  return res.json({ revalidated: true, count: paths.length });
}
