import { getAllWallpapers, getWallpaperMapLocation, toAbsoluteUrl, type WallpaperItem } from "@/lib/archive";
import { encodeEarthPayload, type CompactEarthPayload, type EarthAlbum, type EarthAlbumImage } from "@/lib/earth-payload";
import { getImageTaxonomy } from "@/lib/image-taxonomy";
import { localizePath, type Locale } from "@/lib/i18n";
import { taxonomyLabel } from "@/lib/taxonomy-labels";
import { getSpaceAlbumGroups } from "@/lib/space-albums";
import coordinates from "@/lib/country-coordinates.json";

const EARTH_PAGE_COPY: Record<Locale, { title: string; description: string }> = {
  en: {
    title: "Wallpaper Earth",
    description: "Spin the globe to explore Bing wallpaper collections by country, region, and space.",
  },
  zh: {
    title: "地球图集",
    description: "转动地球，探索各国家和地区的必应壁纸图集。",
  },
  es: {
    title: "Atlas terrestre",
    description: "Gira el globo para explorar colecciones de fondos de Bing por país, región y espacio.",
  },
  fr: {
    title: "Atlas terrestre",
    description: "Faites tourner le globe pour explorer les collections de fonds d’écran Bing par pays, région et espace.",
  },
  de: {
    title: "Weltkugel-Galerie",
    description: "Drehe den Globus und entdecke Bing-Hintergrundbilder nach Ländern, Regionen und Weltraum.",
  },
  ja: {
    title: "地球の写真集",
    description: "地球儀を回して、国・地域や宇宙ごとの Bing 壁紙コレクションを探索できます。",
  },
  ko: {
    title: "지구 사진집",
    description: "지구본을 돌려 국가·지역 및 우주별 Bing 배경화면 컬렉션을 탐색해 보세요.",
  },
};

export function earthPageCopy(locale: Locale) {
  return EARTH_PAGE_COPY[locale];
}

function computeEarthAlbums(locale: Locale): { albums: EarthAlbum[]; spaceAlbums: EarthAlbum[] } {
  const countryGroups = new Map<string, EarthAlbumImage[]>();
  const locationGroups = new Map<string, { label: string; point: number[]; country?: string; images: EarthAlbumImage[] }>();
  const wallpapers = getAllWallpapers(locale);
  const seen = new Set<string>();
  for (const item of wallpapers) {
    if (!item.imageId || seen.has(item.imageId)) continue;
    seen.add(item.imageId);
    const image = { id: item.Ssd, title: item.ImageContent?.Title ?? "", image: toAbsoluteUrl(item.ImageContent?.Image?.Url), href: localizePath(locale, `/wallpaper/${item.Ssd}`) };
    const countries = getImageTaxonomy(item)?.countries ?? [];
    for (const country of countries) {
      const images = countryGroups.get(country) ?? [];
      images.push(image);
      countryGroups.set(country, images);
    }
    const mapLocation = getWallpaperMapLocation(item);
    if (mapLocation) {
      // Coordinates are rounded to ~11 m so repeated records for one place share a marker.
      const point = mapLocation.point;
      const key = `${point[0].toFixed(4)},${point[1].toFixed(4)}`;
      const group = locationGroups.get(key) ?? {
        label: mapLocation.label || countries.map(country => taxonomyLabel(country, locale, "country")).join(", "),
        point,
        country: countries[0],
        images: [],
      };
      group.images.push(image);
      locationGroups.set(key, group);
    }
  }
  const albums = [
    ...[...locationGroups].map(([key, group]) => ({
      id: `location-${key.replace(/[.,]/g, "-")}`,
      label: group.label,
      coordinates: group.point,
      coordinateType: "precise" as const,
      countryId: group.country,
      count: group.images.length,
      images: group.images,
      href: localizePath(locale, group.country ? `?country=${group.country}` : `/wallpaper/${group.images[0].id}`),
    })),
    ...[...countryGroups].map(([id, images]) => ({ id, label: taxonomyLabel(id, locale, "country"), coordinates: (coordinates as Record<string, number[]>)[id] ?? null, coordinateType: "country" as const, countryId: id, count: images.length, images, href: localizePath(locale, `?country=${id}`) })),
  ].sort((a, b) => b.count - a.count);
  const spaceAlbums = getSpaceAlbumGroups(wallpapers).map(group => ({
    id: `space-${group.id}`,
    label: taxonomyLabel(group.tag || "space", locale, group.tag ? "tag" : "category"),
    coordinates: null,
    count: group.items.length,
    images: group.items.slice(0, 7).map(item => ({ id: item.Ssd, title: item.ImageContent?.Title ?? "", image: toAbsoluteUrl(item.ImageContent?.Image?.Url), href: localizePath(locale, `/wallpaper/${item.Ssd}`) })),
    href: localizePath(locale, `?category=space${group.tag ? `&tag=${group.tag}` : ""}`),
  }));
  return { albums, spaceAlbums };
}

