"use client";

import { useEffect } from "react";
import {
  drawIosSplashToContext,
  getIosSplashSpecs,
  isIosBrowserEnvironment,
  type IosSplashSpec,
} from "@/lib/ios-splash";

const SESSION_CACHE_PREFIX = "bing-wallpapers:ios-splash:v1:";

function injectStartupLinks(entries: { media: string; href: string }[]) {
  const existing = document.head.querySelectorAll('link[rel="apple-touch-startup-image"][data-ios-splash]');
  existing.forEach((node) => node.remove());

  const fragment = document.createDocumentFragment();
  for (const { media, href } of entries) {
    const link = document.createElement("link");
    link.rel = "apple-touch-startup-image";
    link.media = media;
    link.href = href;
    link.setAttribute("data-ios-splash", "true");
    fragment.appendChild(link);
  }
  document.head.appendChild(fragment);
}

function renderSpecDataUrl(spec: IosSplashSpec, ratio: number): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawIosSplashToContext(ctx, spec.width, spec.height, ratio, spec.scheme);
  const url = canvas.toDataURL("image/png");
  canvas.width = 0;
  canvas.height = 0;
  return url;
}

export default function IosStartupImages() {
  useEffect(() => {
    const nav = window.navigator as Navigator & { standalone?: boolean };
    const standalone =
      nav.standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;

    if (
      !isIosBrowserEnvironment({
        userAgent: nav.userAgent,
        maxTouchPoints: nav.maxTouchPoints ?? 0,
        standalone,
      })
    ) {
      return;
    }

    const screenWidth = window.screen.width;
    const screenHeight = window.screen.height;
    const ratio = Math.max(1, Math.min(4, Math.round(window.devicePixelRatio || 1)));
    const specs = getIosSplashSpecs(screenWidth, screenHeight, ratio);
    const dw = Math.min(screenWidth, screenHeight);
    const dh = Math.max(screenWidth, screenHeight);
    const cacheKey = `${SESSION_CACHE_PREFIX}${dw}x${dh}@${ratio}`;

    try {
      const cached = window.sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as { media: string; href: string }[];
        if (
          Array.isArray(parsed) &&
          parsed.length === specs.length &&
          parsed.every((item) => typeof item?.media === "string" && typeof item?.href === "string" && item.href.startsWith("data:image/png;base64,"))
        ) {
          injectStartupLinks(parsed);
          return;
        }
      }
    } catch {
      // Fall back to fresh Canvas generation when sessionStorage is unavailable.
    }

    let cancelled = false;
    let idleHandle: number | undefined;
    let timeoutHandle: number | undefined;

    const generate = () => {
      if (cancelled) return;
      const entries: { media: string; href: string }[] = [];
      for (const spec of specs) {
        const href = renderSpecDataUrl(spec, ratio);
        if (!href) return;
        entries.push({ media: spec.media, href });
      }
      if (cancelled) return;
      injectStartupLinks(entries);
      try {
        window.sessionStorage.setItem(cacheKey, JSON.stringify(entries));
      } catch {
        // Ignore storage quota or private-mode restrictions.
      }
    };

    if ("requestIdleCallback" in window) {
      idleHandle = window.requestIdleCallback(generate, { timeout: 1000 });
    } else {
      timeoutHandle = setTimeout(generate, 120) as unknown as number;
    }

    return () => {
      cancelled = true;
      if (idleHandle !== undefined && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== undefined) {
        window.clearTimeout(timeoutHandle);
      }
    };
  }, []);

  return null;
}
