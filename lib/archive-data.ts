import data from "@/db/media_contents.json";
import { normalizeArchiveMapLocation, parseBingMapLocation, type MapLocation } from "@/lib/bing-map-location";
import type { Locale } from "@/lib/i18n";
import type { WallpaperItem } from "@/lib/archive";

interface WallpaperArchive {
  schemaVersion: 2;
  defaultLocale: Locale;
  fallbackLocale: Locale;
  mediaContents: Record<Locale, WallpaperItem[]>;
}

const wallpaperArchive = data as WallpaperArchive;
let knownArchiveIds: Set<string> | undefined;
let mapLocationsByImage: Map<string, { location: MapLocation; title?: string }> | undefined;

function getLocalMapLocation(wallpaper: WallpaperItem) {
  return normalizeArchiveMapLocation(wallpaper.MapLocation) ?? wallpaper.mapLocation ??
    parseBingMapLocation(wallpaper.ImageContent?.MapLink?.Url);
}

export function getLocaleWallpapersRaw(locale: Locale): WallpaperItem[] {
  return wallpaperArchive.mediaContents[locale] ?? [];
}

export function getLocaleSelectedSsds(_locale: Locale): string[] | undefined {
  void _locale;
  return undefined;
}

export function getKnownArchiveIds(): Set<string> {
  knownArchiveIds ??= new Set(
    Object.values(wallpaperArchive.mediaContents).flatMap((items) => items.map((item) => item.Ssd)),
  );
  return knownArchiveIds;
}

export function getFallbackMapLocation(imageId: string) {
  if (!mapLocationsByImage) {
    mapLocationsByImage = new Map();
    for (const items of Object.values(wallpaperArchive.mediaContents)) {
      for (const item of items) {
        if (!item.imageId || mapLocationsByImage.has(item.imageId)) continue;
        const location = getLocalMapLocation(item);
        if (location) mapLocationsByImage.set(item.imageId, { location, title: item.ImageContent?.Title });
      }
    }
  }
  return mapLocationsByImage.get(imageId);
}
