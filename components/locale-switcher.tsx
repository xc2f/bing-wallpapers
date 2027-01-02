"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import ResponsivePanel from "@/components/responsive-panel";
import { locales, type Locale } from "@/lib/i18n-locales";

const localeShortLabels: Record<Locale, string> = {
  en: "EN",
  zh: "中文",
  es: "ES",
  fr: "FR",
  de: "DE",
  ja: "日本語",
  ko: "KO",
};

const localeNativeNames: Record<Locale, string> = {
  en: "English",
  zh: "简体中文",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  ja: "日本語",
  ko: "한국어",
};

const localeHtmlLang: Record<Locale, string> = {
  en: "en",
  zh: "zh-CN",
  es: "es",
  fr: "fr",
  de: "de",
  ja: "ja",
  ko: "ko",
};

const switcherTriggerLabels: Record<Locale, { trigger: string; dialog: string }> = {
  en: { trigger: "Language", dialog: "Choose language" },
  zh: { trigger: "语言", dialog: "选择语言" },
  es: { trigger: "Idioma", dialog: "Elegir idioma" },
  fr: { trigger: "Langue", dialog: "Choisir la langue" },
  de: { trigger: "Sprache", dialog: "Sprache wählen" },
  ja: { trigger: "言語", dialog: "言語を選択" },
  ko: { trigger: "언어", dialog: "언어 선택" },
};

interface LocaleSwitcherProps {
  locale: Locale;
  pathname?: string;
  languagePaths?: Record<Locale, string>;
  searchParams?: Record<string, string | string[] | undefined>;
}

function buildLocaleHref(
  option: Locale,
  currentLocale: Locale,
  query: URLSearchParams,
  pathname?: string,
  languagePaths?: Record<Locale, string>,
) {
  const targetQuery = new URLSearchParams(query);
  targetQuery.delete("mode");
  if (option !== currentLocale) {
    targetQuery.delete("page");
    if (targetQuery.get("from") === "slideshow") {
      targetQuery.delete("from");
    }
  }
  const search = targetQuery.toString();

  if (languagePaths) {
    const path = languagePaths[option];
    return path.includes("/wallpaper/") && search ? `${path}?${search}` : path;
  }

  const normalized = !pathname || pathname === "/"
    ? ""
    : pathname.startsWith("/")
      ? pathname
      : `/${pathname}`;
  return `/${option}${normalized}${search ? `?${search}` : ""}`;
}

export default function LocaleSwitcher({
  locale,
  pathname,
  languagePaths,
  searchParams,
}: LocaleSwitcherProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const copy = switcherTriggerLabels[locale];

  const query = new URLSearchParams();
  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => {
      if (typeof value === "string" && value) {
        query.set(key, value);
      } else if (Array.isArray(value)) {
        value.filter(Boolean).forEach((item) => query.append(key, item));
      }
    });
  }

  function closePanel({ restoreFocus = false } = {}) {
    setOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus({ preventScroll: true });
      });
    }
  }

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        closePanel({ restoreFocus: true });
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (window.matchMedia("(max-width: 639px)").matches) return;

    const frame = window.requestAnimationFrame(() => {
      const active = panelRef.current?.querySelector<HTMLAnchorElement>(
        "[data-locale-option][aria-current='true']"
      ) ?? panelRef.current?.querySelector<HTMLAnchorElement>("[data-locale-option]");
      active?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  function handlePanelKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!panelRef.current) return;
    const links = Array.from(
      panelRef.current.querySelectorAll<HTMLAnchorElement>("[data-locale-option]")
    );
    if (!links.length) return;

    const currentIndex = links.findIndex((item) => item === document.activeElement);

    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % links.length;
      links[nextIndex]?.focus();
      return;
    }

    if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      const nextIndex = currentIndex < 0 ? links.length - 1 : (currentIndex - 1 + links.length) % links.length;
      links[nextIndex]?.focus();
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      links[0]?.focus();
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      links[links.length - 1]?.focus();
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${copy.trigger}: ${localeNativeNames[locale]}`}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex min-h-9 items-center justify-between gap-2 rounded-full bg-[rgb(var(--theme-overlay-rgb)/0.035)] px-3 text-xs font-medium text-[rgb(var(--theme-text-soft-rgb))] transition theme-button-hover hover:text-[rgb(var(--theme-text-strong-rgb))] focus-visible:bg-[rgb(var(--theme-overlay-rgb)/0.08)] focus-visible:text-[rgb(var(--theme-text-strong-rgb))] focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgb(var(--theme-accent-ring-rgb)/0.2)]"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
            <path
              d="M2.5 4.25h7m-3.5-1.75v1.75m-2.1 0c.35 2.15 1.8 4.15 3.95 5.25m.65-5.25c-.45 2.1-1.9 4.1-4.25 5.25m4.55 3.75 2.35-5.5 2.35 5.5m-3.95-1.7h3.2"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="truncate">{localeShortLabels[locale]}</span>
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className={`h-4 w-4 shrink-0 text-stone-500 transition ${open ? "rotate-180" : ""}`}
          fill="none"
        >
          <path
            d="M4.5 6.25L8 9.75l3.5-3.5"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <ResponsivePanel
        open={open}
        onClose={() => closePanel({ restoreFocus: true })}
        id={panelId}
        label={copy.dialog}
        contentRef={panelRef}
        returnFocusRef={triggerRef}
        className="selection-menu-panel locale-switcher-menu right-0 z-30"
      >
        <nav aria-label={copy.dialog} onKeyDown={handlePanelKeyDown} className="p-1.5">
          {locales.map((option) => {
            const isActive = option === locale;
            const href = buildLocaleHref(option, locale, query, pathname, languagePaths);
            return (
              <Link
                key={option}
                href={href}
                lang={localeHtmlLang[option]}
                prefetch={false}
                replace
                data-locale-option
                aria-current={isActive ? "true" : undefined}
                onClick={() => setOpen(false)}
                className="selection-menu-option flex w-full items-center justify-between gap-4 text-left transition"
              >
                <span>{localeNativeNames[option]}</span>
                <span className="text-xs opacity-65">{localeShortLabels[option]}</span>
              </Link>
            );
          })}
        </nav>
      </ResponsivePanel>
    </div>
  );
}
