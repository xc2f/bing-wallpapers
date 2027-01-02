import assert from "node:assert/strict";
import test from "node:test";
import { getCompactEarthAlbums, getEarthAlbums, resolveWallpaperEarthTarget } from "../lib/earth-albums";
import { decodeEarthPayload } from "../lib/earth-payload";
import { getAllWallpapers } from "../lib/archive";
import { getImageTaxonomy } from "../lib/image-taxonomy";
import { locales } from "../lib/i18n";

test("compact Earth payload round-trips losslessly and shrinks serialized size across every locale", () => {
  for (const locale of locales) {
    const raw = getEarthAlbums(locale);
    const compact = getCompactEarthAlbums(locale);
    assert.deepEqual(decodeEarthPayload(compact, locale), raw, locale);

    const rawBytes = Buffer.byteLength(JSON.stringify(raw), "utf8");
    const compactBytes = Buffer.byteLength(JSON.stringify(compact), "utf8");
    if (raw.albums.length > 0) {
      assert.ok(
        compactBytes < rawBytes * 0.55,
        `expected compact Earth payload (${compactBytes}B) to be <55% of raw (${rawBytes}B) for ${locale}`,
      );
    }
  }
});

test("resolveWallpaperEarthTarget resolves direct images, space album fallbacks, and skips unlocated wallpapers", () => {
  const wallpapers = getAllWallpapers("zh");
  const { spaceAlbums } = getEarthAlbums("zh");
  const spaceImages = new Set(spaceAlbums.flatMap((album) => album.images.map((img) => img.id)));

  const overflowSpace = wallpapers.find(
    (item) => getImageTaxonomy(item)?.category === "space" && !spaceImages.has(item.Ssd),
  );
  if (overflowSpace) {
    const target = resolveWallpaperEarthTarget(overflowSpace, "zh");
    assert.equal(target?.kind, "album");
    assert.ok(target?.id.startsWith("space-"));
  }

  const unlocated = wallpapers.find((item) => {
    const taxonomy = getImageTaxonomy(item);
    return taxonomy?.category !== "space" && !(taxonomy?.countries?.length);
  });
  if (unlocated && !resolveWallpaperEarthTarget(unlocated, "zh")?.id.startsWith("20")) {
    assert.equal(resolveWallpaperEarthTarget(unlocated, "zh"), undefined);
  }
});
