export const locales = ["en", "zh", "es", "fr", "de", "ja", "ko"] as const;
export const defaultLocale = "en";
export const localeCookieName = "preferred-locale";

export type Locale = (typeof locales)[number];
