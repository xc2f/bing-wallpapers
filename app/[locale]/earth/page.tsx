import { preload } from "react-dom";
import { EARTH_PREVIEW_TEXTURE } from "@/lib/earth-surface";
import { earthInitialView } from "@/lib/earth-initial-view";
import type { Metadata } from "next";
import EarthGallery from "@/components/earth-gallery";
import { isValidLocale, locales } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { earthPageCopy, getEarthAlbums } from "@/lib/earth-albums";

export const dynamicParams = false;

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return pageMetadata({ locale, path: "/earth", ...earthPageCopy(locale) });
}

export default async function EarthPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isValidLocale(locale)) return null;
  preload(EARTH_PREVIEW_TEXTURE, { as: "image", fetchPriority: "high", crossOrigin: "anonymous" });
  const initialView = earthInitialView();
  const { albums, spaceAlbums } = getEarthAlbums(locale);
  return <EarthGallery albums={albums} spaceAlbums={spaceAlbums} locale={locale} initialView={initialView} />;
}
