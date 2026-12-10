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

  it("returns empty numberingLevels and hasHeadingStyles false", async () => {
    const rtf = String.raw`{\rtf1 test}`;
    const result = await convertRtf(fakeRtfFile(rtf));
    expect(result.numberingLevels.size).toBe(0);
    expect(result.hasHeadingStyles).toBe(false);
  });
});
