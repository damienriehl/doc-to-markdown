import { stripImageEmbeds } from "./stripImages.js";

export function cleanMarkdown(text, { preserveRtfLiterals = false } = {}) {
  let t = text;
  if (!preserveRtfLiterals) {
    t = t.replace(/\\([.,:;!?'"\-()[\]])/g, "$1");
  }
  t = t.replace(/\n{3,}/g, "\n\n");
  t = t.replace(/[ \t]+$/gm, "");
  t = t.replace(/\]\(\s+/g, "](");
  t = t.replace(/\u2018|\u2019/g, "'");
  t = t.replace(/\u201c|\u201d/g, '"');
  if (!preserveRtfLiterals) {
    t = t.replace(/\s*\{[^}]*\}\s*$/gm, "");
  }
  // Strip empty markdown link clusters (belt-and-suspenders for Word bookmark artifacts)
  t = t.replace(/(\[\]\(#?[^)]*\))+/g, "");
  t = t.replace(/([^\n])\n(#{1,6}\s)/g, "$1\n\n$2");
  // Replace tabs with spaces in heading lines
  t = t.replace(/^(#{1,6}\s.*)$/gm, line => line.replace(/\t/g, " "));
  // Strip base64 data URI embeds and Pandoc media/ references (belt-and-suspenders for server-converted output)
  t = stripImageEmbeds(t);
  return t.trim() + "\n";
}
