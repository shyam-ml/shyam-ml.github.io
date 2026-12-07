import { existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [kind, slug, option, ...extra] = process.argv.slice(2);
const usage = "Usage: npm run new -- <note|publication|news> <slug> [--mdx]";
const folders = { note: "posts", publication: "publications", news: "news" };
const windowsDeviceName = /^(?:aux|con|nul|prn|com[1-9]|lpt[1-9])$/i;

if (!Object.hasOwn(folders, kind) || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    windowsDeviceName.test(slug) || extra.length || (option && !(kind === "note" && option === "--mdx"))) {
  console.error(usage);
  process.exit(1);
}

const now = new Date();
const twoDigits = (number) => String(number).padStart(2, "0");
const date = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
const title = JSON.stringify(slug[0].toUpperCase() + slug.slice(1).replaceAll("-", " "));
const fields = {
  note: [
    "description: TODO",
    `publishDate: ${date}`,
    "# category: research",
    "tags: []",
  ],
  publication: [
    'authors: ["TODO"]',
    "venue: TODO",
    `year: ${now.getFullYear()}`,
    "status: under-review",
  ],
  news: [
    `date: ${date}`,
    "kind: announcement",
  ],
};

const stem = new URL(`../content/${folders[kind]}/${slug}`, import.meta.url);
const destination = new URL(`${stem.href}${option === "--mdx" ? ".mdx" : ".md"}`);
if (kind === "note" && [".md", ".mdx"].some((extension) => existsSync(new URL(stem.href + extension)))) {
  console.error("A note with that slug already exists.");
  process.exit(1);
}

const contents = ["---", `title: ${title}`, ...fields[kind], "draft: true", "---", "", ""].join("\n");
try {
  writeFileSync(destination, contents, { flag: "wx" });
  console.log(fileURLToPath(destination));
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.error("An entry with that slug already exists.");
  process.exitCode = 1;
}
