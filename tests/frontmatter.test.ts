import { describe, expect, it } from "vitest";
import { firstAuthor, isProcessableImageUrl, wikilinkFor } from "../src/frontmatter";

describe("isProcessableImageUrl", () => {
  it("returns true for http URL", () => {
    expect(isProcessableImageUrl("http://example.com/a.jpg")).toBe(true);
  });

  it("returns true for https URL", () => {
    expect(isProcessableImageUrl("https://example.com/a.jpg")).toBe(true);
  });

  it("returns false for wikilink string", () => {
    expect(isProcessableImageUrl("[[Foo]]")).toBe(false);
  });

  it("returns false for local path string", () => {
    expect(isProcessableImageUrl("Images/foo.jpg")).toBe(false);
  });

  it("returns false for non-string values", () => {
    expect(isProcessableImageUrl(undefined)).toBe(false);
    expect(isProcessableImageUrl(null)).toBe(false);
    expect(isProcessableImageUrl(123)).toBe(false);
    expect(isProcessableImageUrl(["https://example.com/a.jpg"])).toBe(false);
    expect(isProcessableImageUrl({})).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isProcessableImageUrl("")).toBe(false);
  });
});

describe("firstAuthor", () => {
  it("returns a single string author as-is", () => {
    expect(firstAuthor("Asimov")).toBe("Asimov");
  });

  it("returns the first element of an array of authors", () => {
    expect(firstAuthor(["오늘도요", "Other"])).toBe("오늘도요");
  });

  it("returns undefined for missing or empty values", () => {
    expect(firstAuthor(undefined)).toBeUndefined();
    expect(firstAuthor(null)).toBeUndefined();
    expect(firstAuthor("")).toBeUndefined();
    expect(firstAuthor([])).toBeUndefined();
  });

  it("returns undefined when the first array element is not a non-empty string", () => {
    expect(firstAuthor([""])).toBeUndefined();
    expect(firstAuthor([null])).toBeUndefined();
    expect(firstAuthor([123])).toBeUndefined();
  });

  it("returns undefined for non-string non-array values", () => {
    expect(firstAuthor(42)).toBeUndefined();
    expect(firstAuthor({})).toBeUndefined();
  });
});

describe("wikilinkFor", () => {
  it("wraps a basename in double brackets", () => {
    expect(wikilinkFor("Knight Commander-오늘도요")).toBe("[[Knight Commander-오늘도요]]");
  });
});
