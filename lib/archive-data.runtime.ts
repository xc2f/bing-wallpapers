/* eslint-disable @typescript-eslint/no-require-imports */
import type { MapLocation } from "@/lib/bing-map-location";
import type { Locale } from "@/lib/i18n";
import type { WallpaperItem } from "@/lib/archive";

interface RuntimeMeta {
  knownArchiveIds: string[];
  selectedSsdsByLocale?: Partial<Record<Locale, string[]>>;
  mapLocationsByImage: Record<string, { location: MapLocation; title?: string }>;
}

let cachedMeta: RuntimeMeta | undefined;
let knownArchiveIds: Set<string> | undefined;

function getMeta(): RuntimeMeta {
  cachedMeta ??= require("@/db/runtime/meta.json") as RuntimeMeta;
  return cachedMeta;
}

export function getLocaleSelectedSsds(locale: Locale): string[] | undefined {
  return getMeta().selectedSsdsByLocale?.[locale];
}

// Each locale JSON is required lazily inside its own branch so Webpack emits
// separate module factories and V8 only parses the requested language per Worker isolate.
export function getLocaleWallpapersRaw(locale: Locale): WallpaperItem[] {
  switch (locale) {
    case "en": return require("@/db/runtime/en.json") as WallpaperItem[];
    case "zh": return require("@/db/runtime/zh.json") as WallpaperItem[];
    case "es": return require("@/db/runtime/es.json") as WallpaperItem[];
    case "fr": return require("@/db/runtime/fr.json") as WallpaperItem[];
    case "de": return require("@/db/runtime/de.json") as WallpaperItem[];
    case "ja": return require("@/db/runtime/ja.json") as WallpaperItem[];
    case "ko": return require("@/db/runtime/ko.json") as WallpaperItem[];
    default: return [];
  }
}

export function getKnownArchiveIds(): Set<string> {
  knownArchiveIds ??= new Set(getMeta().knownArchiveIds);
  return knownArchiveIds;
}

export function getFallbackMapLocation(imageId: string) {
  return getMeta().mapLocationsByImage[imageId];
}
