#!/usr/bin/env node
// Pulls all published site content from Notion into src/content/notion/,
// downloading every image so nothing hotlinks Notion's expiring file URLs.
//
// Runs automatically before `npm run build` (the "prebuild" script).
// Needs NOTION_TOKEN (GitHub secret in CI, .env locally).
// Without a token it keeps any existing content, or writes an empty set, so
// local design work still builds. In CI a missing token is an error.

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Client, collectAllDataSourceRows, collectPaginatedAPI } from '@notionhq/client';
import { dataSources, outDir, publicFilesDir } from '../notion.config.mjs';
import { blocksToMd, plainText } from './notion-to-md.mjs';

const LOCALES = ['en', 'es', 'fr'];
const ASSETS = path.join(outDir, 'assets');
const COLLECTIONS = ['pages', 'blog', 'photos', 'items'];

try {
  process.loadEnvFile?.('.env');
} catch {
  // no .env file; fine
}

const token = process.env.NOTION_TOKEN;

async function writeEmpty() {
  for (const c of COLLECTIONS) await mkdir(path.join(outDir, c), { recursive: true });
  await mkdir(ASSETS, { recursive: true });
  if (!existsSync(path.join(outDir, 'settings.json'))) {
    await writeFile(path.join(outDir, 'settings.json'), '[]\n');
  }
}

if (!token) {
  if (process.env.CI) {
    console.error('[notion] NOTION_TOKEN is not set. Add it as a GitHub Actions secret.');
    process.exit(1);
  }
  console.warn('[notion] NOTION_TOKEN not set: skipping sync and using existing content (if any).');
  await writeEmpty();
  process.exit(0);
}

// NOTION_API_BASE_URL is only for testing against a local mock server.
const notion = new Client({ auth: token, baseUrl: process.env.NOTION_API_BASE_URL });

// ---------- helpers ----------

const prop = (page, name) => page.properties[name];

function text(page, name) {
  const p = prop(page, name);
  if (!p) return '';
  if (p.type === 'title') return plainText(p.title).trim();
  if (p.type === 'rich_text') return plainText(p.rich_text).trim();
  if (p.type === 'url') return p.url ?? '';
  return '';
}
const select = (page, name) => prop(page, name)?.select?.name ?? '';
const multi = (page, name) => (prop(page, name)?.multi_select ?? []).map((o) => o.name);
const number = (page, name) => prop(page, name)?.number ?? 0;
const checkbox = (page, name) => Boolean(prop(page, name)?.checkbox);
const date = (page, name) => prop(page, name)?.date?.start ?? null;
const files = (page, name) =>
  (prop(page, name)?.files ?? [])
    .map((f) => (f.type === 'file' ? f.file.url : f.external?.url))
    .filter(Boolean);

const slugify = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif', 'image/svg+xml': '.svg' };

/** Download a file into `destDir`; return its file name. */
async function download(url, key, destDir) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`[notion] download failed (${res.status}) for ${key}`);
  const type = (res.headers.get('content-type') ?? '').split(';')[0];
  const ext = path.extname(new URL(url).pathname).toLowerCase() || EXT[type] || '.bin';
  const name = createHash('sha1').update(key).digest('hex').slice(0, 16) + ext;
  await mkdir(destDir, { recursive: true });
  await writeFile(path.join(destDir, name), Buffer.from(await res.arrayBuffer()));
  return name;
}

/** Download an image into the assets folder; return its path relative to `fromDir`. */
async function saveImage(url, key, fromDir) {
  const name = await download(url, key, ASSETS);
  return path.relative(fromDir, path.join(ASSETS, name)).split(path.sep).join('/');
}

async function getChildren(block) {
  return collectPaginatedAPI(notion.blocks.children.list, { block_id: block.id });
}

async function pageBody(page, fromDir) {
  const blocks = await getChildren(page);
  return blocksToMd(blocks, {
    getChildren,
    saveImage: (url, key) => saveImage(url, key, fromDir),
  });
}

async function published(dataSourceId) {
  return collectAllDataSourceRows(notion, {
    data_source_id: dataSourceId,
    filter: { property: 'Status', select: { equals: 'Published' } },
  });
}

function checkLocale(kind, page, lang) {
  if (!LOCALES.includes(lang)) {
    console.warn(`[notion] ${kind} "${text(page, 'Title')}" has no valid Language; skipped.`);
    return false;
  }
  return true;
}

async function writeMd(file, frontmatter, body) {
  await mkdir(path.dirname(file), { recursive: true });
  // JSON is valid YAML, and avoids any quoting surprises.
  const fm = Object.entries(frontmatter)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join('\n');
  await writeFile(file, `---\n${fm}\n---\n\n${body}\n`);
}

// ---------- sync each database ----------

async function syncSettings() {
  const rows = await collectAllDataSourceRows(notion, { data_source_id: dataSources.settings });
  const settings = [];
  for (const p of rows) {
    const id = text(p, 'Key');
    if (!id) continue;
    const fileUrl = files(p, 'File')[0];
    settings.push({
      id,
      group: select(p, 'Group'),
      en: text(p, 'EN'),
      es: text(p, 'ES'),
      fr: text(p, 'FR'),
      // Path under public/, e.g. "notion-files/ab12.pdf"; the site adds its base URL.
      file: fileUrl ? `notion-files/${await download(fileUrl, `${p.id}:File`, publicFilesDir)}` : null,
    });
  }
  await writeFile(path.join(outDir, 'settings.json'), JSON.stringify(settings, null, 2) + '\n');
  return settings.length;
}

