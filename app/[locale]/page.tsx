import EarthGalleryLink from "@/components/earth-gallery-link";
import WaterfallFilters from "@/components/waterfall-filters";
import { getWallpaperFilters, wallpaperFilterParams, type WallpaperFilters } from "@/lib/wallpaper-filters";
import JsonLd from "@/components/json-ld";
import { pageMetadata, siteUrl } from "@/lib/seo";
import type { Metadata } from "next";
import LocaleSwitcher from "@/components/locale-switcher";
import ScrollRestorer from "@/components/scroll-restorer";
import ScrollToTopButton from "@/components/scroll-to-top-button";
import ThemeSwitcher from "@/components/theme-switcher";
import WaterfallGallery from "@/components/waterfall-gallery";
import {
  getAllWallpapers,
  getFilteredWallpapers,
  toAbsoluteUrl,
} from "@/lib/archive";
import {
  formatArchiveDate,
  getDictionary,
  getLocaleFromParam,
  isValidLocale,
  locales,
  localizePath,
  type Locale,
} from "@/lib/i18n";
import { waterfallPageWindow } from "@/lib/waterfall-pagination";

function createDetailHref(locale: Locale, ssd: string) {
  return localizePath(locale, `/wallpaper/${ssd}`);
}

function createWaterfallHref(
  locale: Locale,
  filters: WallpaperFilters = {},
  page = 1
) {
  const params = wallpaperFilterParams(filters);

  if (page > 1) {
    params.set("page", String(page));
  }

  const search = params.toString();
  return localizePath(locale, search ? `?${search}` : "");
}

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<WallpaperFilters & { page?: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale = getLocaleFromParam(locale);
  const dictionary = getDictionary(resolvedLocale);

  const filters = getWallpaperFilters((await searchParams) ?? {});

  return pageMetadata({
    locale: resolvedLocale,
    path: "",
    title: dictionary.siteTitle,
    description: dictionary.siteDescription,
    noIndex: wallpaperFilterParams(filters).size > 0 || !getAllWallpapers(resolvedLocale).length,
  });
}

