import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectStorageStatus } from "../ProjectList.jsx";

describe("ProjectStorageStatus", () => {
  it("shows browser usage and quota alongside saved sources and warns at 80%", () => {
    const browserEstimate = { usage: 800, quota: 1000 };
    const html = renderToStaticMarkup(
      <ProjectStorageStatus
        diagnostics={{ browserEstimate, projectSourceBytes: 400 }}
        hasActiveProject
      />
    );

    expect(html).toContain("800 B used of 1000 B");
    expect(html).toContain("Saved project sources: 400 B");
    expect(html).toContain("near or at its estimated limit");
    expect(html).toContain("delete unneeded projects");
  });

  it("shows the saved source size when the estimate is unavailable", () => {
    const html = renderToStaticMarkup(
      <ProjectStorageStatus
        diagnostics={{ browserEstimate: null, projectSourceBytes: 0 }}
        hasActiveProject
      />
    );

    expect(html).toContain("Browser storage estimate unavailable");
    expect(html).toContain("Saved project sources: 0 B");
    expect(html).not.toContain("estimated limit");
  });

  it("shows browser estimates without a warning or source total when appropriate", () => {
    const html = renderToStaticMarkup(
      <ProjectStorageStatus
        diagnostics={{ browserEstimate: { usage: 799, quota: 1000 }, projectSourceBytes: null }}
        hasActiveProject={false}
      />
    );

    expect(html).toContain("799 B used of 1000 B");
    expect(html).not.toContain("estimated limit");
    expect(html).not.toContain("Saved project sources");
  });
});
