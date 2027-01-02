"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { resizeBingImage } from "@/lib/bing-image";

interface DetailAmbientBackgroundProps {
  children: ReactNode;
  imageUrl?: string;
}

interface AmbientColor {
  red: number;
  green: number;
  blue: number;
}

const ambientColorCache = new Map<string, AmbientColor>();
const MAX_AMBIENT_CACHE_SIZE = 64;
const AMBIENT_SESSION_STORAGE_KEY = "bing-wallpapers:ambient-colors";
let hydratedSessionCache = false;

function hydrateAmbientCacheFromSession() {
  if (hydratedSessionCache || typeof window === "undefined") return;
  hydratedSessionCache = true;
  try {
    const raw = window.sessionStorage.getItem(AMBIENT_SESSION_STORAGE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw) as unknown;
    if (!Array.isArray(entries)) return;
    for (const entry of entries) {
      if (
        Array.isArray(entry) &&
        typeof entry[0] === "string" &&
        Array.isArray(entry[1]) &&
        entry[1].length === 3 &&
        entry[1].every((channel) => typeof channel === "number" && Number.isFinite(channel))
      ) {
        ambientColorCache.set(entry[0], {
          red: entry[1][0],
          green: entry[1][1],
          blue: entry[1][2],
        });
      }
    }
  } catch {
    // Ignore unavailable or malformed sessionStorage.
  }
}

function persistAmbientCacheToSession() {
  if (typeof window === "undefined") return;
  try {
    const serialized = [...ambientColorCache.entries()].map(([url, color]) => [
      url,
      [color.red, color.green, color.blue],
    ]);
    window.sessionStorage.setItem(AMBIENT_SESSION_STORAGE_KEY, JSON.stringify(serialized));
  } catch {
    // Ignore quota or privacy-mode storage errors.
  }
}

function readCachedAmbientColor(url?: string): AmbientColor | null {
  if (!url) return null;
  hydrateAmbientCacheFromSession();
  return ambientColorCache.get(url) ?? null;
}

function cacheAmbientColor(url: string, color: AmbientColor) {
  hydrateAmbientCacheFromSession();
  if (ambientColorCache.size >= MAX_AMBIENT_CACHE_SIZE && !ambientColorCache.has(url)) {
    const oldestKey = ambientColorCache.keys().next().value;
    if (oldestKey !== undefined) ambientColorCache.delete(oldestKey);
  }
  ambientColorCache.set(url, color);
  persistAmbientCacheToSession();
}

