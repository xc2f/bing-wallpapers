"use client";

import { useEffect } from "react";
import HomeBreadcrumbLink from "@/components/home-breadcrumb-link";
import SmartBackButton from "@/components/smart-back-button";
import ThemeSwitcher from "@/components/theme-switcher";
import LocaleSwitcher from "@/components/locale-switcher";
import { clippedCornerRadii } from "@/lib/shared-image-transition";
import { favoriteLabels } from "@/lib/favorite-labels";
import EarthGalleryLink, { type EarthTarget } from "@/components/earth-gallery-link";
import { localizePath, type Locale } from "@/lib/i18n";
import { useDetailBrowse } from "@/components/detail-browse-context";

const backToEarthLabels: Record<Locale, string> = {
  zh: "返回地球图集",
  en: "Back to Earth",
  es: "Volver al atlas",
  fr: "Retour à l’atlas",
  de: "Zur Weltkugel",
  ja: "地球の写真集に戻る",
  ko: "지구 사진집으로 돌아가기",
};

function saveEarthReturnImageOrigin(locale: Locale, ssd: string) {
  const image = document.querySelector<HTMLImageElement>(".detail-transition-image");
  if (!image) return;
  const rect = image.getBoundingClientRect();
  try {
    sessionStorage.setItem("earth-return-image-transition", JSON.stringify({
      pathname: localizePath(locale, "/earth"),
      imageId: ssd,
      src: image.currentSrc || image.src,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      radius: clippedCornerRadii(image),
      createdAt: Date.now(),
    }));
  } catch {
    // Returning still works when storage is unavailable.
  }
}

export function DetailBrowseBack({ ssd }: { ssd: string }) {
  const {
    currentLocale,
    dictionary,
    backHref,
    backToFavorites,
    backToEarth,
    backToSlideshow,
  } = useDetailBrowse();

  useEffect(() => {
    if (!backToEarth) return;
    const handlePopState = () => saveEarthReturnImageOrigin(currentLocale, ssd);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [backToEarth, currentLocale, ssd]);

  const backLabel = backToFavorites
    ? favoriteLabels[currentLocale].backToFavorites
    : backToEarth
      ? backToEarthLabels[currentLocale]
      : backToSlideshow
        ? dictionary.detailBackToSlideshow
        : dictionary.detailBack;

  return (
    <SmartBackButton
      fallbackHref={backHref}
      label={backLabel}
      onBeforeNavigate={() => {
        if (backToEarth) {
          saveEarthReturnImageOrigin(currentLocale, ssd);
        }
      }}
    />
  );
}

export default function DetailBrowseHeader({
  languagePaths,
  earthTarget,
}: {
  languagePaths: Record<Locale, string>;
  earthTarget?: EarthTarget;
}) {
  const {
    currentLocale,
    dictionary,
    searchParams: resolvedSearchParams,
    backToEarth,
  } = useDetailBrowse();

  return (
    <div className="editorial-topbar flex flex-wrap items-center justify-between gap-3">
      <div className="editorial-brand-mark min-w-0">
        <HomeBreadcrumbLink
          href={localizePath(currentLocale)}
          className="theme-eyebrow truncate rounded-sm text-xs uppercase tracking-[0.26em] underline-offset-4 transition hover:underline focus-visible:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[rgb(var(--theme-accent-ring-rgb))] sm:text-sm sm:tracking-[0.28em]"
        >
          {dictionary.archiveLabel}
        </HomeBreadcrumbLink>
      </div>
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2.5">
        {!backToEarth && <EarthGalleryLink locale={currentLocale} target={earthTarget} />}
        <ThemeSwitcher
          labels={{
            trigger: dictionary.themeLabel,
            dialog: dictionary.themeDialogLabel,
            system: dictionary.themeAuto,
            light: dictionary.themeLight,
            dark: dictionary.themeDark,
          }}
        />
        <LocaleSwitcher
          locale={currentLocale}
          languagePaths={languagePaths}
          searchParams={resolvedSearchParams}
        />
      </div>
    </div>
  );
}
