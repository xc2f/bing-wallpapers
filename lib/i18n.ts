import { defaultLocale, locales, localeCookieName, type Locale } from "@/lib/i18n-locales";

export { defaultLocale, locales, localeCookieName, type Locale };
export {
  dictionaries,
  getDictionary,
  getNotFoundCopyByLocale,
  type Dictionary,
  type NotFoundCopy,
} from "@/lib/dictionaries";

export const localeLabels: Record<Locale, string> = {
  en: "EN",
  zh: "中文",
  es: "ES",
  fr: "FR",
  de: "DE",
  ja: "日本語",
  ko: "KO",
};

export const htmlLangMap: Record<Locale, string> = {
  en: "en",
  zh: "zh-CN",
  es: "es",
  fr: "fr",
  de: "de",
  ja: "ja",
  ko: "ko",
};

const intlLocaleMap: Record<Locale, string> = {
  en: "en-US",
  zh: "zh-CN",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  ja: "ja-JP",
  ko: "ko-KR",
};

export function isValidLocale(locale: string): locale is Locale {
  return locales.includes(locale as Locale);
}

export function getLocaleFromParam(locale?: string): Locale {
  return locale && isValidLocale(locale) ? locale : defaultLocale;
}

export function detectLocaleFromAcceptLanguage(header?: string | null): Locale {
  if (!header) return defaultLocale;

  const languages = header
    .split(",")
    .map((part) => {
      const [tagPart, ...params] = part.trim().toLowerCase().split(";");
      const qParam = params.find((param) => param.trim().startsWith("q="));
      const parsedQ = qParam ? Number(qParam.trim().slice(2)) : 1;

      return {
        tag: tagPart,
        q: Number.isFinite(parsedQ) ? parsedQ : 0,
      };
    })
    .filter(Boolean);

  languages.sort((left, right) => right.q - left.q);

  for (const { tag } of languages) {
    if (tag.startsWith("zh")) return "zh";
    if (tag.startsWith("es")) return "es";
    if (tag.startsWith("fr")) return "fr";
    if (tag.startsWith("de")) return "de";
    if (tag.startsWith("ja")) return "ja";
    if (tag.startsWith("ko")) return "ko";
    if (tag.startsWith("en")) return "en";
  }

  return defaultLocale;
}

export function localizePath(locale: Locale, path = "") {
  return `/${locale}${path}`;
}

// Intl constructors are expensive; share one formatter per language and style.
const monthFormatters = new Map<Locale, Intl.DateTimeFormat>();
const archiveDateFormatters = new Map<Locale, Intl.DateTimeFormat>();

export function formatMonthLabel(locale: Locale, month: string) {
  if (locale === "zh") return `${Number(month)}月`;
  if (locale === "ja") return `${Number(month)}月`;
  if (locale === "ko") return `${Number(month)}월`;

  let formatter = monthFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(intlLocaleMap[locale], { month: "long" });
    monthFormatters.set(locale, formatter);
  }
  return formatter.format(new Date(`2000-${month}-01`));
}

export function formatArchiveDate(locale: Locale, ssd?: string, fallback?: string) {
  if (!ssd) {
    return fallback ?? "";
  }

  const match = ssd.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!match) {
    return fallback ?? ssd;
  }

  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

  let formatter = archiveDateFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(intlLocaleMap[locale], {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    });
    archiveDateFormatters.set(locale, formatter);
  }
  return formatter.format(date);
}
