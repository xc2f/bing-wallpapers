export interface AgentSkillDefinition {
  name: string;
  type: "skill-md";
  description: string;
  content: string;
}

export const BING_GALLERY_READER_SKILL: AgentSkillDefinition = {
  name: "bing-gallery-reader",
  type: "skill-md",
  description:
    "Search, filter, and read multilingual Bing daily wallpaper archives from Bing Gallery (bing.xc2f.com) via public JSON APIs and Markdown content negotiation.",
  content: `---
name: bing-gallery-reader
description: Search, filter, and read multilingual Bing daily wallpaper archives from Bing Gallery (bing.xc2f.com) via public JSON APIs and Markdown content negotiation.
---

# Bing Gallery Reader Skill

Use this workflow when searching or reading wallpapers on **Bing Gallery** (\`https://bing.xc2f.com\`).

## 1. Discover site structure

- Fetch \`https://bing.xc2f.com/llms.txt\` for localized entry points and API summaries.
- Fetch \`https://bing.xc2f.com/.well-known/api-catalog\` (RFC 9727) and \`https://bing.xc2f.com/openapi.json\` for the machine-readable schema.
- Supported locales: \`en\`, \`zh\`, \`es\`, \`fr\`, \`de\`, \`ja\`, \`ko\`.

## 2. Search and filter via JSON APIs

- List valid filter IDs first if filtering by category, tag, or country:
  \`GET https://bing.xc2f.com/api/filters?locale=en\`
- Query the archive:
  \`GET https://bing.xc2f.com/api/waterfall?locale=en&q=title%3Alake&page=1\`
  Supports \`q\` (phrases, \`title:\`, \`desc:\`, \`date:YYYY-MM-DD..YYYY-MM-DD\`, uppercase \`AND\`/\`OR\`/\`NOT\`), \`year\`, \`month\`, \`category\`, \`tag\`, \`country\`, and \`page\`.
- Read full wallpaper metadata (including coordinates, quick facts, and image URLs):
  \`GET https://bing.xc2f.com/api/wallpapers/{locale}/{ssd}\`

## 3. Read pages as clean Markdown or plain text

- Send \`Accept: text/markdown\` to \`/\`, \`/{locale}\`, \`/{locale}/earth\`, or \`/{locale}/wallpaper/{ssd}\`:
  \`\`\`bash
  curl -H "Accept: text/markdown" https://bing.xc2f.com/en/wallpaper/20261029
  \`\`\`
- Or append \`/text\` to any localized wallpaper detail URL for UTF-8 plain text.

## 4. Respect Content Signals

Check \`https://bing.xc2f.com/robots.txt\` and \`Content-Signal\` headers (\`search=yes, ai-input=yes, ai-train=no\`).
`,
};

export const AGENT_SKILLS: AgentSkillDefinition[] = [BING_GALLERY_READER_SKILL];

export async function sha256Digest(content: string): Promise<string> {
  const bytes = new TextEncoder().encode(content);
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `sha256:${hex}`;
}
