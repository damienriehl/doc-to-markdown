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
  /\\u(?<decimal>-?\d+)\??/,
  /\\(?<layout>par|line|tab)\b\s*/,
  /\\(?<punctuation>emdash|endash|lquote|rquote|ldblquote|rdblquote|bullet)\b/,
  /\\[A-Za-z]+-?\d*\s?/,
  /(?<plainText>[^\\{}]+|\\)/,
].map(pattern => pattern.source).join("|"), "g");

/**
 * Strip RTF control sequences and return plain text.
 */
function stripRtf(rtfString) {
  const output = [];
  let ignoredDepth = 0;

  // Consume each escape as a unit so its decoded text cannot become RTF syntax.
  for (const match of rtfString.matchAll(RTF_TOKEN)) {
    const token = match[0];
    const { destination, literal, hex, decimal, layout, punctuation, plainText } = match.groups;

    // Only structural braces change the depth of an ignored destination.
    if (token[0] === "{") {
      if (destination || ignoredDepth > 0) ignoredDepth++;
    } else if (token === "}") {
      ignoredDepth = Math.max(0, ignoredDepth - 1);
    } else if (ignoredDepth === 0) {
      if (hex !== undefined) {
        output.push(String.fromCharCode(parseInt(hex, 16)));
      } else if (decimal !== undefined) {
        output.push(String.fromCharCode(Number(decimal)));
      } else {
        output.push(literal ?? CONTROL_TEXT[layout ?? punctuation] ?? plainText ?? "");
      }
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
