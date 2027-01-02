import type { MetadataRoute } from "next";
import { getAllWallpapers, getDateParts, toAbsoluteUrl } from "@/lib/archive";
import { locales, localizePath } from "@/lib/i18n";
import { languageAlternates, siteUrl } from "@/lib/seo";

function archiveIsoDate(ssd?: string) {
  if (!ssd) return undefined;
  const parts = getDateParts(ssd);
  return parts ? `${parts.year}-${parts.month}-${parts.day}` : undefined;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths = ["", "/earth"] as const;
  const staticAlternates = Object.fromEntries(
    staticPaths.map((path) => [path, languageAlternates(path)]),
  ) as Record<(typeof staticPaths)[number], ReturnType<typeof languageAlternates>>;
  const detailAlternatesByDate = new Map<string, ReturnType<typeof languageAlternates>>();

  return locales.flatMap((locale) => {
    const wallpapers = getAllWallpapers(locale);
    const latestModified = archiveIsoDate(wallpapers[0]?.Ssd);

    return [
      ...staticPaths.map((path) => ({
        url: siteUrl(localizePath(locale, path)),
        ...(latestModified ? { lastModified: latestModified } : {}),
        alternates: { languages: staticAlternates[path] },
      })),
      ...wallpapers.map((wallpaper) => {
        const path = `/wallpaper/${wallpaper.Ssd}`;
        const dateKey = /^\d{8}(?:_|$)/.test(wallpaper.Ssd) ? wallpaper.Ssd.slice(0, 8) : wallpaper.Ssd;
        let languages = detailAlternatesByDate.get(dateKey);
        if (!languages) {
          languages = languageAlternates(path);
          detailAlternatesByDate.set(dateKey, languages);
        }
        const image = toAbsoluteUrl(wallpaper.ImageContent?.Image?.Url);
        const lastModified = archiveIsoDate(wallpaper.Ssd);
        return {
          url: siteUrl(localizePath(locale, path)),
          ...(lastModified ? { lastModified } : {}),
          alternates: { languages },
          ...(image ? { images: [image] } : {}),
        };
      }),
    ];
  });
}
