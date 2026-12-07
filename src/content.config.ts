import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const date = z.union([z.iso.date(), z.date()]).transform((value) => new Date(value));
const newsDate = z.union([
  z.iso.date(),
  z.string().regex(/^(?!0000)\d{4}(?:-(?:0[1-9]|1[0-2]))?$/, "Use YYYY, YYYY-MM, or YYYY-MM-DD."),
  z.int().min(1000).max(9999).transform(String),
  z.date().transform((value) => value.toISOString().slice(0, 10)),
]);
const tags = z.array(z.string().trim().min(1)).default([]).transform((values) =>
  [...new Set(values.map((value) => value.toLowerCase()))],
);
const link = z.url({ protocol: /^https?$/ });
const year = z.int().min(1900);
const label = z.string().trim().min(1);
const references = z.array(z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: label,
  authors: label.optional(),
  year: year.optional(),
  url: link.optional(),
})).refine((entries) => new Set(entries.map(({ id }) => id)).size === entries.length, {
  message: "Reference IDs must be unique within a note.",
}).default([]);

const post = defineCollection({
  loader: glob({ base: "./content/posts", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    publishDate: date,
    updatedDate: date.optional(),
    category: label.transform((value) => value.toLowerCase()).optional(),
    tags,
    references,
    draft: z.boolean().default(false),
  }),
});

const publication = defineCollection({
  loader: glob({ base: "./content/publications", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string().min(1),
    authors: z.array(z.string().min(1)).min(1),
    venue: z.string().min(1),
    venueAbbreviation: label.optional(),
    year,
    // A date is optional because some citations only establish a year or month.
    date: date.optional(),
    status: z.enum(["published", "accepted", "preprint", "under-review"]),
    abstract: z.string().optional(),
    doi: z.string().regex(/^10\.\d{4,9}\/\S+$/).optional(),
    paperUrl: link.optional(),
    arxivUrl: link.optional(),
    codeUrl: link.optional(),
    bibtex: z.string().optional(),
    bibtexSource: z.enum(["publication", "arxiv"]).default("publication"),
    acceptanceRate: z.object({
      percent: z.number().min(0).max(100),
      upperPercent: z.number().min(0).max(100).optional(),
      source: link,
    }).refine(({ percent, upperPercent }) => upperPercent === undefined || upperPercent >= percent).optional(),
    coreRank: z.object({ rank: z.enum(["A*", "A", "B", "C"]), edition: label, source: link }).optional(),
    impactFactor: z.object({ value: z.number().positive(), year, source: link }).optional(),
    tags,
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

const news = defineCollection({
  loader: glob({ base: "./content/news", pattern: "**/*.md" }),
  schema: z.object({
    title: label,
    date: newsDate,
    kind: z.enum(["acceptance", "presentation", "milestone", "announcement", "professional"]),
    scheduled: z.boolean().default(false),
    links: z.array(z.object({ url: link, label })).default([]),
    url: link.optional(),
    linkLabel: label.optional(),
    draft: z.boolean().default(false),
  }).transform(({ url, linkLabel, links, ...entry }) => ({
    ...entry,
    links: url ? [{ url, label: linkLabel ?? "Details" }, ...links] : links,
  })),
});

export const collections = { post, publication, news };
