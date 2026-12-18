import { BING_GALLERY_READER_SKILL } from "@/lib/agent-skills";

export const dynamic = "force-static";

export function GET() {
  return new Response(BING_GALLERY_READER_SKILL.content, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
