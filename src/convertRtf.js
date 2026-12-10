/**
 * Browser-side RTF to Markdown converter (basic quality).
 *
 * Strips RTF control words and extracts text content.
 * Preserves basic structure (paragraphs) but loses most formatting.
 * For full-quality conversion, use the local API server (Pandoc).
 */

const CONTROL_TEXT = {
  par: "\n\n",
  line: "\n",
  tab: "\t",
  emdash: "\u2014",
  endash: "\u2013",
  lquote: "\u2018",
  rquote: "\u2019",
  ldblquote: "\u201C",
  rdblquote: "\u201D",
  bullet: "\u2022",
};

const RTF_TOKEN = new RegExp([
  /\{(?<destination>\\(?:fonttbl|colortbl|stylesheet|info|pict|object|rsidtbl|generator|mmathPr|themedata|colorschememapping|datastore|latentstyles)\b|\\\*\\[A-Za-z]+)?/,
  /\}/,
  /\\(?<literal>[\\{}])/,
  /\\'(?<hex>[0-9a-fA-F]{2})/,
  /\\uc(?<width>\d+) ?/,
  /\\u(?<decimal>-?\d+) ?/,
  /\\(?<layout>par|line|tab)\b\s*/,
  /\\(?<punctuation>emdash|endash|lquote|rquote|ldblquote|rdblquote|bullet)\b/,
  /\\[A-Za-z]+-?\d*\s?/,
  /(?<symbol>\\[^A-Za-z\r\n])/,
  /(?<sourceLineBreak>\r\n?|\n)/,
  /(?<plainText>[^\\{}\r\n]+|\\)/,
].map(pattern => pattern.source).join("|"), "g");

/**
 * Strip RTF control sequences and return plain text.
 */
function stripRtf(rtfString) {
  const output = [];
  const groups = [{ fallbackWidth: 1, ignored: false }];
  let fallbackRemaining = 0;

  // Consume each escape as a unit so its decoded text cannot become RTF syntax.
  for (const match of rtfString.matchAll(RTF_TOKEN)) {
    const token = match[0];
    const {
      destination, literal, hex, width, decimal, layout, punctuation,
      symbol, sourceLineBreak, plainText,
    } = match.groups;
    const group = groups[groups.length - 1];

    // Structural braces end any pending fallback before changing the group.
    if (token[0] === "{") {
      groups.push({
        fallbackWidth: group.fallbackWidth,
        ignored: group.ignored || Boolean(destination),
      });
      fallbackRemaining = 0;
    } else if (token === "}") {
      if (groups.length > 1) groups.pop();
      fallbackRemaining = 0;
    } else if (group.ignored) {
      continue;
    } else if (fallbackRemaining > 0) {
      if (sourceLineBreak !== undefined) continue;
      const skipped = Math.min(fallbackRemaining, plainText?.length ?? 1);
      fallbackRemaining -= skipped;
      if (plainText !== undefined) output.push(plainText.slice(skipped));
    } else if (width !== undefined) {
      group.fallbackWidth = Number(width);
    } else if (decimal !== undefined) {
      output.push(String.fromCharCode(Number(decimal)));
      fallbackRemaining = group.fallbackWidth;
    } else if (hex !== undefined) {
      output.push(String.fromCharCode(parseInt(hex, 16)));
    } else {
      output.push(literal ?? CONTROL_TEXT[layout ?? punctuation] ?? symbol ?? sourceLineBreak ?? plainText ?? "");
    }
  }

  return output.join("")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Convert an RTF file to markdown (basic quality).
 * Returns { md, numberingLevels, hasHeadingStyles, isBasicQuality }.
 */
export async function convertRtf(file) {
  const text = await file.text();
  const stripped = stripRtf(text);

  // Split into paragraphs and build markdown
  const paragraphs = stripped.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  const md = paragraphs.join("\n\n");

  return {
    md,
    numberingLevels: new Map(),
    hasHeadingStyles: false,
    isBasicQuality: true,
  };
}
