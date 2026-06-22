import { requestUrl } from "obsidian";

export async function downloadImage(url: string): Promise<ArrayBuffer> {
  let response;
  try {
    response = await requestUrl({ url, method: "GET", throw: false });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`network error: ${reason}`);
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`HTTP ${response.status}`);
  }
  if (!response.arrayBuffer || response.arrayBuffer.byteLength === 0) {
    throw new Error("empty response body");
  }
  return response.arrayBuffer;
}
