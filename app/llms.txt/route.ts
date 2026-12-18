import { CONTENT_SIGNAL_HEADER } from "@/lib/markdown-negotiation";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const body = [
    "# Bing Gallery",
    "",
    "> Bing Gallery is a multilingual archive of Bing daily wallpapers with search, country/category/tag filters, an interactive Earth globe view, and structured JSON/Markdown/plain-text endpoints.",
    ">",
    "> Bing 图库是一个多语言 Bing 每日壁纸档案库，支持全文与日期检索、国家/分类/标签筛选、交互式地球视图，以及结构化 JSON / Markdown / 纯文本接口。",
    "",
    "Send `Accept: text/markdown` to `/`, `/{locale}`, `/{locale}/earth`, or `/{locale}/wallpaper/{ssd}` to receive clean Markdown with `X-Markdown-Tokens` and `Content-Signal` headers. Supported locales: `en`, `zh`, `es`, `fr`, `de`, `ja`, `ko`.",
    "",
    "## Localized Entry Points",
    "",
    `- [English Gallery](${siteUrl("/en")}): Browse and filter wallpapers in English.`,
    `- [中文图库](${siteUrl("/zh")}): 浏览与检索中文壁纸档案。`,
    `- [Earth View (EN)](${siteUrl("/en/earth")}): Browse wallpapers grouped by country and space albums.`,
    `- [地球视图 (ZH)](${siteUrl("/zh/earth")}): 按国家与太空专辑浏览壁纸。`,
    "",
    "## Public APIs & Discovery",
    "",
    `- [Search API](${siteUrl("/api/waterfall?locale=en&page=1")}): Paginated JSON search supporting \`q\`, \`year\`, \`month\`, \`category\`, \`tag\`, and \`country\`.`,
    `- [Filter Options API](${siteUrl("/api/filters?locale=en")}): Valid localized category, tag, and country filter IDs with counts.`,
    `- [Wallpaper Detail API](${siteUrl("/api/wallpapers/en/20261029")}): JSON detail with title, description, quick fact, coordinates, and image URLs.`,
    `- [API Guide](${siteUrl("/api-guide.txt")}): Plain-text guide to search syntax, filters, and detail endpoints.`,
    `- [OpenAPI 3.1](${siteUrl("/openapi.json")}): Machine-readable OpenAPI specification.`,
    `- [API Catalog](${siteUrl("/.well-known/api-catalog")}): RFC 9727 API catalog.`,
    `- [Agent Skills Index](${siteUrl("/.well-known/agent-skills/index.json")}): Agent Skills discovery index.`,
    `- [Sitemap](${siteUrl("/sitemap.xml")}): Full archive sitemap.`,
    "",
  ].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Signal": CONTENT_SIGNAL_HEADER,
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
