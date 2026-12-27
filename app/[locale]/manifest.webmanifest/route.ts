import { NextResponse } from "next/server";
import {
  getDictionary,
  htmlLangMap,
  isValidLocale,
  locales,
  type Locale,
} from "@/lib/i18n";

export const dynamic = "force-static";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

function buildWebManifest(locale: Locale) {
  const dictionary = getDictionary(locale);

  return {
    name: dictionary.siteTitle,
    short_name: dictionary.siteTitle,
    description: dictionary.siteDescription,
    lang: htmlLangMap[locale],
    start_url: `/${locale}`,
    scope: "/",
    display: "standalone",
    background_color: "#08080a",
    theme_color: "#08080a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ locale: string }> },
) {
  const { locale } = await context.params;

  if (!isValidLocale(locale)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new Response(JSON.stringify(buildWebManifest(locale), null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
