export type SplashColorScheme = "light" | "dark";

export interface IosSplashSpec {
  width: number;
  height: number;
  media: string;
  scheme: SplashColorScheme;
  orientation: "portrait" | "landscape";
}

// Exact 15x16 bitmask for the XC@F pixel-art mark.
export const XCAF_LOGO_ROWS = [
  15459, 26211, 822, 796, 822, 26211, 15459, 0,
  0, 32574, 833, 861, 16213, 893, 769, 830,
] as const;

// Exact 26x14 bitmask for the BING corner badge (1 = badge background, 0 = cutout glyph).
export const BING_BADGE_ROWS = [
  67108863, 67108863, 67108863, 67108863,
  59621511, 58039159, 66411511, 51731335, 58022775, 66444279, 59629767,
  67108863, 67108863, 67108863,
] as const;

export const SPLASH_THEMES: Record<SplashColorScheme, {
  background: string;
  mark: string;
  badge: string;
  wordmark: string;
}> = {
  dark: {
    background: "#08080a",
    mark: "#f2f0ec",
    badge: "#f2f0ec",
    wordmark: "#e0deda",
  },
  light: {
    background: "#f6f3ec",
    mark: "#1c1917",
    badge: "#1c1917",
    wordmark: "#2d2a28",
  },
};

export function isIosBrowserEnvironment({
  userAgent,
  maxTouchPoints,
  standalone,
}: {
  userAgent: string;
  maxTouchPoints: number;
  standalone?: boolean;
}): boolean {
  if (standalone) return false;
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  // iPadOS 13+ Safari reports a desktop Macintosh UA with multi-touch support.
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

export function getIosSplashSpecs(
  screenWidth: number,
  screenHeight: number,
  devicePixelRatio: number,
): IosSplashSpec[] {
  const dw = Math.max(1, Math.round(Math.min(screenWidth, screenHeight)));
  const dh = Math.max(1, Math.round(Math.max(screenWidth, screenHeight)));
  const ratio = Math.max(1, Math.min(4, Math.round(devicePixelRatio || 1)));
  const isTablet = dw >= 700;
  const orientations: readonly ("portrait" | "landscape")[] = isTablet
    ? ["portrait", "landscape"]
    : ["portrait"];
  const schemes: readonly SplashColorScheme[] = ["light", "dark"];

  const specs: IosSplashSpec[] = [];
  for (const orientation of orientations) {
    const width = (orientation === "portrait" ? dw : dh) * ratio;
    const height = (orientation === "portrait" ? dh : dw) * ratio;
    for (const scheme of schemes) {
      specs.push({
        width,
        height,
        scheme,
        orientation,
        media: `(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: ${orientation}) and (prefers-color-scheme: ${scheme})`,
      });
    }
  }
  return specs;
}

export interface MinimalSplashContext2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
}

export function drawIosSplashToContext(
  ctx: MinimalSplashContext2D,
  width: number,
  height: number,
  devicePixelRatio: number,
  scheme: SplashColorScheme,
  title = "Bing Gallery",
) {
  const theme = SPLASH_THEMES[scheme];
  const ratio = Math.max(1, Math.min(4, devicePixelRatio || 1));
  const scale = ratio / 3;

  // 1. Solid theme background matching SiteDocument startup colors.
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);

  // 2. Geometry scaled identically to the 3x reference splash layout (1179x2556).
  const cell = 13 * scale;
  const markWidth = 15 * cell;
  const iconTotalHeight = 224 * scale;
  const fontSize = Math.round(28 * ratio);
  const gapToBaseline = Math.round(46 * ratio);
  const totalBlockHeight = iconTotalHeight + gapToBaseline + Math.round(fontSize * 0.25);

  const originX = Math.round((width - markWidth) / 2);
  const originY = Math.round((height - totalBlockHeight) / 2 - 7 * ratio);

  // 3. Draw XC@F pixel-art cells without subpixel gaps.
  ctx.fillStyle = theme.mark;
  for (let row = 0; row < XCAF_LOGO_ROWS.length; row++) {
    const mask = XCAF_LOGO_ROWS[row];
    if (!mask) continue;
    const y0 = Math.round(originY + row * cell);
    const y1 = Math.round(originY + (row + 1) * cell);
    let col = 0;
    while (col < 15) {
      if (((mask >> col) & 1) === 0) {
        col++;
        continue;
      }
      let end = col + 1;
      while (end < 15 && ((mask >> end) & 1) === 1) end++;
      const x0 = Math.round(originX + col * cell);
      const x1 = Math.round(originX + end * cell);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      col = end;
    }
  }

  // 4. Draw BING corner badge at bottom-right of the mark.
  const badgePixel = 2 * scale;
  const badgeOriginX = originX + 168 * scale;
  const badgeOriginY = originY + 196 * scale;
  ctx.fillStyle = theme.badge;
  for (let row = 0; row < BING_BADGE_ROWS.length; row++) {
    const mask = BING_BADGE_ROWS[row];
    const y0 = Math.round(badgeOriginY + row * badgePixel);
    const y1 = Math.round(badgeOriginY + (row + 1) * badgePixel);
    let col = 0;
    while (col < 26) {
      if (((mask >> col) & 1) === 0) {
        col++;
        continue;
      }
      let end = col + 1;
      while (end < 26 && ((mask >> end) & 1) === 1) end++;
      const x0 = Math.round(badgeOriginX + col * badgePixel);
      const x1 = Math.round(badgeOriginX + end * badgePixel);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      col = end;
    }
  }

  // 5. Draw serif wordmark centered below the mark.
  ctx.fillStyle = theme.wordmark;
  ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", Times, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(title, Math.round(width / 2), Math.round(originY + iconTotalHeight + gapToBaseline));
}
