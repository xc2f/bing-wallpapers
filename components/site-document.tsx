import type { Metadata, Viewport } from "next";
import { getDictionary, htmlLangMap, type Locale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/seo";
import Script from "next/script";
import ThemeSync from "@/components/theme-sync";
import { THEME_COOKIE_KEY } from "@/lib/theme";

export const iosSplashSizes = [
  // iPhone (portrait)
  { w: 1320, h: 2868, dw: 440, dh: 956, r: 3, orientation: "portrait" },
  { w: 1260, h: 2736, dw: 420, dh: 912, r: 3, orientation: "portrait" },
  { w: 1206, h: 2622, dw: 402, dh: 874, r: 3, orientation: "portrait" },
  { w: 1290, h: 2796, dw: 430, dh: 932, r: 3, orientation: "portrait" },
  { w: 1179, h: 2556, dw: 393, dh: 852, r: 3, orientation: "portrait" },
  { w: 1284, h: 2778, dw: 428, dh: 926, r: 3, orientation: "portrait" },
  { w: 1170, h: 2532, dw: 390, dh: 844, r: 3, orientation: "portrait" },
  { w: 1125, h: 2436, dw: 375, dh: 812, r: 3, orientation: "portrait" },
  { w: 1242, h: 2688, dw: 414, dh: 896, r: 3, orientation: "portrait" },
  { w: 828, h: 1792, dw: 414, dh: 896, r: 2, orientation: "portrait" },
  { w: 750, h: 1334, dw: 375, dh: 667, r: 2, orientation: "portrait" },
  // iPad (portrait + landscape)
  { w: 2064, h: 2752, dw: 1032, dh: 1376, r: 2, orientation: "portrait" },
  { w: 2752, h: 2064, dw: 1032, dh: 1376, r: 2, orientation: "landscape" },
  { w: 2048, h: 2732, dw: 1024, dh: 1366, r: 2, orientation: "portrait" },
  { w: 2732, h: 2048, dw: 1024, dh: 1366, r: 2, orientation: "landscape" },
  { w: 1668, h: 2420, dw: 834, dh: 1210, r: 2, orientation: "portrait" },
  { w: 2420, h: 1668, dw: 834, dh: 1210, r: 2, orientation: "landscape" },
  { w: 1668, h: 2388, dw: 834, dh: 1194, r: 2, orientation: "portrait" },
  { w: 2388, h: 1668, dw: 834, dh: 1194, r: 2, orientation: "landscape" },
  { w: 1640, h: 2360, dw: 820, dh: 1180, r: 2, orientation: "portrait" },
  { w: 2360, h: 1640, dw: 820, dh: 1180, r: 2, orientation: "landscape" },
  { w: 1512, h: 2316, dw: 756, dh: 1158, r: 2, orientation: "portrait" },
  { w: 2316, h: 1512, dw: 756, dh: 1158, r: 2, orientation: "landscape" },
  { w: 1488, h: 2266, dw: 744, dh: 1133, r: 2, orientation: "portrait" },
  { w: 2266, h: 1488, dw: 744, dh: 1133, r: 2, orientation: "landscape" },
  { w: 1620, h: 2160, dw: 810, dh: 1080, r: 2, orientation: "portrait" },
  { w: 2160, h: 1620, dw: 810, dh: 1080, r: 2, orientation: "landscape" },
  { w: 1536, h: 2048, dw: 768, dh: 1024, r: 2, orientation: "portrait" },
  { w: 2048, h: 1536, dw: 768, dh: 1024, r: 2, orientation: "landscape" },
] as const;

export const appleStartupImages = iosSplashSizes.flatMap(({ w, h, dw, dh, r, orientation }) => [
  {
    url: `/splash/${w}x${h}-light.png`,
    media: `(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: ${orientation}) and (prefers-color-scheme: light)`,
  },
  {
    url: `/splash/${w}x${h}-dark.png`,
    media: `(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: ${orientation}) and (prefers-color-scheme: dark)`,
  },
]);

export const siteViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f3ec" },
    { media: "(prefers-color-scheme: dark)", color: "#08080a" },
  ],
};

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Bing Gallery",
  description: "Browse locally archived Bing wallpapers.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function SiteDocument({ children, locale }: { children: React.ReactNode; locale: Locale }) {
  return (
    <html
      lang={htmlLangMap[locale]}
      suppressHydrationWarning
    >
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <style
          dangerouslySetInnerHTML={{
            __html:
              'html{background-color:#08080a}html[data-theme-resolved="light"]{background-color:#f6f3ec}',
          }}
        />
        {/* Render PWA manifest and iOS tags directly in <head> so Next.js 15 streaming metadata
            does not defer them into <body> where iOS Add-to-Home-Screen ignores them. */}
        <link rel="manifest" href={`/${locale}/manifest.webmanifest`} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content={getDictionary(locale).siteTitle} />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        {appleStartupImages.map((image) => (
          <link
            key={image.url}
            rel="apple-touch-startup-image"
            href={image.url}
            media={image.media}
          />
        ))}
      </head>
      <body className="bg-stone-950 text-stone-100 antialiased">
        {/* This shell is rendered exclusively by the App Router root layouts. */}
        {/* eslint-disable-next-line @next/next/no-before-interactive-script-outside-document */}
        <Script id="theme-init" strategy="beforeInteractive">{`
          (function () {
            var storageKey = "${THEME_COOKIE_KEY}";
            var cookieKey = storageKey;
            var root = document.documentElement;
            var storedTheme = root.dataset.themeMode || "system";

            function readCookie(name) {
              var prefix = name + "=";
              var parts = document.cookie ? document.cookie.split("; ") : [];

              for (var index = 0; index < parts.length; index += 1) {
                if (parts[index].indexOf(prefix) === 0) {
                  return parts[index].slice(prefix.length);
                }
              }

              return "";
            }

            try {
              storedTheme = localStorage.getItem(storageKey) || readCookie(cookieKey) || storedTheme;
            } catch (error) {
              storedTheme = readCookie(cookieKey) || storedTheme;
            }

            var resolvedTheme = storedTheme;
            if (storedTheme === "system") {
              resolvedTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
            }

            root.dataset.themeMode = storedTheme;
            root.dataset.themeResolved = resolvedTheme;
            root.style.colorScheme = resolvedTheme;
            var themeMetas = document.querySelectorAll('meta[name="theme-color"]');
            for (var m = 0; m < themeMetas.length; m += 1) {
              themeMetas[m].setAttribute("content", resolvedTheme === "light" ? "#f6f3ec" : "#08080a");
            }

            try {
              localStorage.setItem(storageKey, storedTheme);
            } catch (error) {}

            document.cookie = cookieKey + "=" + storedTheme + "; path=/; max-age=31536000; samesite=lax";

            try {
              var reloadOnBrokenCss = function () {
                if (navigator.onLine === false) return;
                var key = "bing-css-reload-ts";
                var last = Number(sessionStorage.getItem(key) || "0");
                var now = Date.now();
                if (!last || now - last > 15000) {
                  sessionStorage.setItem(key, String(now));
                  window.location.reload();
                }
              };
              window.addEventListener("error", function (event) {
                var target = event && event.target;
                if (
                  target &&
                  target.tagName === "LINK" &&
                  target.rel === "stylesheet" &&
                  typeof target.href === "string" &&
                  target.href.indexOf("/_next/static/css/") !== -1
                ) {
                  reloadOnBrokenCss();
                }
              }, true);
              window.addEventListener("load", function () {
                var links = document.querySelectorAll('link[rel="stylesheet"]');
                for (var i = 0; i < links.length; i += 1) {
                  var href = links[i].getAttribute("href") || "";
                  if (href.indexOf("/_next/static/css/") !== -1 && !links[i].sheet) {
                    reloadOnBrokenCss();
                    break;
                  }
                }
              });
            } catch (error) {}
          })();
        `}</Script>
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
