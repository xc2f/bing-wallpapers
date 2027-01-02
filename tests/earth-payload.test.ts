import assert from "node:assert/strict";
import test from "node:test";
import { getCompactEarthAlbums, getEarthAlbums } from "../lib/earth-albums";
import { decodeEarthPayload } from "../lib/earth-payload";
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
