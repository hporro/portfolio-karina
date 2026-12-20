// Content collections fed by scripts/sync-notion.mjs (Notion -> src/content/notion).
// Field names match the Notion databases described in CLAUDE.md.
import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const base = './src/content/notion';
const lang = z.enum(['en', 'es', 'fr']);

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: `${base}/pages` }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      page: z.string(),
      section: z.string(),
      lang,
      order: z.number(),
      eyebrow: z.string().default(''),
      subtitle: z.string().default(''),
      image: image().nullable().default(null),
      imageAlt: z.string().default(''),
      buttonLabel: z.string().default(''),
      buttonLink: z.string().default(''),
      button2Label: z.string().default(''),
      button2Link: z.string().default(''),
    }),
});

const items = defineCollection({
  loader: glob({ pattern: '**/*.md', base: `${base}/items` }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      section: z.string(),
      lang,
      order: z.number(),
      group: z.string().default(''),
      meta: z.string().default(''),
      text: z.string().default(''),
      link: z.string().default(''),
      flags: z.array(z.string()).default([]),
      highlight: z.boolean().default(false),
      image: image().nullable().default(null),
      imageAlt: z.string().default(''),
    }),
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: `${base}/blog` }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      slug: z.string(),
      lang,
      translationKey: z.string(),
      date: z.coerce.date(),
      summary: z.string().default(''),
      cover: image().nullable().default(null),
      coverAlt: z.string().default(''),
      tags: z.array(z.string()).default([]),
    }),
});

const photos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: `${base}/photos` }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      slug: z.string(),
      lang,
      translationKey: z.string(),
      date: z.coerce.date(),
      location: z.string().default(''),
      series: z.string().default(''),
      description: z.string().default(''),
      featured: z.boolean().default(false),
      images: z.array(z.object({ src: image(), alt: z.string().default('') })).default([]),
    }),
});

const settings = defineCollection({
  loader: file(`${base}/settings.json`),
  schema: z.object({
    group: z.string().default(''),
    en: z.string().default(''),
    es: z.string().default(''),
    fr: z.string().default(''),
    file: z.string().nullable().default(null),
  }),
});

export const collections = { pages, items, blog, photos, settings };
