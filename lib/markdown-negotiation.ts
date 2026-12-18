export const CONTENT_SIGNAL_HEADER = "search=yes, ai-input=yes, ai-train=no";

export function acceptsMarkdown(accept: string | null) {
  return (accept ?? "").split(",").some((range) => {
    const [type, ...parameters] = range.split(";");
    if (type.trim().toLowerCase() !== "text/markdown") return false;
    const quality = parameters.find((parameter) => /^\s*q\s*=/i.test(parameter));
    if (!quality) return true;
    const weight = quality.slice(quality.indexOf("=") + 1).trim();
    return /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(weight) && Number(weight) > 0;
  });
}

export function estimateMarkdownTokens(markdown: string): number {
  let cjkChars = 0;
  for (let i = 0; i < markdown.length; i++) {
    const code = markdown.charCodeAt(i);
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef)
    ) {
      cjkChars++;
    }
  }
  const otherChars = markdown.length - cjkChars;
  return Math.max(1, Math.ceil(cjkChars * 1.2 + otherChars / 4));
}
