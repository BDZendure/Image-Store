export function isProcessableImageUrl(value: unknown): value is string {
  return typeof value === "string" && /^https?:\/\//.test(value);
}

export function firstAuthor(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value.length > 0 ? value : undefined;
  }
  if (Array.isArray(value) && value.length > 0) {
    const first = value[0];
    return typeof first === "string" && first.length > 0 ? first : undefined;
  }
  return undefined;
}

export function wikilinkFor(basename: string): string {
  return `[[${basename}]]`;
}