async function syncPages() {
  const rows = await published(dataSources.pages);
  for (const p of rows) {
    const lang = select(p, 'Language');
    if (!checkLocale('Pages entry', p, lang)) continue;
    const page = select(p, 'Page');
    const section = select(p, 'Section');
    const order = number(p, 'Order');
    const dir = path.join(outDir, 'pages', lang);
    const image = files(p, 'Image')[0];
    await writeMd(
      path.join(dir, `${page}-${String(order).padStart(3, '0')}-${section}-${p.id.replace(/-/g, "").slice(-8)}.md`),
      {
        title: text(p, 'Title'),
        page,
        section,
        lang,
        order,
        eyebrow: text(p, 'Eyebrow'),
        subtitle: text(p, 'Subtitle'),
        image: image ? await saveImage(image, `${p.id}:Image`, dir) : null,
        imageAlt: text(p, 'Image alt text'),
        buttonLabel: text(p, 'Button label'),
        buttonLink: text(p, 'Button link'),
        button2Label: text(p, 'Button 2 label'),
        button2Link: text(p, 'Button 2 link'),
      },
      await pageBody(p, dir),
    );
  }
  return rows.length;
}

async function syncBlog() {
  const rows = await published(dataSources.blog);
  for (const p of rows) {
    const lang = select(p, 'Language');
    if (!checkLocale('Blog post', p, lang)) continue;
    const title = text(p, 'Title');
    const slug = slugify(text(p, 'Slug') || title);
    const dir = path.join(outDir, 'blog', lang);
    const cover = files(p, 'Cover')[0];
    await writeMd(
      path.join(dir, `${slug}.md`),
      {
        title,
        slug,
        lang,
        translationKey: text(p, 'Translation key') || slug,
        date: date(p, 'Date') ?? p.created_time.slice(0, 10),
        summary: text(p, 'Summary'),
        cover: cover ? await saveImage(cover, `${p.id}:Cover`, dir) : null,
        coverAlt: text(p, 'Cover alt text'),
        tags: multi(p, 'Tags'),
      },
      await pageBody(p, dir),
    );
  }
  return rows.length;
}

async function syncPhotos() {
  const rows = await published(dataSources.photos);
  for (const p of rows) {
    const lang = select(p, 'Language');
    if (!checkLocale('Photography entry', p, lang)) continue;
    const title = text(p, 'Title');
    const slug = slugify(text(p, 'Slug') || title);
    const dir = path.join(outDir, 'photos', lang);
    const alts = text(p, 'Alt text').split('\n').map((s) => s.trim());
    const urls = files(p, 'Images');
    const images = [];
    for (const [i, url] of urls.entries()) {
      images.push({ src: await saveImage(url, `${p.id}:Images:${i}`, dir), alt: alts[i] ?? '' });
    }
    await writeMd(
      path.join(dir, `${slug}.md`),
      {
        title,
        slug,
        lang,
        translationKey: text(p, 'Translation key') || slug,
        date: date(p, 'Date') ?? p.created_time.slice(0, 10),
        location: text(p, 'Location'),
        series: select(p, 'Series'),
        description: text(p, 'Description'),
        featured: checkbox(p, 'Featured'),
        images,
      },
      await pageBody(p, dir),
    );
  }
  return rows.length;
}

async function syncItems() {
  const rows = await published(dataSources.items);
  for (const p of rows) {
    const lang = select(p, 'Language');
    if (!checkLocale('Items entry', p, lang)) continue;
    const section = select(p, 'Section');
    const order = number(p, 'Order');
    const dir = path.join(outDir, 'items', lang);
    const image = files(p, 'Image')[0];
    await writeMd(
      path.join(dir, `${section}-${String(order).padStart(3, '0')}-${p.id.replace(/-/g, '').slice(-8)}.md`),
      {
        title: text(p, 'Title'),
        section,
        lang,
        order,
        group: text(p, 'Group'),
        meta: text(p, 'Meta'),
        text: text(p, 'Text'),
        link: text(p, 'Link'),
        flags: multi(p, 'Flags'),
        highlight: checkbox(p, 'Highlight'),
        image: image ? await saveImage(image, `${p.id}:Image`, dir) : null,
        imageAlt: text(p, 'Image alt text'),
      },
      '',
    );
  }
  return rows.length;
}

// ---------- run ----------

await rm(outDir, { recursive: true, force: true });
await rm(publicFilesDir, { recursive: true, force: true });
await writeEmpty();
const [settings, pages, items, blog, photos] = await Promise.all([
  syncSettings(),
  syncPages(),
  syncItems(),
  syncBlog(),
  syncPhotos(),
]);
console.log(
  `[notion] synced ${settings} settings, ${pages} page sections, ${items} items, ${blog} blog posts, ${photos} photo works.`,
);
