import FavoriteIcon from "@/components/favorite-icon";
import Link from "next/link";
import { favoriteLabels } from "@/lib/favorite-labels";
import { localizePath, type Locale } from "@/lib/i18n";

export default function FavoritesLink({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
}) {
  const label = favoriteLabels[locale].page;
  return (
    <Link
      href={localizePath(locale, "/favorites")}
      aria-label={compact ? label : undefined}
      title={compact ? label : undefined}
      className={`pointer-events-auto inline-flex items-center gap-2 rounded-full text-sm font-medium transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--theme-accent-ring-rgb))] ${
        compact
          ? "theme-floating-control min-h-[2.375rem] border px-3 py-2 backdrop-blur sm:px-3.5"
          : "min-h-9 bg-[rgb(var(--theme-overlay-rgb)/0.04)] px-3.5 py-1.5 text-stone-100 theme-button-hover"
      }`}
    >
      <FavoriteIcon />
      <span className={compact ? "hidden sm:inline" : undefined}>{label}</span>
    </Link>
  );
}
