"use client";

import Image from "next/image";
import HomeBreadcrumbLink from "@/components/home-breadcrumb-link";
import PreserveScrollLink from "@/components/preserve-scroll-link";
import ScrollRestorer from "@/components/scroll-restorer";
import SmartBackButton from "@/components/smart-back-button";
import EarthGalleryLink from "@/components/earth-gallery-link";
import ThemeSwitcher from "@/components/theme-switcher";
import LocaleSwitcher from "@/components/locale-switcher";
import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import FavoritesBackupControls from "@/components/favorites-backup-controls";
import FavoriteIcon from "@/components/favorite-icon";
import { favoriteLabels } from "@/lib/favorite-labels";
import { favoriteKey, type FavoriteWallpaper } from "@/lib/favorite-wallpaper";
import { setFavorite, useFavorites } from "@/lib/favorites";
import type { FavoritesBackupSite } from "@/lib/favorites-backup";
import { resizeBingImage } from "@/lib/bing-image";
import { formatArchiveDate, localizePath, type Dictionary, type Locale } from "@/lib/i18n";
import { taxonomyUiLabel } from "@/lib/taxonomy-ui-labels";

export type FavoritesGalleryDictionary = Pick<
  Dictionary,
  | "archiveLabel"
  | "detailBack"
  | "waterfallLoading"
  | "themeLabel"
  | "themeDialogLabel"
  | "themeAuto"
  | "themeLight"
  | "themeDark"
>;

