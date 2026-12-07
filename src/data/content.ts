import { getCollection } from "astro:content";
import { sitePath } from "@/utils/paths";

export async function getAllPosts({ includeDrafts = import.meta.env.DEV } = {}) {
  const posts = await getCollection("post", ({ data }) => includeDrafts || !data.draft);
  return posts.sort((a, b) => +b.data.publishDate - +a.data.publishDate || a.id.localeCompare(b.id));
}

export async function getPublications({ includeDrafts = import.meta.env.DEV } = {}) {
  const publications = await getCollection("publication", ({ data }) =>
    includeDrafts || (!data.draft && data.status !== "under-review"),
  );
  return publications.sort((a, b) =>
    b.data.year - a.data.year ||
    (b.data.date?.getTime() ?? 0) - (a.data.date?.getTime() ?? 0) ||
    a.data.title.localeCompare(b.data.title),
  );
}

export async function getNews() {
  const news = await getCollection("news", ({ data }) => !data.draft);
  return news.sort((a, b) => b.data.date.localeCompare(a.data.date) || a.id.localeCompare(b.id));
}

export function postPath(id: string) {
  return sitePath(`notes/${id}/`);
}

export function topicSegment(topic: string) {
  // Keep labels such as C++ and AI/ML distinct in a filesystem-safe route segment.
  const segment = encodeURIComponent(topic)
    .replaceAll(".", "%2E")
    .replaceAll("*", "%2A")
    .replaceAll("~", "%7E")
    .replaceAll("%", "~");
  const windowsDeviceName = /^(?:aux|con|nul|prn|com[1-9]|lpt[1-9])$/i;
  return windowsDeviceName.test(segment) ? `~${segment}` : segment;
}

export const noteTopics = ["categories", "tags", "archives"] as const;
export type NoteTopic = (typeof noteTopics)[number];

export const noteTopicLabels: Record<NoteTopic, string> = {
  categories: "Categories",
  tags: "Tags",
  archives: "Years",
};

export function groupNotes(posts: Awaited<ReturnType<typeof getAllPosts>>) {
  const groups = {
    categories: new Map<string, typeof posts>(),
    tags: new Map<string, typeof posts>(),
    archives: new Map<string, typeof posts>(),
  };
  for (const post of posts) {
    const { data } = post;
    const labels = {
      categories: data.category ? [data.category] : [],
      tags: data.tags,
      archives: [String(data.publishDate.getUTCFullYear())],
    };
    for (const section of noteTopics) {
      for (const label of labels[section]) {
        const entries = groups[section].get(label) ?? [];
        entries.push(post);
        groups[section].set(label, entries);
      }
    }
  }
  return groups;
}

export function topicPath(section: NoteTopic, topic: string) {
  return sitePath(`${section}/${topicSegment(topic)}/`);
}
