import { getCollection } from 'astro:content';
import { assetUrl } from '../lib/links';
import type { Locale } from './config';

type Row = Record<Locale, string> & { file: string | null };
let cache: Map<string, Row> | undefined;

/** Load all "Site settings" rows from Notion once per build. */
async function load() {
  if (!cache) {
    const entries = await getCollection('settings');
    cache = new Map(entries.map((e) => [e.id, { en: e.data.en, es: e.data.es, fr: e.data.fr, file: e.data.file }]));
  }
  return cache;
}

/**
 * Returns helpers for one language:
 *   t('nav.home')      -> label text (falls back to English, then to the key itself)
 *   t.has('site.cv')   -> whether the key exists with any text
 *   t.file('site.cv')  -> URL of the file attached to the setting, or null
 */
export async function useTranslations(lang: Locale) {
  const rows = await load();
  const t = (key: string) => {
    const row = rows.get(key);
    return row?.[lang] || row?.en || key;
  };
  t.has = (key: string) => Boolean(rows.get(key)?.[lang] || rows.get(key)?.en);
  t.file = (key: string) => {
    const file = rows.get(key)?.file;
    return file ? assetUrl(file) : null;
  };
  return t;
}

export type Translate = Awaited<ReturnType<typeof useTranslations>>;