function clampChannel(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function normalizeAmbientColor(color: AmbientColor) {
  const brightness = (color.red * 299 + color.green * 587 + color.blue * 114) / 1000;
  const targetBrightness = 150;
  const multiplier = brightness > 0 ? targetBrightness / brightness : 1;

  return {
    red: clampChannel(color.red * multiplier),
    green: clampChannel(color.green * multiplier),
    blue: clampChannel(color.blue * multiplier),
  };
}

function shiftAmbientColor(color: AmbientColor, redShift: number, greenShift: number, blueShift: number) {
  return {
    red: clampChannel(color.red + redShift),
    green: clampChannel(color.green + greenShift),
    blue: clampChannel(color.blue + blueShift),
  };
}

export default function DetailAmbientBackground({
  children,
  imageUrl,
}: DetailAmbientBackgroundProps) {
  const ambientImageUrl = imageUrl ? resizeBingImage(imageUrl, 320, 180) : undefined;
  const [ambientColor, setAmbientColor] = useState<AmbientColor | null>(() =>
    readCachedAmbientColor(ambientImageUrl)
  );

  useEffect(() => {
    if (!ambientImageUrl) {
      setAmbientColor(null);
      return;
    }

    const cached = readCachedAmbientColor(ambientImageUrl);
    if (cached) {
      setAmbientColor(cached);
      return;
    }

    let cancelled = false;
    let idleHandle: number | undefined;
    let timeoutHandle: number | undefined;
    const image = new Image();

    image.decoding = "async";
    image.fetchPriority = "low";
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";

    image.onload = () => {
      if (cancelled) {
        return;
      }

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      if (!context) {
        setAmbientColor(null);
        return;
      }

      const sampleWidth = 32;
      const sampleHeight = 32;

      canvas.width = sampleWidth;
      canvas.height = sampleHeight;
      context.drawImage(image, 0, 0, sampleWidth, sampleHeight);

      let data: Uint8ClampedArray;
      try {
        data = context.getImageData(0, 0, sampleWidth, sampleHeight).data;
      } catch {
        setAmbientColor(null);
        return;
      }
      let red = 0;
      let green = 0;
      let blue = 0;
      let totalWeight = 0;

      for (let index = 0; index < data.length; index += 4) {
        const alpha = data[index + 3] / 255;
        if (alpha <= 0) {
          continue;
        }

        const pixelRed = data[index];
        const pixelGreen = data[index + 1];
        const pixelBlue = data[index + 2];
        const luminance = (pixelRed * 299 + pixelGreen * 587 + pixelBlue * 114) / 1000;
        const weight = alpha * (0.35 + luminance / 255);

        red += pixelRed * weight;
        green += pixelGreen * weight;
        blue += pixelBlue * weight;
        totalWeight += weight;
      }

      if (!totalWeight) {
        setAmbientColor(null);
        return;
      }

      const normalized = normalizeAmbientColor({
        red: red / totalWeight,
        green: green / totalWeight,
        blue: blue / totalWeight,
      });
      cacheAmbientColor(ambientImageUrl, normalized);
      setAmbientColor(normalized);
    };

    image.onerror = () => {
      if (!cancelled) {
        setAmbientColor(null);
      }
    };

    const startSampling = () => {
      if (!cancelled) {
        image.src = ambientImageUrl;
      }
    };

    // Defer ambient sampling slightly so the hero LCP image claims bandwidth and decode priority first.
    if ("requestIdleCallback" in window) {
      idleHandle = window.requestIdleCallback(startSampling, { timeout: 600 });
    } else {
      timeoutHandle = setTimeout(startSampling, 120) as unknown as number;
    }

    return () => {
      cancelled = true;
      if (idleHandle !== undefined && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== undefined) {
        window.clearTimeout(timeoutHandle);
      }
      image.onload = null;
      image.onerror = null;
      image.removeAttribute("src");
    };
  }, [ambientImageUrl]);

  const highlightColor = ambientColor
    ? shiftAmbientColor(ambientColor, 28, 10, -12)
    : null;
  const sideGlowColor = ambientColor
    ? shiftAmbientColor(ambientColor, -8, 18, 28)
    : null;
  const shadowColor = ambientColor
    ? shiftAmbientColor(ambientColor, -18, -6, 14)
    : null;

  const backgroundStyle = ambientColor && highlightColor && sideGlowColor && shadowColor
    ? {
        background: `
          radial-gradient(circle at 16% 10%, rgba(${highlightColor.red}, ${highlightColor.green}, ${highlightColor.blue}, 0.46), transparent 36%),
          radial-gradient(circle at 84% 16%, rgba(${sideGlowColor.red}, ${sideGlowColor.green}, ${sideGlowColor.blue}, 0.38), transparent 34%),
          radial-gradient(circle at 50% 82%, rgba(${shadowColor.red}, ${shadowColor.green}, ${shadowColor.blue}, 0.32), transparent 42%),
          linear-gradient(
            180deg,
            rgb(var(--theme-detail-ambient-base-top-rgb) / 0.58) 0%,
            rgb(var(--theme-detail-ambient-base-mid-rgb) / 0.74) 40%,
            rgb(var(--theme-detail-ambient-base-bottom-rgb) / 0.88) 100%
          )
        `,
      }
    : undefined;

  return (
    <div className="relative isolate overflow-hidden">
      {ambientImageUrl ? (
        <div
          aria-hidden="true"
          className="theme-detail-ambient-image pointer-events-none absolute inset-x-[-6%] top-0 h-[min(72rem,100%)] -z-10 scale-110 opacity-35 blur-3xl saturate-150"
          style={{
            backgroundImage: `url(${ambientImageUrl})`,
            backgroundPosition: "center",
            backgroundSize: "cover",
          }}
        />
      ) : null}
      <div
        aria-hidden="true"
        className="theme-detail-ambient-color pointer-events-none absolute inset-0 -z-10 transition-[background] duration-700 ease-out"
        style={backgroundStyle}
      />
      <div
        aria-hidden="true"
        className="theme-detail-ambient-topglow pointer-events-none absolute inset-x-[-10%] top-[-8%] h-[42rem] -z-10 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.16),rgba(255,255,255,0.04)_42%,transparent_72%)] opacity-85 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="theme-detail-ambient-sheen pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_42%),linear-gradient(180deg,rgba(255,255,255,0.04),transparent_22%)] mix-blend-screen opacity-80"
      />
      <div
        aria-hidden="true"
        className="theme-detail-ambient-shade pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.02),rgba(0,0,0,0.14)_34%,rgba(0,0,0,0.28)_100%)]"
      />
      <div
        aria-hidden="true"
        className="theme-detail-ambient-vignette pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0),rgba(0,0,0,0.14)_68%,rgba(0,0,0,0.32)_100%)]"
      />
      {children}
    </div>
  );
}
