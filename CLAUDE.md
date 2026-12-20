# Karina Rojas Salvador — portfolio site

Professional homepage and portfolio for Karina Rojas Salvador, an anthropologist and
public health professional (environmental and occupational health, One Health,
antimicrobial resistance, science communication).

## What the site is for

- **Professional homepage**: who she is, CV highlights, research and projects, contact.
- **Blog**: her opinions and essays.
- **Photography**: a showcase of her photographic work.

## Key decisions

| Topic | Decision |
|---|---|
| Framework | **Astro** (static output) |
| Languages | **English, Spanish and French** are all required. Use Astro's built-in i18n routing (`/en/`, `/es/`, `/fr/`). Every page and UI string must exist in all three. |
| Content source | **Notion, for everything.** Karina must be able to edit *all* site content from Notion: the homepage (hero, intro, highlights), about/CV, projects, contact details, navigation labels and other UI text, plus blog posts and photo work. The site pulls it at build time. She should never need to touch the repo. Code holds layout and styling only; no hardcoded copy. |
| Hosting | **GitHub Pages** for now. A custom domain may be added later, so keep `site`/`base` in `astro.config` easy to change. |
| CI/CD | **GitHub Actions**: build and deploy to Pages on push to `main`, plus a way to rebuild when Notion content changes (scheduled and/or manual trigger). |
| Repo | [hporro/portfolio-karina](https://github.com/hporro/portfolio-karina), public. Live at https://hporro.github.io/portfolio-karina/ (Pages source: GitHub Actions). |
| Design | The mockup (`Karina Rojas Salvador website mockup.html`, in the project files) is a **starting idea, not a spec**. Only change the design direction when explicitly asked. |

## Content model (Notion)

All content lives under one Notion page, **"Karina's website"** (in hporro's workspace,
shared with Karina), with five databases. Property names below are exact; the code
depends on them. Translations are separate entries: same **Translation key**,
different **Language**. Only `Status = Published` entries are built.

- **Pages**: homepage sections, one entry per section per language. `Title` (heading),
  `Page` (home), `Section` (hero/stats/about/skills/projects/leadership/fieldwork/
  photography/outputs/blog/contact; picks the component in `src/components/sections/`),
  `Language` (en/es/fr), `Order` (position on the page), `Status`, `Eyebrow` (small label),
  `Subtitle` (lead paragraph), `Image`, `Image alt text`, `Button label`/`Button link`,
  `Button 2 label`/`Button 2 link`. Page body = longer text (used by "about").
  Links: `#anchor`, full URL, `mailto:`, or a path like `blog/` (made relative to the
  current language). Hero button 2 falls back to the `site.cv` file.
- **Items**: repeated things inside sections, one entry per item per language. `Title`,
  `Section` (stats/skills/languages/training/projects/leadership/fieldwork/film/outputs),
  `Group` (project thread heading), `Meta` (small line), `Text` (skills: one per line),
  `Link`, `Flags` (pe/ec/be/es/fr/gb/br; SVGs in `src/assets/flags/`), `Highlight`
  (current place in the timeline), `Image`, `Image alt text`, `Language`, `Order`, `Status`.
- **Site settings**: UI strings and settings. `Key` (title, e.g. `nav.home`; the code
  looks these up, never rename), `Group`, `EN`, `ES`, `FR`, `Notes`, `File` (downloaded
  to `public/notion-files/`; used by `site.avatar` and `site.cv`). Keys used: site.title,
  site.tagline, site.description, site.avatar, site.cv, social.email, social.linkedin,
  nav.* (home, about, projects, leadership, fieldwork, photography, writing, blog,
  contact, language, skip, menu), link.email, link.linkedin, button.read_post,
  button.view_series, button.watch_film, button.back_home, label.featured_film,
  label.min_read, label.languages, label.training, label.no_posts, label.no_photos,
  notice.translation_missing, footer.copyright.
- **Blog**: `Title`, `Slug`, `Language`, `Translation key`, `Date`, `Status`, `Summary`,
  `Cover` (files), `Cover alt text`, `Tags` (multi-select). Page body = post.
- **Photography**: `Title`, `Slug`, `Language`, `Translation key`, `Date`, `Location`,
  `Series` (select), `Status`, `Images` (files; first is cover), `Alt text` (one line per
  image, same order), `Description`, `Featured` (checkbox: show on homepage).
  Page body = story.

Notes:
- Notion file URLs expire, so images must be downloaded into the build at build time,
  never hotlinked.
- A missing translation falls back to another language's version with the
  `notice.translation_missing` string, rather than 404.
- Adding a new section type or settings key needs a matching code change; adding
  entries of existing types does not.

## How Notion content reaches the site

- `scripts/sync-notion.mjs` runs before every build (`prebuild`/`predev`). It reads the
  four Notion data sources listed in `notion.config.mjs`, writes Markdown/JSON to
  `src/content/notion/` (git-ignored) and downloads every image into
  `src/content/notion/assets/`, so Astro optimises them and nothing hotlinks Notion.
- `scripts/notion-to-md.mjs` converts Notion blocks to Markdown (unit-tested, `npm test`).
- `src/content.config.ts` defines the `pages`, `items`, `blog`, `photos` and `settings`
  collections; `src/lib/content.ts` has the query helpers (incl. translation fallback).
- Site structure: `/[lang]/` (single-page homepage with sticky sidebar nav, as in the
  mockup; under 900px it becomes a sticky top bar with a collapsible menu), `/[lang]/blog/`, `/[lang]/blog/[slug]/`, `/[lang]/photography/`,
  `/[lang]/photography/[slug]/`. Styles: `src/styles/global.css` + scoped component styles.
- `src/i18n/t.ts` gives `useTranslations(lang)` -> `t('nav.home')` for Site settings
  labels; it falls back to English, then to the key itself.
- Rebuilds: on push to `main`, hourly schedule, the manual "Run workflow" button, and
  `repository_dispatch` with event type `notion-update`.
- **Publish from Notion (free plan)**: the "Karina's website" page links to the
  Cloudflare Worker in `notion-hook/` as `https://<worker>/#key=<HOOK_SECRET>`. The worker
  serves a bilingual page with live deploy status and a "Publish now" button, which POSTs
  with header `X-Publish-Secret`; the worker then runs the deploy workflow via
  `workflow_dispatch`. Its GitHub token is fine-grained with only Actions read/write on
  this repo. Heinich doesn't want a paid Notion plan, so no Notion webhook buttons.
  Setup steps: `notion-hook/README.md`.
- Without `NOTION_TOKEN` locally the sync is skipped (empty or previous content). In CI a
  missing token fails the build on purpose.

## Secrets

`NOTION_TOKEN` is secret: a read-only Notion internal integration token, stored as
a GitHub Actions secret and in a local, git-ignored `.env`. Never commit it. The publish
worker's `GITHUB_TOKEN` and `HOOK_SECRET` live only as Cloudflare Worker secrets. The data
source IDs in `notion.config.mjs` are not secret on their own. The integration must be
connected to the "Karina's website" page in Notion to see the databases.

## Working conventions

- Keep content (Notion) separate from presentation (Astro components). If a piece of
  text or an image shows on the site, it should come from Notion.
- Static, fast and accessible: semantic HTML, alt text on every photo, good contrast.
- Update this file when a decision above changes.
