import { getCollection, type CollectionEntry } from 'astro:content';
import { defaultLocale, locales, type Locale } from '../i18n/config';

const byOrder = <T extends { data: { order: number } }>(a: T, b: T) => a.data.order - b.data.order;

/** Homepage sections for a language, in Notion "Order". */
export async function getSections(lang: Locale, page = 'home') {
  return (await getCollection('pages', (e) => e.data.page === page && e.data.lang === lang)).sort(byOrder);
}

/** Items of one homepage section (cards, chips, timeline...) for a language. */
export async function getItems(lang: Locale, section: string) {
  return (await getCollection('items', (e) => e.data.section === section && e.data.lang === lang)).sort(byOrder);
}

type Localizable = 'blog' | 'photos';
export type Localized<C extends Localizable> = {
  entry: CollectionEntry<C>;
  /** True when the entry is shown in another language because no translation exists. */
  fallback: boolean;
};

/**
 * One entry per translation key for `lang`: the entry in that language when it exists,
 * otherwise the same piece in another language (default language first), marked as fallback.
 * Sorted newest first.
 */
export async function getLocalized<C extends Localizable>(collection: C, lang: Locale): Promise<Localized<C>[]> {
  const all = (await getCollection(collection)) as CollectionEntry<C>[];
  const preference = [lang, defaultLocale, ...locales.filter((l) => l !== lang && l !== defaultLocale)];
  const byKey = new Map<string, CollectionEntry<C>[]>();
  for (const entry of all) {
    const key = entry.data.translationKey;
    byKey.set(key, [...(byKey.get(key) ?? []), entry]);
  }
  const result: Localized<C>[] = [];
  for (const entries of byKey.values()) {
    const entry = preference.map((l) => entries.find((e) => e.data.lang === l)).find(Boolean)!;
    result.push({ entry, fallback: entry.data.lang !== lang });
  }
  return result.sort((a, b) => b.entry.data.date.getTime() - a.entry.data.date.getTime());
}

/** Estimated reading time in minutes for a Markdown body. */
export function readingMinutes(body = '') {
  const words = body.replace(/[#>*_`![\]()-]/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/** Formats a date in the page language, e.g. "12 March 2026". */
export function formatDate(date: Date, lang: Locale) {
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}
