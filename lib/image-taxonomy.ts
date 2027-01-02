import data from "@/db/image_tags.json";
import { toAbsoluteUrl, type WallpaperItem } from "@/lib/archive";
import { resizeBingImage } from "@/lib/bing-image";

interface ImageTaxonomy {
  category: string;
  tags: string[];
  countries?: string[];
}
const images: Record<string, ImageTaxonomy> = data.images;

export function getImageTaxonomy(item: Pick<WallpaperItem, "imageId">) {
  return item.imageId ? images[item.imageId] : undefined;
}

const filteredByList = new WeakMap<WallpaperItem[], Map<string, WallpaperItem[]>>();

export function filterWallpapersByTaxonomy(items: WallpaperItem[], category = "", tag = "", country = "") {
  if (!category && !tag && !country) return items;
  let cache = filteredByList.get(items);
  if (!cache) {
    cache = new Map();
    filteredByList.set(items, cache);
  }
  const key = `${category}\0${tag}\0${country}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const result = items.filter((item) => {
    const taxonomy = getImageTaxonomy(item);
    return (!category || taxonomy?.category === category) && (!tag || taxonomy?.tags.includes(tag)) &&
      (!country || taxonomy?.countries?.includes(country));
  });
  if (cache.size >= 64) cache.delete(cache.keys().next().value!);
  cache.set(key, result);
  return result;
}

const categoryPreviewsCache = new WeakMap<WallpaperItem[], ReadonlyMap<string, string>>();

export function getCategoryPreviews(items: WallpaperItem[]): ReadonlyMap<string, string> {
  const cached = categoryPreviewsCache.get(items);
  if (cached) return cached;

  const expectedCategories = getTaxonomyCounts(items, "category").length;
  const previews = new Map<string, string>();
  if (expectedCategories > 0) {
    for (const item of items) {
      const category = getImageTaxonomy(item)?.category;
      if (!category || previews.has(category)) continue;
      const url = toAbsoluteUrl(item.ImageContent?.Image?.Url);
      if (!url) continue;
      previews.set(category, resizeBingImage(url, 320, 320));
      if (previews.size >= expectedCategories) break;
    }
  }
  categoryPreviewsCache.set(items, previews);
  return previews;
}

const taxonomyCountsCache = new WeakMap<WallpaperItem[], Partial<Record<"category" | "tags" | "countries", Array<[string, number]>>>>();

export function getTaxonomyCounts(items: WallpaperItem[], field: "category" | "tags" | "countries") {
  const byField = taxonomyCountsCache.get(items);
  const cached = byField?.[field];
  if (cached) return cached;

  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const item of items) {
    if (!item.imageId || seen.has(item.imageId)) continue;
    seen.add(item.imageId);
    const taxonomy = getImageTaxonomy(item);
    if (!taxonomy) continue;
    if (field === "category") {
      counts.set(taxonomy.category, (counts.get(taxonomy.category) ?? 0) + 1);
      continue;
    }
    const values = taxonomy[field];
    if (!values || values.length === 0) continue;
    if (values.length === 1) {
      counts.set(values[0], (counts.get(values[0]) ?? 0) + 1);
    } else {
      for (const value of new Set(values)) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  const result = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  if (byField) {
    byField[field] = result;
  } else {
    taxonomyCountsCache.set(items, { [field]: result });
  }
  return result;
}
