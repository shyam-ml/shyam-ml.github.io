import { readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwind from "@tailwindcss/vite";
import type { AstroIntegration } from "astro";
import { defineConfig } from "astro/config";
import expressiveCode from "astro-expressive-code";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";

import { expressiveCodeOptions, profile } from "./src/site.config";
import { rehypeArticle } from "./src/utils/rehype-article";

const previewOrigin = "https://portfolio.example";
const site = new URL(process.env.SITE_URL?.trim() || previewOrigin);
const base = process.env.BASE_PATH?.trim() || "/";
if (site.protocol !== "https:" || site.username || site.password ||
    site.pathname !== "/" || site.search || site.hash) {
  throw new Error("SITE_URL must be an HTTPS origin. Set the repository path in BASE_PATH.");
}
if (process.env.PAGES_DEPLOYMENT === "true" && site.origin === previewOrigin) {
  throw new Error("Set SITE_URL to the approved public hostname before deploying.");
}
if (!/^\/(?:[\w.~-]+\/)*[\w.~-]*$/.test(base) || base.split("/").some((part) => part === "." || part === "..")) {
  throw new Error("BASE_PATH must be / or an absolute URL path such as /portfolio.");
}

export default defineConfig({
  site: site.origin,
  base,
  output: "static",
  trailingSlash: "always",
  devToolbar: { enabled: false },
  integrations: [
    publicPdfGuard(),
    expressiveCode(expressiveCodeOptions),
    mdx(),
    sitemap({ filter: (url) => !url.endsWith("/404/") }),
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, { strict: "warn", throwOnError: true }], rehypeArticle],
    }),
  },
  vite: { plugins: [tailwind()] },
});

function publicPdfGuard(): AstroIntegration {
  let publicDir: string;
  return {
    name: "public-pdf-guard",
    hooks: {
      "astro:config:done": ({ config }) => { publicDir = fileURLToPath(config.publicDir); },
      "astro:build:start": async () => {
        const entries = await readdir(publicDir, { recursive: true, withFileTypes: true });
        const pdfs = entries
          .filter(({ name }) => name.toLowerCase().endsWith(".pdf"))
          .map(({ name, parentPath }) => relative(publicDir, join(parentPath, name)).split(sep).join("/"));
        if (pdfs.some((path) => path !== profile.cv.pdfPath)) {
          throw new Error("The public directory contains an unapproved PDF. Keep private copies outside public/.");
        }
        if (profile.cv.pdfPath && !pdfs.includes(profile.cv.pdfPath)) {
          throw new Error("The approved public CV in content/profile.ts is missing from public/.");
        }
      },
    },
  };
}
