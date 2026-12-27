import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { GET as getManifest, generateStaticParams } from "../app/[locale]/manifest.webmanifest/route";
import { appleStartupImages, iosSplashSizes } from "../components/site-document";
import { getDictionary, htmlLangMap, locales } from "../lib/i18n";

function readPngDimensions(filePath: string) {
  const buf = readFileSync(filePath);
  assert.equal(buf.toString("ascii", 1, 4), "PNG", filePath);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test("localized web manifests serve localized app titles and start URLs for every locale", async () => {
  assert.deepEqual(
    generateStaticParams().map((entry) => entry.locale),
    [...locales],
  );

  for (const locale of locales) {
    const response = await getManifest(new Request(`https://bing.xc2f.com/${locale}/manifest.webmanifest`), {
      params: Promise.resolve({ locale }),
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^application\/manifest\+json\b/);

    const manifest = await response.json();
    const dictionary = getDictionary(locale);
    assert.equal(manifest.name, dictionary.siteTitle);
    assert.equal(manifest.short_name, dictionary.siteTitle);
    assert.equal(manifest.description, dictionary.siteDescription);
    assert.equal(manifest.lang, htmlLangMap[locale]);
    assert.equal(manifest.start_url, `/${locale}`);
    assert.equal(manifest.scope, "/");
    assert.equal(manifest.display, "standalone");
  }

  const invalid = await getManifest(new Request("https://bing.xc2f.com/xx/manifest.webmanifest"), {
    params: Promise.resolve({ locale: "xx" }),
  });
  assert.equal(invalid.status, 404);
});

test("iOS/iPadOS startup images match existing PNG dimensions", () => {
  assert.equal(appleStartupImages.length, iosSplashSizes.length * 2);

  for (const spec of iosSplashSizes) {
    const expectedWidth = spec.orientation === "portrait" ? spec.dw * spec.r : spec.dh * spec.r;
    const expectedHeight = spec.orientation === "portrait" ? spec.dh * spec.r : spec.dw * spec.r;
    assert.equal(spec.w, expectedWidth, `${spec.w}x${spec.h}`);
    assert.equal(spec.h, expectedHeight, `${spec.w}x${spec.h}`);
  }

  const seenUrls = new Set<string>();
  for (const image of appleStartupImages) {
    assert.ok(!seenUrls.has(image.url), `duplicate url ${image.url}`);
    seenUrls.add(image.url);

    const match = image.url.match(/^\/splash\/(\d+)x(\d+)-(light|dark)\.png$/);
    assert.ok(match, `unexpected splash path ${image.url}`);
    const [, expectedW, expectedH] = match;

    const filePath = path.join(process.cwd(), "public", image.url);
    const { width, height } = readPngDimensions(filePath);
    assert.equal(width, Number(expectedW), filePath);
    assert.equal(height, Number(expectedH), filePath);
  }
});