export default function FavoritesGallery({
  locale,
  site,
  dictionary,
}: {
  locale: Locale;
  site: FavoritesBackupSite;
  dictionary: FavoritesGalleryDictionary;
}) {
  const { favorites, cards, ready, available } = useFavorites({ preferredLocale: locale });
  const [failed, setFailed] = useState(false);
  const pendingRemovals = useRef(new Set<string>());
  const grid = useRef<HTMLUListElement>(null);
  const importButtonRef = useRef<HTMLButtonElement>(null);
  const nextFocusIndex = useRef<number | null>(null);
  const previousPositions = useRef<Map<Element, DOMRect> | null>(null);
  const positionAnimations = useRef(new WeakMap<Element, Animation>());
  const labels = favoriteLabels[locale];

  useLayoutEffect(() => {
    const index = nextFocusIndex.current;
    if (index === null || !ready) return;
    nextFocusIndex.current = null;
    if (document.activeElement !== document.body) return;

    const items = grid.current?.children;
    const next = items?.item(Math.min(index, items.length - 1))?.querySelector("button");
    (next ?? importButtonRef.current)?.focus({ preventScroll: true });
  }, [cards.length, ready]);

  useLayoutEffect(() => {
    const positions = previousPositions.current;
    previousPositions.current = null;
    if (!positions || !grid.current || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;

    const remaining = Array.from(grid.current.children);
    for (const card of remaining) positionAnimations.current.get(card)?.cancel();

    for (const card of remaining) {
      const previous = positions.get(card);
      if (!previous) continue;
      const current = card.getBoundingClientRect();
      const x = previous.left - current.left;
      const y = previous.top - current.top;
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;

      positionAnimations.current.set(card, card.animate(
        [{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }],
        { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      ));
    }
  }, [cards]);

  async function removeFavorite(event: MouseEvent<HTMLButtonElement>, wallpaper: FavoriteWallpaper) {
    const key = favoriteKey(wallpaper);
    if (pendingRemovals.current.has(key)) return;
    const button = event.currentTarget;
    const card = button.closest("li");
    function commitRemoval() {
      const index = grid.current && card ? Array.from(grid.current.children).indexOf(card) : -1;
      const restoreFocus = index >= 0 && document.activeElement === button;
      if (restoreFocus) nextFocusIndex.current = index;
      const success = setFavorite(wallpaper, false);
      if (!success && restoreFocus) nextFocusIndex.current = null;
      setFailed(!success);
      return success;
    }

    if (!card || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      commitRemoval();
      return;
    }

    pendingRemovals.current.add(key);
    const animation = card.animate(
      [
        { opacity: 1, transform: "none", easing: "ease-out" },
        { opacity: 0.75, transform: "translateY(1px) scale(0.99)", offset: 0.36, easing: "ease-in" },
        { opacity: 0, transform: "translateY(5px) scale(0.975)" },
      ],
      { duration: 180, fill: "forwards" },
    );
    // The removal still applies if navigation interrupts the animation.
    await animation.finished.catch(() => {});
    // Record the current visual positions before updating the grid.
    const positions = grid.current && new Map(
      Array.from(grid.current.children, (item) => [item, item.getBoundingClientRect()] as const),
    );
    previousPositions.current ??= positions;
    if (!commitRemoval()) {
      if (previousPositions.current === positions) previousPositions.current = null;
      animation.cancel();
    }
    pendingRemovals.current.delete(key);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 sm:space-y-8">
      <header className="space-y-5">
        <div className="editorial-topbar flex flex-wrap items-center justify-between gap-3">
          <div className="editorial-brand-mark min-w-0">
            <HomeBreadcrumbLink
              href={localizePath(locale)}
              className="theme-eyebrow truncate rounded-sm text-xs uppercase tracking-[0.26em] underline-offset-4 transition hover:underline focus-visible:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[rgb(var(--theme-accent-ring-rgb))] sm:text-sm sm:tracking-[0.28em]"
            >
              {dictionary.archiveLabel}
            </HomeBreadcrumbLink>
          </div>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2.5">
            <EarthGalleryLink locale={locale} />
            <ThemeSwitcher
              labels={{
                trigger: dictionary.themeLabel,
                dialog: dictionary.themeDialogLabel,
                system: dictionary.themeAuto,
                light: dictionary.themeLight,
                dark: dictionary.themeDark,
              }}
            />
            <LocaleSwitcher locale={locale} pathname="/favorites" />
          </div>
        </div>
        <div className="flex flex-col items-start gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
          <div className="min-w-0 space-y-2">
            <SmartBackButton fallbackHref={localizePath(locale)} label={dictionary.detailBack} scroll />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="min-w-0 break-words text-3xl font-semibold tracking-tight text-white sm:text-5xl">{labels.page}</h1>
              {ready && available && cards.length > 0 && (
                <span className="filter-selection-count inline-flex min-h-7 items-center whitespace-nowrap rounded-full px-3 text-xs font-semibold tabular-nums">
                  {taxonomyUiLabel(cards.length === 1 ? "galleryCountOne" : "galleryCount", locale)
                    .replace("{count}", cards.length.toLocaleString(locale))}
                </span>
              )}
            </div>
            <p className="max-w-2xl text-sm leading-relaxed text-stone-400">{labels.localStorageNote}</p>
          </div>
          {available && <FavoritesBackupControls locale={locale} favorites={favorites} ready={ready} site={site} importButtonRef={importButtonRef} />}
        </div>
      </header>
      {failed && <p role="status" className="text-sm text-stone-400">{labels.unavailable}</p>}
      {!ready || !available ? (
        <p role="status" className="text-sm text-stone-400">
          {ready ? labels.unavailable : dictionary.waterfallLoading}
        </p>
      ) : cards.length ? (
        <>
          <ScrollRestorer storageKey={localizePath(locale, "/favorites")} />
          <ul ref={grid} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map(({ original, wallpaper }) => (
              <li key={favoriteKey(original)} className="editorial-favorite-card overflow-hidden rounded-[1.25rem]">
                <PreserveScrollLink href={localizePath(wallpaper.locale, `/wallpaper/${wallpaper.ssd}?favoritesLocale=${locale}`)}
                  className="group block rounded-t-[1.25rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--theme-accent-text-rgb))]">
                  {wallpaper.previewUrl && (
                    <div className="relative aspect-video overflow-hidden bg-stone-900">
                      <Image src={resizeBingImage(wallpaper.previewUrl, 800, 450)} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" referrerPolicy="no-referrer" className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
                    </div>
                  )}
                  <h2 className="break-words px-4 pt-3.5 text-base font-medium leading-snug text-white group-hover:underline group-focus-visible:underline">{wallpaper.title}</h2>
                </PreserveScrollLink>
                <div className="flex items-center justify-between gap-2 px-4 pb-2.5 pt-1 text-xs tabular-nums text-stone-400">
                  <span>{formatArchiveDate(locale, wallpaper.ssd)}</span>
                  <button type="button" aria-label={`${labels.remove} · ${wallpaper.title}`} title={labels.remove}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[rgb(var(--theme-accent-text-rgb))] transition hover:bg-[rgb(var(--theme-overlay-rgb)/0.08)] focus-visible:outline focus-visible:outline-2"
                    onClick={(event) => void removeFavorite(event, original)}>
                    <FavoriteIcon saved />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div role="status" className="editorial-favorite-card flex flex-col items-center justify-center rounded-[1.5rem] px-6 py-12 text-center">
          <div className="mb-3 inline-flex size-12 items-center justify-center rounded-full bg-[rgb(var(--theme-accent-surface-rgb)/0.12)] text-[rgb(var(--theme-accent-text-rgb))]">
            <FavoriteIcon />
          </div>
          <p className="text-base font-semibold text-stone-100">{labels.emptyTitle}</p>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-stone-400">{labels.empty}</p>
        </div>
      )}
    </div>
  );
}