const earthAlbumsCache = new Map<Locale, ReturnType<typeof computeEarthAlbums>>();
const compactEarthAlbumsCache = new Map<Locale, CompactEarthPayload>();

export function getEarthAlbums(locale: Locale) {
  const cached = earthAlbumsCache.get(locale);
  if (cached) return cached;
  const computed = computeEarthAlbums(locale);
  earthAlbumsCache.set(locale, computed);
  return computed;
}

export function getCompactEarthAlbums(locale: Locale): CompactEarthPayload {
  const cached = compactEarthAlbumsCache.get(locale);
  if (cached) return cached;
  const compact = encodeEarthPayload(getEarthAlbums(locale), locale);
  compactEarthAlbumsCache.set(locale, compact);
  return compact;
}

const earthLookupCache = new Map<Locale, {
  imageSsds: Set<string>;
  primarySsdByImageId: Map<string, string>;
  albumIds: Set<string>;
}>();

function getEarthLookup(locale: Locale) {
  const cached = earthLookupCache.get(locale);
  if (cached) return cached;
  const { albums, spaceAlbums } = getEarthAlbums(locale);
  const imageSsds = new Set<string>();
  const albumIds = new Set<string>();
  for (const album of [...albums, ...spaceAlbums]) {
    albumIds.add(album.id);
    for (const img of album.images) {
      imageSsds.add(img.id);
    }
  }
  const primarySsdByImageId = new Map<string, string>();
  for (const item of getAllWallpapers(locale)) {
    if (item.imageId && !primarySsdByImageId.has(item.imageId)) {
      primarySsdByImageId.set(item.imageId, item.Ssd);
    }
  }
  const lookup = { imageSsds, primarySsdByImageId, albumIds };
  earthLookupCache.set(locale, lookup);
  return lookup;
}

export function resolveWallpaperEarthTarget(
  wallpaper: WallpaperItem,
  locale: Locale,
): { kind: "image" | "album"; id: string } | undefined {
  const { imageSsds, primarySsdByImageId, albumIds } = getEarthLookup(locale);
  if (imageSsds.has(wallpaper.Ssd)) {
    return { kind: "image", id: wallpaper.Ssd };
  }
  const canonicalSsd = wallpaper.imageId ? primarySsdByImageId.get(wallpaper.imageId) : undefined;
  if (canonicalSsd && imageSsds.has(canonicalSsd)) {
    return { kind: "image", id: canonicalSsd };
  }
  const taxonomy = getImageTaxonomy(wallpaper);
  if (taxonomy?.category === "space") {
    for (const tag of ["moon", "stars"]) {
      if (taxonomy.tags.includes(tag) && albumIds.has(`space-${tag}`)) {
        return { kind: "album", id: `space-${tag}` };
      }
    }
    if (albumIds.has("space-space")) {
      return { kind: "album", id: "space-space" };
    }
  }
  for (const country of taxonomy?.countries ?? []) {
    if (albumIds.has(country)) {
      return { kind: "album", id: country };
    }
  }
  return undefined;
}
