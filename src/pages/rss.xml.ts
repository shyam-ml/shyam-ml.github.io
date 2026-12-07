import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getAllPosts, postPath } from "@/data/content";
import { siteConfig } from "@/site.config";

export const GET = async ({ site }: APIContext) => {
  if (!site) throw new Error("A site URL is required to generate RSS.");
  const posts = await getAllPosts({ includeDrafts: false });

  return rss({
    title: `${siteConfig.title} · Notes`,
    description: siteConfig.description,
    site,
    items: posts.map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.publishDate,
      link: new URL(postPath(id), site).href,
      categories: [...new Set([...(data.category ? [data.category] : []), ...data.tags])],
    })),
  });
};
