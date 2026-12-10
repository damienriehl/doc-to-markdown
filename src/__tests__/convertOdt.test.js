import { DOMParser } from "@xmldom/xmldom";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertOdt } from "../convertOdt.js";

function odtFile(body) {
  const zip = new JSZip();
  zip.file("content.xml", `
    <office:document-content
      xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
      xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
      <office:body><office:text>${body}</office:text></office:body>
    </office:document-content>
  `);
  return { arrayBuffer: () => zip.generateAsync({ type: "arraybuffer" }) };
}

describe("convertOdt", () => {
  beforeEach(() => vi.stubGlobal("DOMParser", DOMParser));
  afterEach(() => vi.unstubAllGlobals());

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
