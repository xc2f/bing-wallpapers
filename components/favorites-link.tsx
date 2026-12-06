import FavoriteIcon from "@/components/favorite-icon";
import Link from "next/link";
import { favoriteLabels } from "@/lib/favorite-labels";
import { localizePath, type Locale } from "@/lib/i18n";

export default function FavoritesLink({ locale, hidden }: { locale: Locale; hidden: boolean }) {
  return (
    <Link href={localizePath(locale, "/favorites")}
      className={`inline-flex min-h-9 items-center gap-2 rounded-full bg-[rgb(var(--theme-overlay-rgb)/0.04)] px-3.5 py-1.5 text-sm font-medium text-stone-100 transition-colors duration-200 theme-button-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--theme-accent-ring-rgb))] ${hidden ? "invisible" : ""}`}>
      <FavoriteIcon />
      {favoriteLabels[locale].page}
    </Link>
  );
}
