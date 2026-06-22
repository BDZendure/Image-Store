import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({
  requestUrl: vi.fn(),
}));

import { requestUrl } from "obsidian";
import { downloadImage } from "../src/downloader";

const mockRequest = requestUrl as unknown as ReturnType<typeof vi.fn>;

describe("downloadImage", () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  it("returns the arrayBuffer on a 2xx response with a non-empty body", async () => {
    const buf = new ArrayBuffer(8);
    mockRequest.mockResolvedValue({ status: 200, arrayBuffer: buf });
    const out = await downloadImage("https://example.com/a.jpg");
    expect(out).toBe(buf);
  });

  it("throws with a network-error message when requestUrl rejects", async () => {
    mockRequest.mockRejectedValue(new Error("ECONNRESET"));
    await expect(downloadImage("https://example.com/a.jpg")).rejects.toThrow(/network error: ECONNRESET/);
  });

  it("throws with HTTP <status> when the response is non-2xx", async () => {
    mockRequest.mockResolvedValue({ status: 404, arrayBuffer: new ArrayBuffer(8) });
    await expect(downloadImage("https://example.com/a.jpg")).rejects.toThrow(/HTTP 404/);
  });

  it("throws 'empty response body' when arrayBuffer is missing", async () => {
    mockRequest.mockResolvedValue({ status: 200, arrayBuffer: undefined });
    await expect(downloadImage("https://example.com/a.jpg")).rejects.toThrow(/empty response body/);
  });

  it("throws 'empty response body' when arrayBuffer has zero byteLength", async () => {
    mockRequest.mockResolvedValue({ status: 200, arrayBuffer: new ArrayBuffer(0) });
    await expect(downloadImage("https://example.com/a.jpg")).rejects.toThrow(/empty response body/);
  });
});
