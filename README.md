# Karina Rojas Salvador — portfolio

Personal site built with [Astro](https://astro.build), in English, Spanish and French,
deployed to GitHub Pages with GitHub Actions. Content will come from Notion (see `CLAUDE.md`).

## Develop

```sh
npm install
cp .env.example .env   # then paste your NOTION_TOKEN
npm run dev       # syncs Notion, then http://localhost:4321/portfolio-karina/
npm run build     # syncs Notion, then builds to dist/
npm run sync      # only pull content from Notion
npm test          # unit tests for the Notion -> Markdown converter
npx astro check   # type check
```

Content comes from the "Karina's website" page in Notion; see `CLAUDE.md` for the
content model. To publish Notion edits immediately, use **Actions → Deploy to GitHub
Pages → Run workflow**; otherwise the site rebuilds every hour.

## Deploy

Every push to `main` builds and deploys via `.github/workflows/deploy.yml`.
One-time setup: in the repo's **Settings → Pages**, set **Source** to **GitHub Actions**,
and add the `NOTION_TOKEN` repository secret (Settings → Secrets and variables → Actions).

Pull requests run `.github/workflows/ci.yml` (type check and build).

## Custom domain (later)

Set `SITE_URL` and `BASE_PATH` (e.g. `https://example.com` and `/`) in the deploy
workflow's `env`, and add the domain under Settings → Pages.

## Credits

Country flags in `src/assets/flags/` are from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
Fonts: Inter and Newsreader via Fontsource (SIL Open Font License).
