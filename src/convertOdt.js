/**
 * Browser-side ODT to Markdown converter (basic quality).
 *
 * ODT files are ZIP archives containing XML. This extracts content.xml
 * and walks the ODF XML tree to produce markdown.
 *
 * Handles: headings, paragraphs, bold, italic, links, lists.
 * Does not handle: tables, images, complex styles.
 * For full-quality conversion, use the local API server (Pandoc).
 */

/**
 * Convert an ODT file to markdown (basic quality).
 * Returns { md, numberingLevels, hasHeadingStyles, isBasicQuality }.
 */
export async function convertOdt(file) {
  const JSZip = (await import("jszip")).default;
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  // Extract content.xml
  const contentXml = await zip.file("content.xml")?.async("string");
  if (!contentXml) {
    throw new Error("ODT file does not contain content.xml");
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(contentXml, "application/xml");

  // Find the body/text element
  const body = doc.getElementsByTagNameNS(
    "urn:oasis:names:tc:opendocument:xmlns:office:1.0", "body"
  )[0];
  const textBody = body?.getElementsByTagNameNS(
    "urn:oasis:names:tc:opendocument:xmlns:office:1.0", "text"
  )[0];

  if (!textBody) {
    throw new Error("ODT content.xml has no text body");
  }

  const listStyles = new Map(Array.from(doc.getElementsByTagNameNS(TEXT_NS, "list-style"),
    style => [style.getAttributeNS(STYLE_NS, "name"), style]
  ));
  const md = walkOdfNode(textBody, listStyles);
  const cleaned = md.replace(/\n{3,}/g, "\n\n").trim();

  return {
    md: cleaned,
    numberingLevels: new Map(),
    hasHeadingStyles: false,
    isBasicQuality: true,
  };
}

const TEXT_NS = "urn:oasis:names:tc:opendocument:xmlns:text:1.0";
const STYLE_NS = "urn:oasis:names:tc:opendocument:xmlns:style:1.0";
const XLINK_NS = "http://www.w3.org/1999/xlink";

function walkOdfNode(node, listStyles, depth = 0, parentStyle) {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return "";

  const localName = node.localName;
  const ns = node.namespaceURI;
  const childNodes = Array.from(node.childNodes);

  if (ns === TEXT_NS && localName === "list") {
    const styleName = node.getAttributeNS(TEXT_NS, "style-name");
    const style = styleName ? listStyles.get(styleName) : parentStyle;
    const level = depth + 1;
    const levelStyle = findListLevel(style, level) ?? findListLevel(parentStyle, level);
    let itemNumber = decimalStart(levelStyle);
    const walkChild = child => walkOdfNode(child, listStyles, level, style);

    const items = childNodes.filter(child => child.nodeType === 1).map(child => {
      if (child.namespaceURI !== TEXT_NS || child.localName !== "list-item") return walkChild(child);
      const marker = itemNumber === null ? "-" : `${itemNumber++}.`;
      return renderListItem(child.childNodes, marker, walkChild);
    });
    return `\n${items.join("")}\n`;
  }

  const children = childNodes.map(child => walkOdfNode(child, listStyles, depth, parentStyle)).join("");

  // text:h — heading
  if (ns === TEXT_NS && localName === "h") {
    const level = parseInt(node.getAttributeNS(TEXT_NS, "outline-level") || "1", 10);
    const hashes = "#".repeat(Math.min(level, 6));
    return `\n${hashes} ${children.trim()}\n\n`;
  }

  // text:p — paragraph
  if (ns === TEXT_NS && localName === "p") {
    const trimmed = children.trim();
    if (!trimmed) return "\n";
    return `${trimmed}\n\n`;
  }

  // text:span — inline styling
  if (ns === TEXT_NS && localName === "span") {
    const styleName = node.getAttributeNS(TEXT_NS, "style-name") || "";
    const lower = styleName.toLowerCase();
    if (lower.includes("bold") || lower.includes("strong")) {
      return `**${children}**`;
    }
    if (lower.includes("italic") || lower.includes("emphasis")) {
      return `*${children}*`;
    }
    return children;
  }

  // text:a — link
  if (ns === TEXT_NS && localName === "a") {
    const href = node.getAttributeNS(XLINK_NS, "href") || "";
    if (href) return `[${children}](${href})`;
    return children;
  }

  // text:line-break
  if (ns === TEXT_NS && localName === "line-break") {
    return "\n";
  }

  // text:tab
  if (ns === TEXT_NS && localName === "tab") {
    return "\t";
  }

  // text:s — space(s)
  if (ns === TEXT_NS && localName === "s") {
    const count = parseInt(node.getAttributeNS(TEXT_NS, "c") || "1", 10);
    return " ".repeat(count);
  }

  // Default: recurse into children
  return children;
}

function findListLevel(listStyle, level) {
  if (!listStyle) return undefined;
  return Array.from(listStyle.childNodes).find(child =>
    child.nodeType === 1 && child.namespaceURI === TEXT_NS &&
    Number(child.getAttributeNS(TEXT_NS, "level")) === level
  );
}

function decimalStart(levelStyle) {
  if (levelStyle?.localName !== "list-level-style-number") return null;
  if (levelStyle.hasAttributeNS(STYLE_NS, "num-format") &&
      levelStyle.getAttributeNS(STYLE_NS, "num-format") !== "1") return null;

  const start = Number(levelStyle.getAttributeNS(TEXT_NS, "start-value"));
  return Number.isSafeInteger(start) && start > 0 ? start : 1;
}

function renderListItem(childNodes, marker, walkChild) {
  let markdown = marker;
  let separator = " ";

  for (const child of Array.from(childNodes)) {
    if (child.nodeType !== 1) continue;
    const block = walkChild(child).trim();
    if (!block) continue;

    const isNestedList = child.namespaceURI === TEXT_NS && child.localName === "list";
    if (isNestedList && markdown === marker) {
      separator = "\n";
    } else if (isNestedList && /^\d+\. /.test(block) && !block.startsWith("1. ")) {
      // Only an ordered list starting at 1 can interrupt a Markdown paragraph.
      separator = "\n\n";
    }
    markdown += separator + block;

    // A blank line lets the following block resume at the parent level.
    separator = isNestedList ? "\n\n" : "\n";
  }

  const indent = " ".repeat(marker.length + 1);
  return `${markdown.replace(/\n(?=[^\n])/g, `\n${indent}`)}\n`;
}
