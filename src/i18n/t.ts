import { getCollection } from 'astro:content';
import type { Locale } from './config';

let cache: Map<string, Record<Locale, string>> | undefined;

/** Load all "Site settings" labels from Notion once per build. */
async function load() {
  if (!cache) {
    const entries = await getCollection('settings');
    cache = new Map(entries.map((e) => [e.id, { en: e.data.en, es: e.data.es, fr: e.data.fr }]));
  }
  return cache;
}

/**
 * Returns a translator for one language: t('nav.home').
 * Falls back to English, then to the key itself, so a missing label is visible but never breaks the build.
 */
export async function useTranslations(lang: Locale) {
  const labels = await load();
  return (key: string) => {
    const row = labels.get(key);
    return row?.[lang] || row?.en || key;
  };
}
