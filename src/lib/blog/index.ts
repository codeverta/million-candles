import { getCollection, type CollectionEntry } from "astro:content";
import { remark } from "remark";
import html from "remark-html";
import gfm from "remark-gfm";
import { isLocale, LOCALES, type Locale } from "../../i18n";
import foreignIndex from "./foreign-posts-index.json";
import {
  addIdsToHeadings,
  extractHeadings,
  findRelatedPosts,
  parseFAQSection,
  parseHowToSection,
} from "./legacy";

export type PostEntry = CollectionEntry<"posts">;

export type Post = {
  /** Nama file tanpa .md = segmen URL /posts/<slug>. */
  slug: string;
  locale: Locale;
  title: string;
  desc: string;
  date: string;
  tags: string[];
  image?: string;
  /** Kota untuk artikel "toko lilin di [kota]" (frontmatter `city`). */
  city?: string;
  entry: PostEntry;
};

function toPost(entry: PostEntry): Post {
  const [locale, ...rest] = entry.id.split("/");
  if (!isLocale(locale)) {
    throw new Error(
      `Folder bahasa tidak dikenal: blog/${locale} (${entry.id})`
    );
  }
  return {
    slug: rest.join("/"),
    locale,
    title: entry.data.title,
    desc: entry.data.desc,
    date: entry.data.date,
    tags: (entry.data.tags || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    image: entry.data.image,
    city: entry.data.city,
    entry,
  };
}

let cache: Post[] | undefined;

/** Semua artikel di semua bahasa. */
export async function getAllPosts(): Promise<Post[]> {
  cache ??= (await getCollection("posts")).map(toPost);
  return cache;
}

/** Artikel satu bahasa, terbaru dulu (urutan sama dengan situs lama). */
export async function getPosts(locale: Locale): Promise<Post[]> {
  return (await getAllPosts())
    .filter((p) => p.locale === locale)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

const keptForeign = new Set(foreignIndex.keep.map((k) => k.normalize("NFC")));

/**
 * Apakah artikel ini boleh diindeks. Artikel Indonesia selalu boleh. Artikel
 * bahasa asing yang terbit sampai tanggal audit hanya boleh kalau ada di
 * foreign-posts-index.json; yang terbit sesudahnya boleh.
 */
export function isIndexable(post: Post): boolean {
  if (post.locale === "id") return true;
  if (keptForeign.has(`${post.locale}/${post.slug}`.normalize("NFC")))
    return true;
  const date = new Date(post.date);
  return (
    !Number.isNaN(date.getTime()) &&
    date > new Date(`${foreignIndex.auditedAt}T23:59:59Z`)
  );
}

/** Seperti localesForSlug, tapi hanya yang boleh diindeks, untuk hreflang. */
export async function indexedLocalesForSlug(slug: string): Promise<Locale[]> {
  const found = new Set(
    (await getAllPosts())
      .filter((p) => p.slug === slug && isIndexable(p))
      .map((p) => p.locale)
  );
  return LOCALES.filter((l) => found.has(l));
}

/** Bahasa yang punya artikel dengan slug ini, untuk menu bahasa. */
export async function localesForSlug(slug: string): Promise<Locale[]> {
  const found = new Set(
    (await getAllPosts()).filter((p) => p.slug === slug).map((p) => p.locale)
  );
  return LOCALES.filter((l) => found.has(l));
}

export type RenderedPost = {
  html: string;
  headings: { level: number; text: string; slug: string }[];
  faq: { question: string; answer: string }[] | null;
  howTo: any | null;
  readingMinutes: number;
};

/**
 * Render isi artikel dengan pipeline yang sama persis seperti situs lama
 * (lib/posts.ts getPostData): remark + remark-html + remark-gfm, lalu id
 * heading. Hasilnya dipakai lewat set:html.
 */
export async function renderPost(post: Post): Promise<RenderedPost> {
  const markdown = post.entry.body ?? "";
  const headings = extractHeadings(markdown);
  const processed = await remark().use(html).use(gfm).process(markdown);
  const contentHtml = addIdsToHeadings(processed.toString(), headings);
  const text = contentHtml.replace(/<[^>]*>/g, "");
  return {
    html: contentHtml,
    headings,
    faq: parseFAQSection(markdown),
    howTo: parseHowToSection(markdown),
    readingMinutes: Math.ceil(text.split(/\s+/).length / 200),
  };
}

/** 3 artikel terkait (algoritma lama: tag yang sama + kata kunci). */
export async function relatedPosts(post: Post): Promise<Post[]> {
  const siblings = await getPosts(post.locale);
  const legacyShape = siblings.map((p) => ({
    id: p.slug,
    title: p.title,
    desc: p.desc,
    tags: p.entry.data.tags,
  }));
  const picked: { id: string }[] = findRelatedPosts(
    post.slug,
    post.entry.data.tags,
    legacyShape
  );
  return picked
    .map(({ id }) => siblings.find((p) => p.slug === id))
    .filter((p): p is Post => Boolean(p));
}

/**
 * Halaman tag hanya dibuat untuk tag yang dipakai minimal sekian artikel di
 * bahasa yang sama. Tag dengan 1-2 artikel menghasilkan halaman tipis yang
 * hanya membebani indeks Google (1.500+ dari 1.850 tag dipakai 1 artikel).
 */
export const MIN_POSTS_PER_TAG = 3;

export type TagPage = { slug: string; label: string; posts: Post[] };

const tagCache = new Map<Locale, Map<string, TagPage>>();

/** Tag yang punya halaman di `locale`, per slug. Artikel terbaru dulu. */
export async function getTagPages(
  locale: Locale
): Promise<Map<string, TagPage>> {
  const cached = tagCache.get(locale);
  if (cached) return cached;
  const all = new Map<string, TagPage>();
  for (const post of await getPosts(locale)) {
    for (const label of post.tags) {
      const slug = tagSlug(label);
      if (!slug) continue;
      const page = all.get(slug) ?? { slug, label, posts: [] };
      if (!page.posts.includes(post)) page.posts.push(post);
      all.set(slug, page);
    }
  }
  const kept = new Map(
    [...all].filter(([, page]) => page.posts.length >= MIN_POSTS_PER_TAG)
  );
  tagCache.set(locale, kept);
  return kept;
}

/** Path halaman tag, atau null kalau tag ini tidak punya halaman. */
export async function tagPath(
  locale: Locale,
  label: string
): Promise<string | null> {
  const slug = tagSlug(label);
  return (await getTagPages(locale)).has(slug) ? `/posts/tag/${slug}` : null;
}

/** Slug tag untuk URL /posts/tag/<slug>. */
export function tagSlug(tag: string): string {
  return tag
    .toLowerCase()
    .normalize("NFKC")
    .trim()
    .replace(/[\s/]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
