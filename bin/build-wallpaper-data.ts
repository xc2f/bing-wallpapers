import { mkdir, readFile, writeFile } from "node:fs/promises";
import { getBingHeadline } from "../lib/bing-headline";
import { normalizeArchiveMapLocation, parseBingMapLocation, type MapLocation } from "../lib/bing-map-location";
import type { TranslationMetadata, WallpaperItem } from "../lib/archive";

const source = new URL("../db/media_contents.json", import.meta.url);
const runtimeDir = new URL("../db/runtime/", import.meta.url);
const { mediaContents } = JSON.parse(
  await readFile(source, "utf8"),
) as {
  schemaVersion: number;
  defaultLocale: string;
  fallbackLocale: string;
  mediaContents: Record<string, WallpaperItem[]>;
};

function archiveDateKey(ssd: string) {
  return /^\d{8}(?:_|$)/.test(ssd) ? ssd.slice(0, 8) : ssd;
}

function selectRuntimeRecords(items: WallpaperItem[]) {
  const byDate = new Map<string, WallpaperItem>();
  for (const item of items) {
    const key = archiveDateKey(item.Ssd);
    const previous = byDate.get(key);
    const isAI = item.Translation?.generatedBy === "AI";
    const previousIsAI = previous?.Translation?.generatedBy === "AI";
    if (!previous || (previousIsAI && !isAI) ||
        (isAI === previousIsAI && item.Ssd >= previous.Ssd)) {
      byDate.set(key, item);
    }
  }
  return [...byDate.values()].sort((a, b) => (b.Ssd < a.Ssd ? -1 : b.Ssd > a.Ssd ? 1 : 0));
}

function selectTranslationFields(translation?: TranslationMetadata): TranslationMetadata | undefined {
  if (!translation) return;
  const { generatedBy, reviewedByHuman, sourceLocale, sourceSsd, originalText } = translation;
  return { generatedBy, reviewedByHuman, sourceLocale, sourceSsd, originalText };
}

function getLocalMapLocation(item: WallpaperItem): MapLocation | undefined {
  return normalizeArchiveMapLocation(item.MapLocation) ?? item.mapLocation ??
    parseBingMapLocation(item.ImageContent?.MapLink?.Url);
}

function selectRuntimeFields(item: WallpaperItem): WallpaperItem {
  const { Ssd, FullDateString, imageId, ImageContent, Translation, FieldTranslations } = item;
  const quickFact = ImageContent?.QuickFact?.MainText?.trim();
  const quickFactTranslation = selectTranslationFields(FieldTranslations?.["QuickFact.MainText"]);
  return {
    Ssd,
    FullDateString,
    imageId,
    mapLocation: getLocalMapLocation(item),
    ImageContent: ImageContent && {
      Title: ImageContent.Title,
      Headline: getBingHeadline(ImageContent.Headline),
      Description: ImageContent.Description,
      Copyright: ImageContent.Copyright,
      BackstageUrl: ImageContent.BackstageUrl,
      QuickFact: quickFact ? { MainText: quickFact } : undefined,
      Image: ImageContent.Image && {
        Url: ImageContent.Image.Url,
        Wallpaper: ImageContent.Image.Wallpaper,
        Downloadable: ImageContent.Image.Downloadable,
      },
    },
    Translation: selectTranslationFields(Translation),
    FieldTranslations: quickFactTranslation ? { "QuickFact.MainText": quickFactTranslation } : undefined,
  };
}

await mkdir(runtimeDir, { recursive: true });

const knownArchiveIds = new Set<string>();
const mapLocationsByImage: Record<string, { location: MapLocation; title?: string }> = {};

for (const items of Object.values(mediaContents)) {
  for (const item of items) {
    knownArchiveIds.add(item.Ssd);
    if (!item.imageId || mapLocationsByImage[item.imageId]) continue;
    const location = getLocalMapLocation(item);
    if (location) {
      mapLocationsByImage[item.imageId] = { location, title: item.ImageContent?.Title };
    }
  }
}

const selectedByLocale = Object.fromEntries(
  Object.entries(mediaContents).map(([locale, items]) => [
    locale,
    selectRuntimeRecords(items),
  ]),
);

const selectedSsdsByLocale = Object.fromEntries(
  Object.entries(selectedByLocale).map(([locale, items]) => [
    locale,
    items.map((item) => item.Ssd),
  ]),
);

await Promise.all([
  ...Object.entries(selectedByLocale).map(([locale, items]) =>
    writeFile(
      new URL(`${locale}.json`, runtimeDir),
      JSON.stringify(items.map(selectRuntimeFields)),
    ),
  ),
  writeFile(
    new URL("meta.json", runtimeDir),
    JSON.stringify({
      knownArchiveIds: [...knownArchiveIds],
      selectedSsdsByLocale,
      mapLocationsByImage,
    }),
  ),
]);
