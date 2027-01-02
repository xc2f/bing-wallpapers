import type { Metadata, Viewport } from "next";
import { getDictionary, htmlLangMap, type Locale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/seo";
import Script from "next/script";
import IosStartupImages from "@/components/ios-startup-images";
import ThemeSync from "@/components/theme-sync";
import { THEME_COOKIE_KEY } from "@/lib/theme";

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
        <IosStartupImages />
        {children}
      </body>
    </html>
  );
}
