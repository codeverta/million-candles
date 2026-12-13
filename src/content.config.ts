import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

// Artikel tetap di blog/<locale>/<id>.md (format sama dengan situs lama).
// id entri = "<locale>/<nama file tanpa .md>", persis seperti URL lama.
const posts = defineCollection({
  loader: glob({
    pattern: "*/*.md",
    base: "./blog",
    generateId: ({ entry }) => entry.replace(/\.md$/, ""),
  }),
  schema: z.object({
    title: z.string().min(1),
    desc: z.string().min(1),
    // Kebanyakan "YYYY-MM-DD" ber-quote; YAML tanpa quote menjadi Date.
    date: z
      .union([z.string(), z.date()])
      .transform((d) =>
        typeof d === "string" ? d.trim() : d.toISOString().slice(0, 10)
      ),
    tags: z.string().optional(),
    image: z.string().optional(),
    toc: z.boolean().optional(),
    // Tanggal isi artikel terakhir diubah berarti (YYYY-MM-DD), untuk dateModified.
    updated: z.string().optional(),
    // Artikel "toko/jual lilin di [kota]": nama kota untuk blok pabrik + WhatsApp.
    city: z.string().min(1).optional(),
  }),
});

// Produk: satu file YAML per produk (src/content/products/<slug>.yaml), dibuat
// sekali oleh scripts/convert-products.mjs lalu diedit langsung.
const productText = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
});

const products = defineCollection({
  loader: glob({ pattern: "*.yaml", base: "./src/content/products" }),
  schema: ({ image }) =>
    z.object({
      order: z.number().int().default(999),
      code: z.string().min(1),
      // 0 = belum ada harga ("tanya harga via WhatsApp").
      price: z.number().int().min(0),
      stock: z.number().int().min(0),
      // Segmen pembeli untuk filter /products?kategori= dan kartu beranda.
      categories: z.array(z.enum(["ibadah", "horeka", "darurat"])).default([]),
      // Produk pendukung (mis. sumbu): tidak tampil di beranda, menu, atau "Produk Lainnya".
      supporting: z.boolean().default(false),
      images: z.array(image()).default([]),
      // Klip produk: src = file di public/, poster = gambar di src/assets.
      video: z
        .object({
          src: z.string(),
          poster: image(),
          duration: z.number().optional(),
        })
        .optional(),
      i18n: z
        .object({ id: productText.required({ name: true, description: true }) })
        .catchall(productText),
    }),
});

export const collections = { posts, products };
