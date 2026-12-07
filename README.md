# Shyam Sundar’s academic website

A static academic portfolio and technical blog adapted from Astro Cactus. The editorial theme draws on CoCHI’s paper palette, typography, compact header, and light and dark modes. Clifford Chen’s site informed the personal publishing structure.

## Local development

Use Node.js 24, as specified in `.nvmrc`, and npm.

```sh
npm ci
npm run dev
```

Open `http://localhost:4321/`. The development-only [article fixture](http://localhost:4321/notes/layout-check/) demonstrates the reading layout, KaTeX, code, figures, and footnotes.

```sh
npm run check
npm run build
npm run preview
```

The production build writes to `dist/` and generates the Pagefind index. Search is available in preview. Draft notes stay out of the production routes, the homepage, tag and category archives, RSS, sitemap, and search. Under-review publications are excluded from production.

## Where to edit

| Path | Content |
| --- | --- |
| `content/profile.ts` | Name, photograph, biography, research directions, links, and CV summary |
| `src/site.config.ts` | Site description, navigation, and code highlighting |
| `src/styles/global.css` | Theme tokens, typography, responsive layout, and shared styles |
| `src/components/` and `src/layouts/` | Shared page presentation, article rendering, and search |
| `src/content.config.ts` | TypeScript schemas for publications, notes, and news |
| `content/publications/` | Publication records and verified metadata |
| `content/posts/` | Notes in Markdown or MDX |
| `content/news/` | Dated, verified academic updates |
| `src/pages/` | Static routes and RSS |
| `public/` | Public assets, social preview, favicon, and license notices |

## Authoring

Create a draft with one of these commands, using a lowercase, hyphenated slug of your choice.

```sh
npm run new -- note my-note
npm run new -- note my-mdx-note --mdx
npm run new -- publication paper-slug
npm run new -- news update-slug
```

Fill in the generated frontmatter and preview the entry locally. Set `draft: false` or remove the field when it is ready to publish. For a publication, set its status to reflect the actual record. The site uses the note filename as its URL, so keep it stable once published.

A note requires `title`, `description`, and `publishDate` (YYYY-MM-DD). Optional fields include `category`, `tags`, `updatedDate`, `references`, and `draft`. Use a category for a broad group and tags for subjects that cut across groups. The Notes index discovers categories, tags, and years automatically. The ten newest entries appear on the index and the year archives include every public entry.

The article layout estimates reading time from the source prose and builds the table of contents from level-two through level-four headings. Use `[^key]` followed by `[^key]: Footnote text` for linked footnotes. Use `$...$` for inline math and `$$` fences for display math. Give fenced code blocks a language for highlighting and optionally add `title="filename"` after the language. Wide equations and tables can be scrolled with a keyboard.

Add bibliography entries in a note’s `references` frontmatter. Each entry has an `id` and `title`, with optional `authors`, `year`, and `url`. Link to an entry in Markdown using `[citation](#ref-your-id)`.

MDX can import the shared `Figure.astro` and `MathStatement.astro` components. For example:

```mdx
import MathStatement from "@/components/blog/MathStatement.astro";

<MathStatement kind="theorem" title="Optional name">
  <p>Statement text.</p>
</MathStatement>
```

The same component supports `definition`, `theorem`, `lemma`, `proposition`, `proof`, and `remark`. A Markdown note can use a raw HTML block with `class="math-statement"`, a `data-kind` value, and a `math-statement-label` paragraph for the label.

Use `Figure` with `caption` or a named `caption` slot and an optional `id` for cross-references. Provide alternative text on images inside the figure. Use `Disclosure` for an expandable explanation and `Tabs` with `Tab` for alternatives such as two implementations. Their content remains readable with JavaScript disabled.

```mdx
import Disclosure from "@/components/blog/Disclosure.astro";
import Tabs from "@/components/blog/Tabs.astro";
import Tab from "@/components/blog/Tab.astro";

<Disclosure summary="Show derivation">
  <p>Derivation goes here.</p>
</Disclosure>

<Tabs label="Implementations">
  <Tab label="Python"><p>Python example goes here.</p></Tab>
  <Tab label="TypeScript"><p>TypeScript example goes here.</p></Tab>
</Tabs>
```

A publication needs a title, authors, venue, year, and status. Optional metadata includes venue abbreviation, metric sources, DOI, links, an abstract summary, BibTeX, and tags. Label rankings with their edition and impact factors with their reporting year. Set `bibtexSource: arxiv` for citations of arXiv preprints. Set `featured: true` for homepage selection. The CV draws its publication list from the same collection.

For news, supply a title, date, and kind. Use the date of the event or update. Write scheduled events as such until they take place. The homepage hides News and Recent Notes when their public collections are empty.

## Public assets and privacy

- Set `profile.contact.email` in `content/profile.ts` only to an address approved for public use.
- For a professional portrait, place the approved image in `public/images/` and set `profile.photo` with its relative `path`, descriptive `alt`, intrinsic `width`, and `height`. Remove unnecessary embedded metadata before adding the image.
- The CV page downloads a PDF of the public CV summary. To update the download, copy a PDF reviewed for public distribution to `public/cv/shyam-sundar-cv.pdf`. The build uses only the file named by `profile.cv.pdfPath` in `content/profile.ts`.
- Keep private CVs, anonymous submissions, experimental outputs, credentials, and reference documents outside public content. Files ignored by Git can still be published if placed under `public/`. Before making a repository public, inspect both the files staged for Git and any existing history. `review/` is for local screenshots and verification artifacts.

## GitHub Pages

Choose the professional organization or custom domain before configuring Pages. The workflow stays manual and requires an explicit `SITE_URL` repository variable. The local preview fallback uses the reserved `https://portfolio.example` origin.

Pull requests run build checks for both a root deployment and a repository subpath.

1. After repository approval, put the project in the intended repository. For an organization homepage at the root, use its `ORGANIZATION.github.io` repository. For an organization project site, use the chosen repository name.
2. Under **Settings → Pages**, choose **GitHub Actions** as the source. If using a custom domain, configure it there and complete GitHub’s DNS and domain verification steps.
3. Under **Settings → Secrets and variables → Actions → Variables**, set `SITE_URL` to the approved HTTPS origin, with no repository path. Set `BASE_PATH` to `/` for a root deployment or a repository served directly under its custom domain. Set it to `/REPOSITORY` for a repository-subpath deployment. A project that inherits an organization-level custom domain can still have a repository subpath.
4. Run **Actions → Deploy GitHub Pages → Run workflow**. It checks and builds the site, generates search, and uploads `dist/`. Check the public link reported by the workflow after deployment.

To test either configuration locally in PowerShell:

```powershell
$env:SITE_URL = 'https://portfolio.example'
$env:BASE_PATH = '/portfolio'
npm run build
npm run preview
```

Keep the same environment variables for preview, and open the configured subpath. Use `BASE_PATH = '/'` for the root. [Astro’s GitHub Pages guide](https://docs.astro.build/en/guides/deploy/github/) · [GitHub’s custom-domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site)

## Theme and attribution

In light mode, muted text uses `#61636A`, small vermilion text uses `#AB321F`, and teal text uses `#086A5C` for WCAG AA text contrast on the shared surfaces. The original vermilion remains on the large italic hero text. Interactive controls use a stronger border than decorative rules. Dark mode retains the requested palette. The theme toggle remembers an explicit choice and otherwise follows the system theme.

- [Astro Cactus](https://github.com/chrismwilliams/astro-theme-cactus) at commit `a6f7485` supplied the Astro shell, theme and search patterns, table of contents logic, and Expressive Code integration. Chris Williams’s MIT notice is in `LICENSE`.
- [CoCHI](https://aisuko.github.io/confix/) informed the theme. Its [source](https://github.com/Aisuko/confix/tree/main/docs) is MIT licensed.
- [Clifford Chen](https://cliffordchen.org/) informed the organization of personal and technical content.
- Fraunces, Inter, and JetBrains Mono are self-hosted from Fontsource under the SIL Open Font License. Font and upstream project notices are in `public/licenses/`.
