import assert from "node:assert/strict";
import test from "node:test";
import { GET as getManifest, generateStaticParams } from "../app/[locale]/manifest.webmanifest/route";
import { getDictionary, htmlLangMap, locales } from "../lib/i18n";
import {
  drawIosSplashToContext,
  getIosSplashSpecs,
  isIosBrowserEnvironment,
  SPLASH_THEMES,
  type MinimalSplashContext2D,
} from "../lib/ios-splash";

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

test("dynamic iOS splash detection only activates in non-standalone iOS/iPadOS browsers", () => {
  assert.equal(
    isIosBrowserEnvironment({
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15",
      maxTouchPoints: 5,
      standalone: false,
    }),
    true,
  );
  // iPadOS desktop-class UA
  assert.equal(
    isIosBrowserEnvironment({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
      maxTouchPoints: 5,
      standalone: false,
    }),
    true,
  );
  // Already running as Home Screen standalone WebClip -> skip generation
  assert.equal(
    isIosBrowserEnvironment({
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15",
      maxTouchPoints: 5,
      standalone: true,
    }),
    false,
  );
  // macOS desktop, Android, and crawlers -> skip generation
  assert.equal(
    isIosBrowserEnvironment({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
      maxTouchPoints: 0,
    }),
    false,
  );
  assert.equal(
    isIosBrowserEnvironment({
      userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36",
      maxTouchPoints: 5,
    }),
    false,
  );
});

test("dynamic iOS splash specs adapt to arbitrary iPhone and iPad screen geometries", () => {
  // iPhone (portrait or rotated screen dimensions normalize to portrait startup specs)
  const iphone = getIosSplashSpecs(852, 393, 3);
  assert.equal(iphone.length, 2);
  assert.deepEqual(
    iphone.map((s) => ({ w: s.width, h: s.height, scheme: s.scheme, orientation: s.orientation })),
    [
      { w: 1179, h: 2556, scheme: "light", orientation: "portrait" },
      { w: 1179, h: 2556, scheme: "dark", orientation: "portrait" },
    ],
  );
  assert.ok(iphone[0].media.includes("(device-width: 393px) and (device-height: 852px)"));

  // iPad generates both portrait and landscape startup specs in light and dark themes
  const ipad = getIosSplashSpecs(1032, 1376, 2);
  assert.equal(ipad.length, 4);
  assert.deepEqual(
    ipad.map((s) => [s.width, s.height, s.orientation, s.scheme]),
    [
      [2064, 2752, "portrait", "light"],
      [2064, 2752, "portrait", "dark"],
      [2752, 2064, "landscape", "light"],
      [2752, 2064, "landscape", "dark"],
    ],
  );
});

test("Canvas iOS splash renderer draws theme background, pixel-art mark, badge, and wordmark", () => {
  for (const scheme of ["light", "dark"] as const) {
    const rects: { fill: string; x: number; y: number; w: number; h: number }[] = [];
    const texts: { fill: string; text: string; x: number; y: number }[] = [];
    const ctx: MinimalSplashContext2D = {
      fillStyle: "",
      font: "",
      textAlign: "start",
      textBaseline: "alphabetic",
      fillRect(x, y, w, h) {
        rects.push({ fill: String(this.fillStyle), x, y, w, h });
      },
      fillText(text, x, y) {
        texts.push({ fill: String(this.fillStyle), text, x, y });
      },
    };

    drawIosSplashToContext(ctx, 1179, 2556, 3, scheme);
    assert.deepEqual(rects[0], {
      fill: SPLASH_THEMES[scheme].background,
      x: 0,
      y: 0,
      w: 1179,
      h: 2556,
    });
    assert.ok(rects.length > 25, "draws merged pixel-art runs for XC@F and BING badge");
    assert.ok(rects.slice(1).every((r) => r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0));
    assert.deepEqual(texts, [
      {
        fill: SPLASH_THEMES[scheme].wordmark,
        text: "Bing Gallery",
        x: 590,
        y: texts[0]?.y,
      },
    ]);
  }
});
