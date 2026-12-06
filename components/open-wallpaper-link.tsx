"use client";

import { useRef } from "react";
import { useWallpaperShortcut } from "@/lib/wallpaper-shortcuts";

export default function OpenWallpaperLink({ href, label }: { href: string; label: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useWallpaperShortcut("o", ref);

  return (
    <a
      ref={ref}
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-keyshortcuts="O"
      title={`${label} (O)`}
      className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 break-words rounded-full bg-amber-300 px-3 py-2 text-center text-sm font-semibold text-stone-950 shadow-[0_6px_20px_rgb(var(--theme-accent-solid-rgb)/0.22)] transition hover:bg-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--theme-accent-ring-rgb))]"
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0">
        <path d="M6.25 3.25H12.75V9.75M12.5 3.5L3.5 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{label}</span>
    </a>
  );
}
