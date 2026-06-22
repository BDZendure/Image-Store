import { describe, expect, it } from "vitest";
import { buildBasename, extensionFromUrl, sanitize } from "../src/filename";

describe("sanitize", () => {
  it("strips all illegal filename characters", () => {
    expect(sanitize('a/b\\c:d*e?f"g<h>i|j')).toBe("abcdefghij");
  });

  it("preserves spaces, hyphens, dots, and non-ASCII characters", () => {
    expect(sanitize("Knight Commander - 오늘도요")).toBe("Knight Commander - 오늘도요");
  });

  it("returns empty string when given empty string", () => {
    expect(sanitize("")).toBe("");
  });

  it("returns empty string when input is only illegal chars", () => {
    expect(sanitize("///***")).toBe("");
  });
});

describe("buildBasename", () => {
  it("joins sanitized title and author with a hyphen", () => {
    expect(buildBasename("Knight Commander of the Doomed Heroes", "오늘도요"))
      .toBe("Knight Commander of the Doomed Heroes-오늘도요");
  });

  it("omits the author suffix when author is undefined", () => {
    expect(buildBasename("Solo Title", undefined)).toBe("Solo Title");
  });

  it("omits the author suffix when author sanitizes to empty", () => {
    expect(buildBasename("Solo Title", "////")).toBe("Solo Title");
  });

  it("sanitizes both title and author", () => {
    expect(buildBasename("Foo: Bar", "Baz/Qux")).toBe("Foo Bar-BazQux");
  });
});

describe("extensionFromUrl", () => {
  it("returns the lowercased extension from the URL path", () => {
    expect(extensionFromUrl("https://example.com/foo/bar.JPG")).toBe("jpg");
  });

  it("ignores query strings and fragments", () => {
    expect(extensionFromUrl("https://example.com/foo.png?v=2#frag")).toBe("png");
  });

  it("falls back to jpg when the path has no extension", () => {
    expect(extensionFromUrl("https://example.com/foo")).toBe("jpg");
  });

  it("falls back to jpg when the URL is malformed", () => {
    expect(extensionFromUrl("not-a-url")).toBe("jpg");
  });

  it("falls back to jpg when the extension is too long or contains non-alphanumerics", () => {
    expect(extensionFromUrl("https://example.com/foo.somethingweird")).toBe("jpg");
    expect(extensionFromUrl("https://example.com/foo.weird-ext")).toBe("jpg");
  });

  it("recognizes common image extensions", () => {
    expect(extensionFromUrl("https://example.com/a.png")).toBe("png");
    expect(extensionFromUrl("https://example.com/a.webp")).toBe("webp");
    expect(extensionFromUrl("https://example.com/a.gif")).toBe("gif");
    expect(extensionFromUrl("https://example.com/a.jpeg")).toBe("jpeg");
  });
});
