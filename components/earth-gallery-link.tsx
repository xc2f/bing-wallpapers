"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { EARTH_PREVIEW_TEXTURE } from "@/lib/earth-surface";
import { localizePath, type Locale } from "@/lib/i18n";
import { clippedCornerRadii } from "@/lib/shared-image-transition";

const labels: Record<Locale, string> = {
  zh: "地球图集",
  en: "Explore Earth",
  es: "Atlas terrestre",
  fr: "Atlas terrestre",
  de: "Erde erkunden",
  ja: "地球の写真集",
  ko: "지구 사진집",
};

export type EarthTarget =
  | { kind: "image"; id: string }
  | { kind: "album"; id: string };

let previewPreloaded = false;

function EarthGalleryLinkContent({ text }: { text: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      {pending ? (
        <svg
          viewBox="0 0 20 20"
          className="earth-gallery-entry-loading h-5 w-5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7" opacity="0.22" />
          <path d="M10 3a7 7 0 0 1 7 7" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 20 20"
          className="h-5 w-5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7.5" />
          <ellipse cx="10" cy="10" rx="3.3" ry="7.5" />
          <path d="M2.5 10h15" />
        </svg>
      )}
      <span>{text}</span>
    </>
  );
}

export default function EarthGalleryLink({
  locale,
  label,
  imageId,
  target,
}: {
  locale: Locale;
  label?: string;
  imageId?: string;
  target?: EarthTarget;
}) {
  const router = useRouter();
  const prefetchedRef = useRef(false);
  const earthPath = localizePath(locale, "/earth");
  const resolvedTarget: EarthTarget | undefined = target ?? (imageId ? { kind: "image", id: imageId } : undefined);
  const href = resolvedTarget
    ? `${earthPath}?${resolvedTarget.kind}=${encodeURIComponent(resolvedTarget.id)}`
    : earthPath;

  function warmEarthRoute() {
    if (!prefetchedRef.current) {
      prefetchedRef.current = true;
      router.prefetch(earthPath);
    }
    if (!previewPreloaded && typeof window !== "undefined") {
      previewPreloaded = true;
      const preloadImage = new window.Image();
      preloadImage.decoding = "async";
      preloadImage.src = EARTH_PREVIEW_TEXTURE;
    }
  }

  return (
    <Link
      href={href}
      prefetch={false}
      onPointerEnter={warmEarthRoute}
      onFocus={warmEarthRoute}
      onNavigate={() => {
        try {
          sessionStorage.setItem("earth-return-path", window.location.href);
          if (resolvedTarget?.kind === "image") {
            const image = document.querySelector<HTMLImageElement>(".detail-transition-image");
            if (image) {
              const rect = image.getBoundingClientRect();
              sessionStorage.setItem("earth-return-image-transition", JSON.stringify({
                pathname: earthPath,
                imageId: resolvedTarget.id,
                src: image.currentSrc || image.src,
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
                radius: clippedCornerRadii(image),
                createdAt: Date.now(),
              }));
            }
          }
        } catch {
          // Storage may be disabled.
        }
      }}
      className="earth-gallery-entry inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
    >
      <EarthGalleryLinkContent text={label ?? labels[locale]} />
    </Link>
  );
}
