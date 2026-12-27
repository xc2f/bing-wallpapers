"use client";
import { useEffect } from "react";
import { localeCookieName, type Locale } from "@/lib/i18n";

export default function LocalePreference({
  locale,
  siteTitle,
}: {
  locale: Locale;
  siteTitle: string;
}) {
  useEffect(() => {
    document.cookie = `${localeCookieName}=${locale}; path=/; max-age=31536000; samesite=lax`;
    const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitle) {
      appleTitle.setAttribute("content", siteTitle);
    }
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink) {
      manifestLink.setAttribute("href", `/${locale}/manifest.webmanifest`);
    }
  }, [locale, siteTitle]);
  return null;
}
