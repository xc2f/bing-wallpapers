"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import BackArrowIcon from "@/components/back-arrow-icon";
import { useWallpaperShortcut } from "@/lib/wallpaper-shortcuts";

interface SmartBackButtonProps {
  fallbackHref: string;
  label: string;
  scroll?: boolean;
  onBeforeNavigate?: () => void;
}

export default function SmartBackButton({
  fallbackHref,
  label,
  scroll = false,
  onBeforeNavigate,
}: SmartBackButtonProps) {
  const router = useRouter();
  const buttonRef = useRef<HTMLButtonElement>(null);
  useWallpaperShortcut("backspace", buttonRef);

  function handleClick() {
    onBeforeNavigate?.();
    router.push(fallbackHref, { scroll });
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-keyshortcuts="Backspace"
      title={`${label} (Backspace)`}
      onClick={handleClick}
      className="theme-button-hover group -mx-2 inline-flex min-h-9 w-fit max-w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-xs font-medium text-stone-400 transition-colors hover:text-amber-200 focus-visible:text-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--theme-accent-ring-rgb))] sm:min-h-8 sm:text-sm"
    >
      <BackArrowIcon
        size={15}
        className="motion-safe:transition-transform motion-safe:duration-150 [@media(hover:hover)]:group-hover:-translate-x-0.5"
      />
      <span className="truncate">{label}</span>
    </button>
  );
}
