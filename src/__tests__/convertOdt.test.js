import { DOMParser } from "@xmldom/xmldom";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertOdt } from "../convertOdt.js";

function odtFile(body, listStyles = "") {
  const zip = new JSZip();
  zip.file("content.xml", `
    <office:document-content
      xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
      xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
      xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
      <office:automatic-styles>${listStyles}</office:automatic-styles>
      <office:body><office:text>${body}</office:text></office:body>
    </office:document-content>
  `);
  return { arrayBuffer: () => zip.generateAsync({ type: "arraybuffer" }) };
}

describe("convertOdt", () => {
  beforeEach(() => vi.stubGlobal("DOMParser", DOMParser));
  afterEach(() => vi.unstubAllGlobals());

  it("uses the declared decimal start and aligns continuation lines as the marker widens", async () => {
    const file = odtFile(`
      <text:list text:style-name="Decimal">
        <text:list-item><text:p>First<text:line-break/>First continuation</text:p></text:list-item>
        <text:list-item>
          <text:p>Second<text:line-break/>Second continuation</text:p>
          <text:list>
            <text:list-item><text:p>Child</text:p></text:list-item>
          </text:list>
        </text:list-item>
        <text:list-item><text:p>Third</text:p></text:list-item>
      </text:list>
    `, `
      <text:list-style style:name="Decimal">
        <text:list-level-style-number text:level="1" style:num-format="1" text:start-value="9"/>
        <text:list-level-style-number text:level="2" style:num-format="1" text:start-value="3"/>
      </text:list-style>
    `);

    const { md } = await convertOdt(file);

    expect(md).toBe([
      "9. First",
      "   First continuation",
      "10. Second",
      "    Second continuation",
      "",
      "    3. Child",
      "11. Third",
    ].join("\n"));
  });

  it.each([
    ["bullet", '<text:list-level-style-bullet text:level="1" text:bullet-char="•"/>'],
    ["Roman numeral", '<text:list-level-style-number text:level="1" style:num-format="i"/>'],
  ])("uses Markdown bullets for a declared %s level", async (_format, levelStyle) => {
    const file = odtFile(`
      <text:list text:style-name="List">
        <text:list-item><text:p>First</text:p></text:list-item>
        <text:list-item><text:p>Second</text:p></text:list-item>
      </text:list>
    `, `<text:list-style style:name="List">${levelStyle}</text:list-style>`);

    const { md } = await convertOdt(file);

    expect(md).toBe("- First\n- Second");
  });

  it("uses the inherited style at the child level and starts each child list at 1", async () => {
    const file = odtFile(`
      <text:list text:style-name="Mixed">
        <text:list-item>
          <text:p>Parent</text:p>
          <text:list>
            <text:list-item><text:p>First child</text:p></text:list-item>
            <text:list-item><text:p>Second child</text:p></text:list-item>
          </text:list>
        </text:list-item>
        <text:list-item>
          <text:p>Sibling</text:p>
          <text:list>
            <text:list-item><text:p>Another child</text:p></text:list-item>
          </text:list>
        </text:list-item>
      </text:list>
    `, `
      <text:list-style style:name="Mixed">
        <text:list-level-style-bullet text:level="1" text:bullet-char="•"/>
        <text:list-level-style-number text:level="2"/>
      </text:list-style>
    `);

    const { md } = await convertOdt(file);

    expect(md).toBe([
      "- Parent",
      "  1. First child",
      "  2. Second child",
      "- Sibling",
      "  1. Another child",
    ].join("\n"));
  });

  it("keeps child bullets and continuation lines inside their list items", async () => {
    const file = odtFile(`
      <text:list>
        <text:list-item>
          <text:p>Parent<text:line-break/>Parent continuation</text:p>
          <text:list>
            <text:list-item>
              <text:p>First child<text:line-break/>Child continuation</text:p>
            </text:list-item>
            <text:list-item><text:p>Second child</text:p></text:list-item>
          </text:list>
          <text:p>Parent after children</text:p>
        </text:list-item>
        <text:list-item><text:p>Top-level sibling</text:p></text:list-item>
      </text:list>
    `);

    const { md } = await convertOdt(file);

    expect(md).toBe([
      "- Parent",
      "  Parent continuation",
      "  - First child",
      "    Child continuation",
      "  - Second child",
      "",
      "  Parent after children",
      "- Top-level sibling",
    ].join("\n"));
  });

  it("keeps the existing Markdown for a flat list", async () => {
    const file = odtFile("<text:list><text:list-item><text:p>First</text:p></text:list-item><text:list-item><text:p>Second</text:p></text:list-item></text:list>");

    const { md } = await convertOdt(file);

    expect(md).toBe("- First\n- Second");
  });
});
