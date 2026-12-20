# Karina Rojas Salvador — portfolio

Personal site built with [Astro](https://astro.build), in English, Spanish and French,
deployed to GitHub Pages with GitHub Actions. Content will come from Notion (see `CLAUDE.md`).

## Develop

```sh
npm install
npm run dev       # http://localhost:4321/portfolio-karina/
npm run build     # output in dist/
npx astro check   # type check
```

## Deploy

Every push to `main` builds and deploys via `.github/workflows/deploy.yml`.
One-time setup: in the repo's **Settings → Pages**, set **Source** to **GitHub Actions**.

Pull requests run `.github/workflows/ci.yml` (type check and build).

## Custom domain (later)

Set `SITE_URL` and `BASE_PATH` (e.g. `https://example.com` and `/`) in the deploy
workflow's `env`, and add the domain under Settings → Pages.
