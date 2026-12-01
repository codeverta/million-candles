import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { absoluteUrl } from "../i18n";
import { getPosts } from "../lib/blog";

export async function GET(context: APIContext) {
  const posts = (await getPosts("id")).slice(0, 20);
  return rss({
    title: "Million Candles",
    description: "Kumpulan cerita dan tips mengenai lilin.",
    site: context.site ?? "https://souvenirlilin.id",
    items: posts.map((post) => ({
      title: post.title,
      description: post.desc,
      pubDate: new Date(post.date),
      link: absoluteUrl(`/posts/${post.slug}`, "id"),
    })),
  });
}
