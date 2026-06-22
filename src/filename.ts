const ILLEGAL = /[\/\\:*?"<>|]/g;
const VALID_EXT = /^[a-z0-9]{2,5}$/;

export function sanitize(s: string): string {
  return s.replace(ILLEGAL, "");
}

export function buildBasename(title: string, author: string | undefined): string {
  const cleanTitle = sanitize(title);
  if (author === undefined) {
    return cleanTitle;
  }
  const cleanAuthor = sanitize(author);
  if (cleanAuthor.length === 0) {
    return cleanTitle;
  }
  return `${cleanTitle}-${cleanAuthor}`;
}

export function extensionFromUrl(url: string): string {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return "jpg";
  }
  const lastSlash = pathname.lastIndexOf("/");
  const file = pathname.slice(lastSlash + 1);
  const lastDot = file.lastIndexOf(".");
  if (lastDot < 0) {
    return "jpg";
  }
  const ext = file.slice(lastDot + 1).toLowerCase();
  return VALID_EXT.test(ext) ? ext : "jpg";
}
