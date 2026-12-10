import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  clearServerCache,
  convertViaServer,
  deleteProjectOnServer,
  isServerAvailable,
  renameProjectOnServer,
  saveProjectToServer,
  slugify,
} from "../serverApi.js";

// --- slugify (pure function, no mocking needed) ---

describe("slugify", () => {
  it("converts spaces and special chars to hyphens", () => {
    expect(slugify("My Project Name")).toBe("my-project-name");
  });

  it("strips leading and trailing hyphens", () => {
    expect(slugify("  Weird!!  Name  ")).toBe("weird-name");
  });

  it("returns 'untitled' for empty string", () => {
    expect(slugify("")).toBe("untitled");
  });

  it("returns 'untitled' for only special chars", () => {
    expect(slugify("!!!")).toBe("untitled");
  });

  it("handles already-slugified input", () => {
    expect(slugify("already-a-slug")).toBe("already-a-slug");
  });

  it("collapses multiple hyphens into one", () => {
    expect(slugify("hello---world")).toBe("hello-world");
  });
});

// --- Server API functions with mocked fetch ---

function deferred() {
  let resolve;
  const promise = new Promise((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

describe("isServerAvailable", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn());
    clearServerCache();
  });

  afterEach(() => {
    clearServerCache();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each(["headers", "body"])("times out and aborts while waiting for %s", async (stage) => {
    const stalled = deferred();
    const response = { ok: true, json: vi.fn(() => stalled.promise) };
    fetch.mockReturnValueOnce(stage === "headers" ? stalled.promise : Promise.resolve(response));

    const onResult = vi.fn();
    const probe = isServerAvailable().then(onResult);
    const [url, { signal }] = fetch.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:9378/health");

    await vi.advanceTimersByTimeAsync(1999);
    expect(onResult).not.toHaveBeenCalled();
    expect(signal.aborted).toBe(false);
    expect(response.json).toHaveBeenCalledTimes(stage === "body" ? 1 : 0);

    await vi.advanceTimersByTimeAsync(1);
    expect(signal.aborted).toBe(true);
    expect(onResult).toHaveBeenCalledExactlyOnceWith(false);
    expect(vi.getTimerCount()).toBe(0);
    await probe;

    stalled.resolve(stage === "headers" ? { ok: true, json: async () => ({ status: "ok" }) } : { status: "ok" });
    await vi.advanceTimersByTimeAsync(0);
    await expect(isServerAvailable()).resolves.toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("keeps the timer active during parsing and clears it after success", async () => {
    const body = deferred();
    const json = vi.fn(() => body.promise);
    fetch.mockResolvedValueOnce({ ok: true, json });

    const probe = isServerAvailable();
    await vi.advanceTimersByTimeAsync(1000);
    expect(json).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);

    body.resolve({ status: "ok" });
    await expect(probe).resolves.toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(false);
  });

  it.each([
    ["an HTTP error with a healthy payload", () => new Response('{"status":"ok"}', { status: 503 })],
    ["an unexpected health status", () => new Response('{"status":"starting"}')],
    ["a null payload", () => new Response("null")],
    ["malformed JSON", () => new Response('{"status":')],
  ])("returns false and clears the timer for %s", async (_label, makeResponse) => {
    fetch.mockResolvedValueOnce(makeResponse());

    await expect(isServerAvailable()).resolves.toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timer when fetch rejects before headers", async () => {
    fetch.mockRejectedValueOnce(new Error("Network error"));

    await expect(isServerAvailable()).resolves.toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(false);
  });

  it.each([true, false])("shares a probe and caches %s for 30 seconds from its start", async (healthy) => {
    const headers = deferred();
    fetch.mockReturnValueOnce(headers.promise);
    fetch.mockResolvedValue(new Response('{"status":"ok"}'));

    const first = isServerAvailable();
    const second = isServerAvailable();
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    headers.resolve(new Response(JSON.stringify({ status: healthy ? "ok" : "starting" })));
    await expect(Promise.all([first, second])).resolves.toEqual([healthy, healthy]);

    await vi.advanceTimersByTimeAsync(28_999);
    await expect(isServerAvailable()).resolves.toBe(healthy);
    expect(fetch).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await expect(isServerAvailable()).resolves.toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each(["before", "after"])("ignores a cleared probe that settles %s the new one", async (order) => {
    const oldBody = deferred();
    const newHeaders = deferred();
    fetch.mockResolvedValueOnce({ ok: true, json: () => oldBody.promise });
    fetch.mockReturnValueOnce(newHeaders.promise);

    const oldProbe = isServerAvailable();
    await vi.advanceTimersByTimeAsync(0);
    clearServerCache();

    const newProbe = isServerAvailable();
    expect(fetch).toHaveBeenCalledTimes(2);

    if (order === "after") {
      newHeaders.resolve(new Response('{"status":"starting"}'));
      await expect(newProbe).resolves.toBe(false);
    }

    oldBody.resolve({ status: "ok" });
    await expect(oldProbe).resolves.toBe(true);

    const nextRead = isServerAvailable();
    expect(fetch).toHaveBeenCalledTimes(2);
    if (order === "before") {
      newHeaders.resolve(new Response('{"status":"starting"}'));
    }
    await expect(Promise.all([newProbe, nextRead])).resolves.toEqual([false, false]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("saveProjectToServer", () => {
  let saveProjectToServer;

  beforeEach(async () => {
    vi.stubGlobal("fetch", vi.fn());
    // Dynamic import to pick up the stubbed fetch
    const mod = await import("../serverApi.js");
    saveProjectToServer = mod.saveProjectToServer;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("POSTs to /projects/{slug} with metadata FormData", async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ slug: "my-project", path: "./projects/my-project" }),
    });
    const result = await saveProjectToServer("my-project", { id: "p1", name: "My Project" });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, opts] = fetch.mock.calls[0];
    expect(url).toContain("/projects/my-project");
    expect(opts.method).toBe("POST");
    expect(result).toEqual({ slug: "my-project", path: "./projects/my-project" });
  });

  it("returns null and does not throw when server is unreachable", async () => {
    fetch.mockRejectedValueOnce(new Error("Network error"));
    const result = await saveProjectToServer("test", { id: "p1" });
    expect(result).toBeNull();
  });

  it("returns null when server responds with error status", async () => {
    fetch.mockResolvedValueOnce({ ok: false, status: 500 });
    const result = await saveProjectToServer("test", { id: "p1" });
    expect(result).toBeNull();
  });
});

describe("renameProjectOnServer", () => {
  let renameProjectOnServer;

  beforeEach(async () => {
    vi.stubGlobal("fetch", vi.fn());
    const mod = await import("../serverApi.js");
    renameProjectOnServer = mod.renameProjectOnServer;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("PUTs to /projects/{oldSlug}/rename with new_slug FormData", async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ slug: "new-name", path: "./projects/new-name" }),
    });
    const result = await renameProjectOnServer("old-name", "new-name");
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, opts] = fetch.mock.calls[0];
    expect(url).toContain("/projects/old-name/rename");
    expect(opts.method).toBe("PUT");
    expect(result.slug).toBe("new-name");
  });

  it("returns null when server is unreachable", async () => {
    fetch.mockRejectedValueOnce(new Error("Network error"));
    const result = await renameProjectOnServer("old", "new");
    expect(result).toBeNull();
  });
});

describe("deleteProjectOnServer", () => {
  let deleteProjectOnServer;

  beforeEach(async () => {
    vi.stubGlobal("fetch", vi.fn());
    const mod = await import("../serverApi.js");
    deleteProjectOnServer = mod.deleteProjectOnServer;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("DELETEs /projects/{slug}", async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ deleted: true, slug: "my-project" }),
    });
    const result = await deleteProjectOnServer("my-project");
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, opts] = fetch.mock.calls[0];
    expect(url).toContain("/projects/my-project");
    expect(opts.method).toBe("DELETE");
    expect(result.deleted).toBe(true);
  });

  it("returns null when server is unreachable", async () => {
    fetch.mockRejectedValueOnce(new Error("Network error"));
    const result = await deleteProjectOnServer("test");
    expect(result).toBeNull();
  });
});

describe("successful responses with unreadable JSON", () => {
  let decodeError;

  beforeEach(() => {
    decodeError = new SyntaxError("Malformed JSON");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(decodeError),
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    ["save", () => saveProjectToServer("test", { id: "p1" })],
    ["rename", () => renameProjectOnServer("old", "new")],
    ["delete", () => deleteProjectOnServer("test")],
  ])("returns null and warns when %s cannot decode the response", async (operation, syncProject) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(syncProject()).resolves.toBeNull();
    expect(warn).toHaveBeenCalledExactlyOnceWith(`[server sync] ${operation} error:`, decodeError);
  });

  it("rejects when conversion cannot decode the response", async () => {
    const file = new File(["sample"], "sample.txt", { type: "text/plain" });

    await expect(convertViaServer(file)).rejects.toBe(decodeError);
  });
});
