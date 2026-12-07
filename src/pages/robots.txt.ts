import type { APIRoute } from "astro";
import { sitePath } from "@/utils/paths";

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error("A site URL is required to generate robots.txt.");

  const sitemap = new URL(sitePath("sitemap-index.xml"), site);
  return new Response(`User-agent: *\nAllow: /\nSitemap: ${sitemap.href}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
