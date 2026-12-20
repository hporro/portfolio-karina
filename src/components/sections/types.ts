import type { CollectionEntry } from 'astro:content';
import type { Locale } from '../../i18n/config';
import type { Translate } from '../../i18n/t';

export interface SectionProps {
  section: CollectionEntry<'pages'>;
  lang: Locale;
  t: Translate;
}