export default async function LocalizedHomePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<WallpaperFilters & { page?: string }>;
}) {
  const { locale } = await params;
  const resolvedSearchParams = (await searchParams) ?? {};

  if (!isValidLocale(locale)) {
    return null;
  }

  const dictionary = getDictionary(locale);
  const allWallpapers = getAllWallpapers(locale);
  const filters = getWallpaperFilters(resolvedSearchParams);
  const requestedPage = Number.parseInt(resolvedSearchParams.page ?? "1", 10);
  const searchedWallpapers = getFilteredWallpapers(locale, { q: filters.q, year: filters.year, month: filters.month });
  const wallpapers = getFilteredWallpapers(locale, filters);
  const { page: currentPage, totalPages, start, end } = waterfallPageWindow(wallpapers.length, requestedPage);
  const loadedWallpapers = wallpapers.slice(start, end);
  const waterfallPath = createWaterfallHref(locale, filters, currentPage);
  const latestDate = allWallpapers[0]
    ? formatArchiveDate(locale, allWallpapers[0].Ssd, allWallpapers[0].FullDateString)
    : dictionary.notAvailable;
  const items = loadedWallpapers.map((wallpaper) => ({
    ssd: wallpaper.Ssd,
    imageId: wallpaper.imageId,
    fullDate: formatArchiveDate(locale, wallpaper.Ssd, wallpaper.FullDateString),
    title: wallpaper.ImageContent?.Title ?? dictionary.untitled,
    copyright: wallpaper.ImageContent?.Copyright,
    description: wallpaper.ImageContent?.Description ?? dictionary.noDescription,
    previewUrl: toAbsoluteUrl(wallpaper.ImageContent?.Image?.Url),
    wallpaperUrl: toAbsoluteUrl(wallpaper.ImageContent?.Image?.Wallpaper),
    detailHref: createDetailHref(locale, wallpaper.Ssd),
  }));

  return (
    <main className="editorial-page-shell min-h-screen overflow-x-clip px-4 pb-12 pt-5 text-stone-100 sm:px-6 sm:pt-7 lg:px-8">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: dictionary.siteTitle,
        description: dictionary.siteDescription,
        url: siteUrl(localizePath(locale)),
        mainEntity: {
          "@type": "ItemList",
          itemListElement: items.map((item, index) => ({
            "@type": "ListItem", position: start + index + 1,
            url: siteUrl(item.detailHref), name: item.title,
          })),
        },
      }} />
      <ScrollRestorer storageKey={waterfallPath} />
      <ScrollToTopButton
        label={dictionary.backToTop}
        showPosition
        totalCount={wallpapers.length}
      />
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 sm:gap-7 has-[[data-waterfall-wide=true]]:max-w-none">
        <header className="flex flex-col gap-6 sm:gap-8">
          <div className="editorial-topbar flex flex-wrap items-center justify-between gap-3">
            <div className="editorial-brand-mark min-w-0">
              <p className="theme-eyebrow truncate text-xs uppercase tracking-[0.26em] sm:text-sm sm:tracking-[0.28em]">
                {dictionary.archiveLabel}
              </p>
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
              <div className="min-w-0">
                <LocaleSwitcher
                  locale={locale}
                  pathname="/"
                  searchParams={Object.fromEntries(Object.entries(resolvedSearchParams).filter(([key]) => key !== "mode"))}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-10">
            <div className="max-w-3xl">
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                {dictionary.siteTitle}
              </h1>
              <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-stone-400 sm:text-[0.9375rem]">
                {dictionary.siteDescription}
              </p>
            </div>

            <dl className="editorial-metrics-ledger w-fit max-w-full shrink-0">
              <div className="editorial-metrics-cell">
                <dt className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-stone-500">
                  {dictionary.archived}
                </dt>
                <dd
                  data-display-text="true"
                  className="text-xl font-semibold tabular-nums tracking-tight text-stone-100 sm:text-2xl"
                >
                  {allWallpapers.length.toLocaleString(locale)}
                </dd>
              </div>
              <div className="editorial-metrics-cell">
                <dt className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-stone-500">
                  {dictionary.latest}
                </dt>
                <dd className="text-sm font-medium tabular-nums text-stone-100 sm:text-base">
                  {latestDate}
                </dd>
              </div>
            </dl>
          </div>
        </header>

        <WaterfallFilters
          locale={locale}
          filters={filters}
          allWallpapers={allWallpapers}
          items={searchedWallpapers}
        />

        {wallpapers.length === 0 ? <p className="py-12 text-center text-stone-400">{dictionary.emptyTitle}</p> : null}
        <WaterfallGallery
          key={`${locale}:${wallpaperFilterParams(filters).toString()}`}
          dictionary={{
            waterfallCollapseDescription: dictionary.waterfallCollapseDescription,
            waterfallExpandDescription: dictionary.waterfallExpandDescription,
            waterfallLoadingMore: dictionary.waterfallLoadingMore,
            waterfallLoaded: dictionary.waterfallLoaded,
            waterfallLoading: dictionary.waterfallLoading,
            waterfallLoadFailed: dictionary.waterfallLoadFailed,
            waterfallRetry: dictionary.waterfallRetry,
            waterfallLoadPrevious: dictionary.waterfallLoadPrevious,
            waterfallLoadMore: dictionary.waterfallLoadMore,
            waterfallBatchSize: dictionary.waterfallBatchSize,
            noDescription: dictionary.noDescription,
            noPreviewImage: dictionary.noPreviewImage,
          }}
          initialPage={currentPage}
          items={items}
          locale={locale}
          storageKey={waterfallPath}
          totalCount={wallpapers.length}
          totalPages={totalPages}
          filters={filters}
        />
      </div>
    </main>
  );
}
