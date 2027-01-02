import HomeBreadcrumbLink from "@/components/home-breadcrumb-link";
import { localizePath, type Locale } from "@/lib/i18n";
import { taxonomyUiLabel } from "@/lib/taxonomy-ui-labels";
import { taxonomyLabel } from "@/lib/taxonomy-labels";

export default function DetailTaxonomy({ category, tags, countries = [], locale }: {
  category: string;
  tags: string[];
  countries?: string[];
  locale: Locale;
}) {
  return (
    <div className="px-5 pt-5 sm:px-6 lg:px-8">
      <nav aria-label={`${taxonomyUiLabel("countries", locale)} / ${taxonomyUiLabel("categories", locale)} / ${taxonomyUiLabel("tags", locale)}`}
        className="flex flex-wrap items-center gap-2 pb-1 text-xs">
        {countries.map((country) => (
          <HomeBreadcrumbLink prefetch={false} key={country} href={localizePath(locale, `?${new URLSearchParams({ country })}`)}
            className="detail-taxonomy-pill detail-taxonomy-pill-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
            {taxonomyLabel(country, locale, "country")}
          </HomeBreadcrumbLink>
        ))}
        <HomeBreadcrumbLink prefetch={false} href={localizePath(locale, `?${new URLSearchParams({ category })}`)}
          className="detail-taxonomy-pill detail-taxonomy-pill-accent shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
          {taxonomyLabel(category, locale, "category")}
        </HomeBreadcrumbLink>
        {tags.map((tag) => (
          <HomeBreadcrumbLink prefetch={false} key={tag} href={localizePath(locale, `?${new URLSearchParams({ tag })}`)}
            className="detail-taxonomy-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
            {taxonomyLabel(tag, locale, "tag")}
          </HomeBreadcrumbLink>
        ))}
      </nav>
    </div>
  );
}
