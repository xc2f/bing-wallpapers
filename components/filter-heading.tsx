import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { taxonomyUiLabel } from "@/lib/taxonomy-ui-labels";

export default function FilterHeading({ locale, children, compact = false }: { locale: Locale; children?: ReactNode; compact?: boolean }) {
  return (
    <div className={`filter-heading flex min-h-9 items-center justify-between gap-3 ${compact ? "filter-heading-compact" : ""}`}>
      <div className="min-w-0">
        {compact ? (
          <h2 className="inline-flex items-center gap-2">
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0 text-[rgb(var(--theme-accent-text-rgb))]">
              <path d="M2.5 4h11M4.5 8h7M6.5 12h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            <span>{taxonomyUiLabel("filters", locale)}</span>
          </h2>
        ) : <>
        <p className="filter-eyebrow"><span aria-hidden="true" />{taxonomyUiLabel("filters", locale)}</p>
        <h2 className="filter-title">{taxonomyUiLabel("explore", locale)}</h2>
        <p className="filter-description">{taxonomyUiLabel("exploreHint", locale)}</p>
        </>}
      </div>
      {children}
    </div>
  );
}
