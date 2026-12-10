/**
 * Strip binary image/audio embeds and local media references from markdown.
 * Replaces with [Image: alt] or [Image removed] placeholders.
 * Preserves external URL images and LaTeX math.
 */
export function stripImageEmbeds(md) {
  // Strip base64 data URI embeds (images, audio, etc.)
  const text = md.replace(/!\[([^\]]*)\]\(data:[^)]+\)/g, (_, alt) => imagePlaceholder(alt));

  // Strip Pandoc/converter media directory references
  const localImage = /!\[([^\]]*)\]\(media\//g;
  let result = "";
  let copiedThrough = 0;
  let match;
  while ((match = localImage.exec(text)) !== null) {
    const destinationStart = localImage.lastIndex;
    const end = findClosingParen(text, destinationStart);
    if (end <= destinationStart) continue;

    result += text.slice(copiedThrough, match.index) + imagePlaceholder(match[1]);
    copiedThrough = end + 1;
    localImage.lastIndex = copiedThrough;
  }
  return result + text.slice(copiedThrough);
}

function findClosingParen(text, start) {
  let depth = 1;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (char === "\\") {
      i++;
    } else if (char === "(") {
      depth++;
    } else if (char === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function imagePlaceholder(alt) {
  const label = alt.trim();
  return label ? `[Image: ${label}]` : "[Image removed]";
}
