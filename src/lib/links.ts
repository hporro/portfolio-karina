import { getRelativeLocaleUrl } from 'astro:i18n';
import type { Locale } from '../i18n/config';

/** URL of a file in public/, honouring the site's base path. */
export function assetUrl(path: string) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${path.replace(/^\//, '')}`;
}

/**
 * Turns a link typed in Notion into a working URL:
 * - full URLs, mailto:, tel: and #anchors are kept as they are;
 * - "/path" is relative to the site root;
 * - anything else ("blog/") is relative to the current language, e.g. /es/blog/.
 */
export function resolveLink(link: string, lang: Locale) {
  if (!link) return '';
  if (/^([a-z]+:|#)/i.test(link)) return link;
  if (link.startsWith('/')) return assetUrl(link);
  return getRelativeLocaleUrl(lang, link);
}

/** Link to a section of the homepage, e.g. homeAnchor('es', 'blog') -> /es/#blog */
export function homeAnchor(lang: Locale, id: string) {
  return `${getRelativeLocaleUrl(lang)}#${id}`;
}
