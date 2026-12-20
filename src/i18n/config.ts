export const locales = ['en', 'es', 'fr'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export const localeNames: Record<Locale, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
};

// Temporary placeholder strings. These move to the Notion "Site settings"
// database in step 3; code should not hold site copy long-term.
export const placeholder: Record<Locale, { title: string; tagline: string; soon: string }> = {
  en: {
    title: 'Karina Rojas Salvador',
    tagline: 'Anthropologist and public health professional',
    soon: 'New website coming soon.',
  },
  es: {
    title: 'Karina Rojas Salvador',
    tagline: 'Antropóloga y profesional de salud pública',
    soon: 'Nuevo sitio web muy pronto.',
  },
  fr: {
    title: 'Karina Rojas Salvador',
    tagline: 'Anthropologue et professionnelle de santé publique',
    soon: 'Nouveau site web bientôt disponible.',
  },
};
