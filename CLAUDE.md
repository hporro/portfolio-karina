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

## Content standards (to be finalised)

All content needs a standard format in Notion so it maps cleanly to Astro content
collections. Each Notion database entry should carry at least:

- **Site pages and sections** (homepage, about/CV, contact, etc.): page or section key,
  language, ordered blocks or fields (heading, body, image, links), status.
- **Site settings and UI strings**: key, value in en/es/fr (e.g. nav labels, footer,
  social links, SEO title and description).

- **Blog post**: title, slug, language (en/es/fr), translation key (links the same post
  across languages), publish date, status (draft/published), summary, cover image, tags.
- **Photo work**: title, slug, language, translation key, date, location, series or
  collection, images, caption/description, status.

Notes:
- Only `published` entries are built.
- Notion file URLs expire, so images must be downloaded into the build at build time,
  never hotlinked.
- A missing translation should fall back gracefully (e.g. show the post in its
  original language with a notice) rather than 404.

## Secrets

The Notion integration token and database IDs live in GitHub Actions secrets (and a
local `.env` that is git-ignored). Never commit them.

## Working conventions

- Keep content (Notion) separate from presentation (Astro components). If a piece of
  text or an image shows on the site, it should come from Notion.
- Static, fast and accessible: semantic HTML, alt text on every photo, good contrast.
- Update this file when a decision above changes.
