import { describe, it, expect } from "vitest";
import { cleanMarkdown } from "../cleanMarkdown.js";
import { convertRtf } from "../convertRtf.js";

describe("convertRtf", () => {
  function fakeRtfFile(content) {
    return {
      text: () => Promise.resolve(content),
      name: "test.rtf",
    };
  }

  it("extracts plain text from basic RTF", async () => {
    const rtf = String.raw`{\rtf1\ansi{\fonttbl\f0 Times New Roman;}\f0\fs24 Hello World}`;
    const result = await fakeRtfFile(rtf).text().then(text => {
      // Simulate the stripRtf logic inline for testing
      return convertRtf(fakeRtfFile(rtf));
    });
    expect(result.md).toContain("Hello World");
    expect(result.isBasicQuality).toBe(true);
  });

  it("converts paragraph breaks", async () => {
    const rtf = String.raw`{\rtf1 First paragraph\par Second paragraph}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result.md).toContain("First paragraph");
    expect(result.md).toContain("Second paragraph");
  });

  it("keeps escaped braces inside a formatting group", async () => {
    const rtf = String.raw`{\rtf1{\b Use \{literal braces\} here.}}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result).toEqual({
      md: "Use {literal braces} here.",
      numberingLevels: new Map(),
      hasHeadingStyles: false,
      isBasicQuality: true,
    });
  });

  it("keeps literal backslashes before text that resembles control words", async () => {
    const rtf = String.raw`{\rtf1 Path: C:\\temp\\b0 and \\\\server.}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result.md).toBe(String.raw`Path: C:\temp\b0 and \\server.`);
  });

  it("converts real paragraph breaks next to escaped text", async () => {
    const rtf = String.raw`{\rtf1 Type \\par\\\par\{Then continue.\}}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result.md).toBe("Type \\par\\\n\n{Then continue.}");
  });

  it("ignores escaped braces inside an optional destination", async () => {
    const rtf = String.raw`{\rtf1{\*\meta Hidden \} text}Keep \{this\}.}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result.md).toBe("Keep {this}.");
  });

  it("keeps escaped text through browser Markdown cleanup", async () => {
    const rtf = String.raw`{\rtf1 Use \\(literal\\) and \{braces\}\par Next paragraph.}`;
    const { md } = await convertRtf(fakeRtfFile(rtf));
    expect(cleanMarkdown(md, { preserveRtfLiterals: true }))
      .toBe("Use \\(literal\\) and {braces}\n\nNext paragraph.\n");
  });

  it("still removes Markdown artifacts by default", () => {
    const md = "Use \\(literal\\) and {artifact}";
    expect(cleanMarkdown(md)).toBe("Use (literal) and\n");
  });

  it("handles special characters", async () => {
    const rtf = String.raw`{\rtf1 em\emdash dash and \lquote quotes\rquote}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result.md).toContain("\u2014");
    expect(result.md).toContain("\u2018");
    expect(result.md).toContain("\u2019");
  });

  it("handles hex escapes", async () => {
    const rtf = String.raw`{\rtf1 caf\'e9}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result.md).toContain("café");
  });

  it.each([
    ["skips one fallback character by default", String.raw`{\rtf1 caf\u233 e noir}`, "café noir"],
    ["keeps visible punctuation with width zero", String.raw`{\rtf1\uc0 Caf\u233?}`, "Café?"],
    [
      "inherits and restores the fallback width around a nested override",
      String.raw`{\rtf1\uc2 {\b\u233e!{\i\uc0\u233?}\u233e!}\u233e!clair}`,
      "éé?ééclair",
    ],
    ["skips two literal fallback characters", String.raw`{\rtf1\uc2 \u233e!clair}`, "éclair"],
    [
      "counts an escaped byte and an escaped brace as one character each",
      String.raw`{\rtf1\uc2 \u233\'65\{clair \}}`,
      "éclair }",
    ],
    [
      "ends an unfinished skip at opening and closing group braces",
      String.raw`{\rtf1\uc2 \u233e{\b body}{\b\u233e}tail}`,
      "ébodyétail",
    ],
    [
      "counts a control symbol and ignores source line breaks during a skip",
      String.raw`{\rtf1\u233` + "\r\n" + String.raw`\~clair}`,
      "éclair",
    ],
  ])("%s", async (_description, rtf, expected) => {
    const { md } = await convertRtf(fakeRtfFile(rtf));
    expect(md).toBe(expected);
  });

  it("returns empty numberingLevels and hasHeadingStyles false", async () => {
    const rtf = String.raw`{\rtf1 test}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result.numberingLevels.size).toBe(0);
    expect(result.hasHeadingStyles).toBe(false);
  });
});
