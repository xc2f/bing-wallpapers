import { localizePath, type Locale } from "@/lib/i18n";

export type EarthAlbumImage = {
  id: string;
  title: string;
  image: string;
  href: string;
};

export type EarthAlbum = {
  id: string;
  label: string;
  coordinates: number[] | null;
  coordinateType?: "precise" | "country";
  countryId?: string;
  count: number;
  images: EarthAlbumImage[];
  href: string;
};

/**
 * Compact tuple representation to avoid repeating verbose object keys across
 * hundreds of location/country/space albums in the RSC & HTML payload:
 * [id, label, coordinates, kind (0=none, 1=precise, 2=country), countryId, count, relativeHref, imageIndexes]
 */
export type CompactEarthAlbumTuple = [
  id: string,
  label: string,
  coordinates: number[] | null,
  kind: 0 | 1 | 2,
  countryId: string | null,
  count: number,
  relativeHref: string,
  imageIndexes: number[],
];

export type CompactEarthPayload = {
  images: [id: string, title: string, image: string][];
  albums: CompactEarthAlbumTuple[];
  spaceAlbums: CompactEarthAlbumTuple[];
};

const BING_OHR_PREFIX = "https://www.bing.com/th?id=OHR.";
const BING_THUMB_PREFIX = "https://www.bing.com/th?id=";
const WEBP_1080_SUFFIX = "_1920x1080.webp";

function compactImageUrl(url: string) {
  if (url.startsWith("~") || url.startsWith("^") || url.startsWith("\\")) {
    return `\\${url}`;
  }
  let compact = url;
  if (compact.startsWith(BING_OHR_PREFIX)) {
    compact = `^${compact.slice(BING_OHR_PREFIX.length)}`;
  } else if (compact.startsWith(BING_THUMB_PREFIX)) {
    compact = `~${compact.slice(BING_THUMB_PREFIX.length)}`;
  } else {
    return url;
  }
  if (compact.endsWith(WEBP_1080_SUFFIX)) {
    compact = `${compact.slice(0, -WEBP_1080_SUFFIX.length)}*`;
  }
  return compact;
}

function expandImageUrl(compact: string) {
  if (compact.startsWith("\\")) {
    return compact.slice(1);
  }
  if (!compact.startsWith("^") && !compact.startsWith("~")) {
    return compact;
  }
  const hasWebpSuffix = compact.endsWith("*");
  const body = hasWebpSuffix ? compact.slice(1, -1) : compact.slice(1);
  const prefix = compact[0] === "^" ? BING_OHR_PREFIX : BING_THUMB_PREFIX;
  return `${prefix}${body}${hasWebpSuffix ? WEBP_1080_SUFFIX : ""}`;
}

export function encodeEarthPayload(
  {
    albums,
    spaceAlbums,
  }: {
    albums: EarthAlbum[];
    spaceAlbums: EarthAlbum[];
  },
  locale: Locale,
): CompactEarthPayload {
  const images: [string, string, string][] = [];
  const indexByKey = new Map<string, number>();
  const localePrefix = `/${locale}`;

  const registerImage = (item: EarthAlbumImage) => {
    const key = `${item.id}\0${item.title}\0${item.image}`;
    let index = indexByKey.get(key);
    if (index === undefined) {
      index = images.length;
      indexByKey.set(key, index);
      images.push([item.id, item.title, compactImageUrl(item.image)]);
    }
    return index;
  };

  const compactAlbum = (album: EarthAlbum): CompactEarthAlbumTuple => {
    const kind = album.coordinateType === "precise" ? 1 : album.coordinateType === "country" ? 2 : 0;
    const relativeHref = album.href.startsWith(localePrefix)
      ? album.href.slice(localePrefix.length)
      : album.href;
    return [
      album.id,
      album.label,
      album.coordinates,
      kind,
      album.countryId ?? null,
      album.count,
      relativeHref,
      album.images.map(registerImage),
    ];
  };

  return {
    images,
    albums: albums.map(compactAlbum),
    spaceAlbums: spaceAlbums.map(compactAlbum),
  };
}

export function decodeEarthPayload(
  payload: CompactEarthPayload,
  locale: Locale,
): { albums: EarthAlbum[]; spaceAlbums: EarthAlbum[] } {
  const hydratedImages: EarthAlbumImage[] = payload.images.map(([id, title, compactUrl]) => ({
    id,
    title,
    image: expandImageUrl(compactUrl),
    href: localizePath(locale, `/wallpaper/${id}`),
  }));

  const expandAlbum = ([
    id,
    label,
    coordinates,
    kind,
    countryId,
    count,
    relativeHref,
    imageIndexes,
  ]: CompactEarthAlbumTuple): EarthAlbum => {
    const album: EarthAlbum = {
      id,
      label,
      coordinates,
      count,
      images: imageIndexes.map((index) => hydratedImages[index]),
      href: relativeHref.startsWith("/") && !relativeHref.startsWith(`/${locale}/`) && !relativeHref.startsWith(`/${locale}?`)
        ? localizePath(locale, relativeHref)
        : relativeHref.startsWith("?")
          ? localizePath(locale, relativeHref)
          : relativeHref,
    };
    if (kind === 1) album.coordinateType = "precise";
    else if (kind === 2) album.coordinateType = "country";
    if (countryId !== null) album.countryId = countryId;
    if ("countryId" in album === false && kind !== 0) {
      // Preserve explicit `countryId: undefined` property key when present on precise albums.
      album.countryId = undefined;
    }
    return album;
  };

  return {
    albums: payload.albums.map(expandAlbum),
    spaceAlbums: payload.spaceAlbums.map(expandAlbum),
  };
}
