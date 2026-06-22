# Image Store Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an Obsidian plugin that, whenever a newly created note's frontmatter contains an `image:` URL, downloads the image into a sibling `Images/` folder and rewrites the field to an internal wikilink.

**Architecture:** Modular TypeScript plugin. `main.ts` wires Obsidian lifecycle and listens to `metadataCache.changed`. A `Processor` orchestrates the per-note workflow (preconditions → folder ensure → download or reuse → frontmatter rewrite). Pure helpers (`filename.ts`, `frontmatter.ts`) handle sanitization, basename construction, URL extension parsing, value classification, and wikilink formatting. Downloads go through Obsidian's `requestUrl` (CORS-free). Re-entry is blocked by an in-flight `Set<string>` plus the value-classification guard.

**Tech Stack:** TypeScript (strict), Obsidian Plugin API, esbuild (bundle), Vitest (unit tests).

## Global Constraints

- Plugin processes notes **once**, only after plugin load (no backfill).
- Trigger: `app.metadataCache.on('changed', file, _data, cache)`.
- Folder name: `Images` (capitalized).
- Filename pattern: `${sanitize(title)}` or `${sanitize(title)}-${sanitize(firstAuthor)}`.
- Sanitization: strip these characters entirely — `/ \ : * ? " < > |`.
- Multi-author: first author only.
- Extension: parsed from URL pathname; fallback `jpg`.
- Collisions: reuse existing file at target path; skip download.
- Wikilink format: `[[basename.ext]]` (extension included so Obsidian's frontmatter resolver finds the image file; without it the link resolves to a note instead).
- Silent skip when: `image` missing, empty, non-string, or not `http(s)://...`; `title` missing/non-string/empty after sanitize.
- Download failure → `new Notice('Image Store: <reason>')`; frontmatter untouched.
- No settings UI, no commands, no styles.
- Vault-root note: `Images` folder lives at vault root (no leading slash in path).
- TypeScript: `strict: true`, target `ES2018`, module `esnext`.

---

## File Structure

```
Image-Store/
├── main.ts                   # Plugin lifecycle + metadataCache trigger wiring
├── src/
│   ├── processor.ts          # Per-note orchestration (Obsidian-aware)
│   ├── downloader.ts         # requestUrl-based image fetch (Obsidian-aware)
│   ├── filename.ts           # Pure: sanitize, buildBasename, extensionFromUrl
│   └── frontmatter.ts        # Pure: isProcessableImageUrl, firstAuthor, wikilinkFor
├── tests/
│   ├── filename.test.ts
│   └── frontmatter.test.ts
├── manifest.json
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── esbuild.config.mjs
└── styles.css                # empty, required by Obsidian
```

---

## Task 1: Project scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `manifest.json`
- Create: `esbuild.config.mjs`
- Create: `vitest.config.ts`
- Create: `styles.css`
- Create: `.gitignore`

**Interfaces:**
- Consumes: nothing
- Produces: working dev/build/test pipeline so later tasks can run `npm test`, `npm run build`.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "image-store",
  "version": "0.1.0",
  "description": "Obsidian plugin that downloads frontmatter image URLs into a sibling Images/ folder and rewrites them as internal wikilinks.",
  "main": "main.js",
  "scripts": {
    "dev": "node esbuild.config.mjs",
    "build": "node esbuild.config.mjs production",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "keywords": ["obsidian-plugin"],
  "author": "Blake Zhang",
  "license": "MIT",
  "devDependencies": {
    "@types/node": "^20.11.0",
    "builtin-modules": "^3.3.0",
    "esbuild": "^0.20.0",
    "obsidian": "^1.5.7",
    "tslib": "^2.6.2",
    "typescript": "^5.3.3",
    "vitest": "^1.2.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "inlineSourceMap": true,
    "inlineSources": true,
    "module": "ESNext",
    "target": "ES2018",
    "allowJs": true,
    "noImplicitAny": true,
    "moduleResolution": "node",
    "importHelpers": true,
    "isolatedModules": true,
    "strict": true,
    "lib": ["DOM", "ES5", "ES6", "ES7", "ES2018"]
  },
  "include": ["**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `manifest.json`**

```json
{
  "id": "image-store",
  "name": "Image Store",
  "version": "0.1.0",
  "minAppVersion": "1.4.0",
  "description": "Downloads frontmatter image URLs into a sibling Images/ folder and rewrites them as internal wikilinks.",
  "author": "Blake Zhang",
  "isDesktopOnly": false
}
```

- [ ] **Step 4: Create `esbuild.config.mjs`**

```javascript
import esbuild from "esbuild";
import process from "process";
import builtins from "builtin-modules";

const prod = process.argv[2] === "production";

const context = await esbuild.context({
  entryPoints: ["main.ts"],
  bundle: true,
  external: [
    "obsidian",
    "electron",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr",
    ...builtins,
  ],
  format: "cjs",
  target: "es2018",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  outfile: "main.js",
});

if (prod) {
  await context.rebuild();
  process.exit(0);
} else {
  await context.watch();
}
```

- [ ] **Step 5: Create `vitest.config.ts`**

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
```

- [ ] **Step 6: Create `styles.css`**

```css
/* Image Store plugin has no styles. File required by Obsidian. */
```

- [ ] **Step 7: Create `.gitignore`**

```
node_modules/
main.js
*.log
.DS_Store
```

- [ ] **Step 8: Install dependencies**

Run: `npm install`
Expected: `node_modules/` populated, no errors.

- [ ] **Step 9: Verify vitest runs (empty pass)**

Run: `npm test`
Expected: vitest exits 0 with "No test files found" or equivalent — that's fine. If it exits non-zero only because zero tests is treated as failure, that's also fine; the next task adds tests.

- [ ] **Step 10: Commit**

```bash
git add package.json tsconfig.json manifest.json esbuild.config.mjs vitest.config.ts styles.css .gitignore package-lock.json
git commit -m "Scaffold Obsidian plugin (TS, esbuild, Vitest)"
```

---

## Task 2: Pure helpers — `src/filename.ts`

**Files:**
- Create: `src/filename.ts`
- Test: `tests/filename.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `export function sanitize(s: string): string`
  - `export function buildBasename(title: string, author: string | undefined): string`
  - `export function extensionFromUrl(url: string): string`

- [ ] **Step 1: Write failing tests for `sanitize`**

Create `tests/filename.test.ts`:

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL — module `../src/filename` does not exist.

- [ ] **Step 3: Implement `src/filename.ts`**

Create `src/filename.ts`:

```typescript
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test`
Expected: all `filename` tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/filename.ts tests/filename.test.ts
git commit -m "Add pure filename helpers (sanitize, buildBasename, extensionFromUrl)"
```

---

## Task 3: Pure helpers — `src/frontmatter.ts`

**Files:**
- Create: `src/frontmatter.ts`
- Test: `tests/frontmatter.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `export function isProcessableImageUrl(value: unknown): value is string`
  - `export function firstAuthor(value: unknown): string | undefined`
  - `export function wikilinkFor(basename: string): string`

- [ ] **Step 1: Write failing tests**

Create `tests/frontmatter.test.ts`:

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL — `../src/frontmatter` does not exist.

- [ ] **Step 3: Implement `src/frontmatter.ts`**

Create `src/frontmatter.ts`:

```typescript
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test`
Expected: all tests across both files PASS.

- [ ] **Step 5: Commit**

```bash
git add src/frontmatter.ts tests/frontmatter.test.ts
git commit -m "Add pure frontmatter helpers (URL classification, author, wikilink)"
```

---

## Task 4: Image downloader — `src/downloader.ts`

**Files:**
- Create: `src/downloader.ts`

**Interfaces:**
- Consumes: Obsidian's `requestUrl` (from `obsidian` module).
- Produces:
  - `export async function downloadImage(url: string): Promise<ArrayBuffer>`
  - Throws `Error` with a human-readable message on HTTP non-2xx, network failure, or empty body.

Rationale for no unit test: `downloader.ts` is a thin wrapper around `requestUrl`. Mocking `requestUrl` to test "this calls requestUrl" gives near-zero confidence. The function is exercised end-to-end via manual testing in the vault.

- [ ] **Step 1: Implement `src/downloader.ts`**

Create `src/downloader.ts`:

```typescript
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
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 3: Commit**

```bash
git add src/downloader.ts
git commit -m "Add image downloader wrapping Obsidian requestUrl"
```

---

## Task 5: Processor — `src/processor.ts`

**Files:**
- Create: `src/processor.ts`

**Interfaces:**
- Consumes:
  - From `src/filename.ts`: `buildBasename`, `extensionFromUrl`, `sanitize`.
  - From `src/frontmatter.ts`: `isProcessableImageUrl`, `firstAuthor`, `wikilinkFor`.
  - From `src/downloader.ts`: `downloadImage`.
  - From `obsidian`: `App`, `TFile`, `TFolder`, `CachedMetadata`, `Notice`.
- Produces:
  - `export class Processor { constructor(app: App); process(file: TFile, cache: CachedMetadata): Promise<void> }`
  - Behavior: silent skip on missing preconditions; `Notice` on download or write failure; idempotent on re-fire because the rewrite makes `image` a wikilink, which fails `isProcessableImageUrl`.

Rationale for no unit test: `Processor` is glue over Obsidian's `Vault`, `MetadataCache`, and `FileManager` APIs. Faithfully mocking them adds more maintenance than the test prevents; behavior is validated by manual run inside a vault per Task 7.

- [ ] **Step 1: Implement `src/processor.ts`**

Create `src/processor.ts`:

```typescript
import { App, CachedMetadata, Notice, TFile, TFolder } from "obsidian";
import { downloadImage } from "./downloader";
import { buildBasename, extensionFromUrl, sanitize } from "./filename";
import { firstAuthor, isProcessableImageUrl, wikilinkFor } from "./frontmatter";

export class Processor {
  private readonly inFlight = new Set<string>();

  constructor(private readonly app: App) {}

  async process(file: TFile, cache: CachedMetadata): Promise<void> {
    if (this.inFlight.has(file.path)) {
      return;
    }
    const fm = cache.frontmatter;
    if (!fm) {
      return;
    }
    const url = fm.image;
    if (!isProcessableImageUrl(url)) {
      return;
    }
    const title = fm.title;
    if (typeof title !== "string" || title.length === 0) {
      return;
    }
    const basename = buildBasename(title, firstAuthor(fm.author));
    if (basename.length === 0) {
      return;
    }

    this.inFlight.add(file.path);
    try {
      const parentPath = file.parent?.path ?? "";
      const imagesFolder = parentPath === "" || parentPath === "/"
        ? "Images"
        : `${parentPath}/Images`;
      const ext = extensionFromUrl(url);
      const targetPath = `${imagesFolder}/${basename}.${ext}`;

      await this.ensureFolder(imagesFolder);

      const existing = this.app.vault.getAbstractFileByPath(targetPath);
      if (!existing) {
        const data = await downloadImage(url);
        await this.app.vault.createBinary(targetPath, data);
      }

      await this.app.fileManager.processFrontMatter(file, (mut) => {
        mut.image = wikilinkFor(basename);
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      new Notice(`Image Store: ${reason}`);
    } finally {
      this.inFlight.delete(file.path);
    }
  }

  private async ensureFolder(path: string): Promise<void> {
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFolder) {
      return;
    }
    if (existing) {
      throw new Error(`path exists but is not a folder: ${path}`);
    }
    await this.app.vault.createFolder(path);
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 3: Commit**

```bash
git add src/processor.ts
git commit -m "Add per-note Processor orchestrating download and frontmatter rewrite"
```

---

## Task 6: Plugin entry — `main.ts`

**Files:**
- Create: `main.ts`

**Interfaces:**
- Consumes:
  - From `obsidian`: `Plugin`, `TFile`, `CachedMetadata`.
  - From `src/processor.ts`: `Processor`.
- Produces:
  - `export default class ImageStorePlugin extends Plugin`
  - On load: instantiates `Processor`, registers `metadataCache.on('changed', ...)` via `this.registerEvent(...)` (auto-unregistered on unload).
  - On unload: nothing custom (the registered event is auto-cleaned).

- [ ] **Step 1: Implement `main.ts`**

Create `main.ts`:

```typescript
import { CachedMetadata, Plugin, TFile } from "obsidian";
import { Processor } from "./src/processor";

export default class ImageStorePlugin extends Plugin {
  private processor!: Processor;

  async onload(): Promise<void> {
    this.processor = new Processor(this.app);
    this.registerEvent(
      this.app.metadataCache.on("changed", (file: TFile, _data: string, cache: CachedMetadata) => {
        void this.processor.process(file, cache);
      })
    );
  }
}
```

- [ ] **Step 2: Run a production build**

Run: `npm run build`
Expected: `main.js` is produced next to `manifest.json`, no errors.

- [ ] **Step 3: Verify the test suite still passes**

Run: `npm test`
Expected: all pure-helper tests PASS.

- [ ] **Step 4: Commit**

```bash
git add main.ts main.js
git commit -m "Wire plugin lifecycle and metadataCache.changed trigger"
```

Note: `main.js` is intentionally committed alongside source. Obsidian loads the plugin folder directly, and Obsidian plugin convention is to ship `main.js`. If you'd rather keep build output out of git, remove `main.js` from this commit and revisit `.gitignore`.

---

## Task 7: Manual vault verification

**Files:** none (manual test).

**Interfaces:**
- Consumes: full plugin built in Task 6.
- Produces: confirmation that the plugin behaves correctly end-to-end. No code artifact.

The pure layers are unit-tested. The Obsidian-glued layers (`processor.ts`, `main.ts`, `downloader.ts`) need a real vault to validate. Use a throwaway test vault — not the user's working vault — to avoid touching real notes.

- [ ] **Step 1: Build for production**

Run: `npm run build`
Expected: fresh `main.js` produced.

- [ ] **Step 2: Set up a test vault**

Create a new Obsidian vault for testing (e.g., `~/ImageStoreTest`). In its `.obsidian/plugins/` directory, create a folder named `image-store` and copy `main.js`, `manifest.json`, and `styles.css` into it. Enable the plugin in Obsidian's Community Plugins settings (you may need to toggle Restricted Mode off).

- [ ] **Step 3: Happy-path test**

In the test vault, create `Books/` and inside it create `Sample.md` with this content:

```markdown
---
title: Knight Commander of the Doomed Heroes
author:
  - 오늘도요
image: https://cdn.novelupdates.com/images/2026/01/Knight-Commander-of-the-Doomed-Heroes.jpg
---

Body text.
```

Expected after a few seconds:
- File `Books/Images/Knight Commander of the Doomed Heroes-오늘도요.jpg` exists.
- The `image:` line in `Sample.md` is now `image: "[[Knight Commander of the Doomed Heroes-오늘도요.jpg]]"` (Obsidian's `processFrontMatter` may quote the value — that's expected and still renders as a wikilink).
- All other frontmatter fields untouched.
- The note opens with the image visible as an embedded link.

- [ ] **Step 4: Idempotency test**

Edit the `Sample.md` body (add a paragraph). Save.

Expected: no new file written, no changes to `image:`, no notice. (The metadataCache fires again but the guard skips.)

- [ ] **Step 5: Silent-skip test (no image)**

Create `Books/NoImage.md`:

```markdown
---
title: Some Title
---

Body.
```

Expected: no `Images/` activity, no notices, no frontmatter changes.

- [ ] **Step 6: Silent-skip test (already wikilink)**

Create `Books/AlreadyLinked.md`:

```markdown
---
title: Already Done
image: "[[some-image]]"
---
```

Expected: no activity. (`isProcessableImageUrl` returns false on `[[…]]`.)

- [ ] **Step 7: Download-failure test**

Create `Books/BadUrl.md`:

```markdown
---
title: Bad Url
image: https://httpbin.org/status/404
---
```

Expected:
- An Obsidian notice appears reading something like `Image Store: HTTP 404`.
- The `image:` field still contains the URL.
- No file is created under `Images/`.

- [ ] **Step 8: Vault-root note test**

Create `RootNote.md` directly at vault root:

```markdown
---
title: Root Note
image: https://cdn.novelupdates.com/images/2026/01/Knight-Commander-of-the-Doomed-Heroes.jpg
---
```

Expected: `Images/Root Note.jpg` is created at vault root; frontmatter is rewritten to `[[Root Note.jpg]]`.

- [ ] **Step 9: Reuse-existing-file test**

After Step 3 succeeded, create `Books/Duplicate.md` whose `title` and `author` produce the same basename (use the same `title: Knight Commander of the Doomed Heroes` and `author: 오늘도요` with any URL — even a broken one).

Expected: no download attempted (because the file already exists); frontmatter rewritten to the existing wikilink; no notice.

- [ ] **Step 10: If all manual checks passed, tag the verification**

```bash
git commit --allow-empty -m "Verify: end-to-end manual tests pass in vault"
```

If any step fails: capture the failure, return to the relevant Task 2–6, and fix.

---

## Self-Review Notes

- **Spec coverage:** every spec section maps to a task — scaffold (1), pure helpers (2, 3), downloader (4), processor (5), entry/event wiring (6), end-to-end verification (7). All resolved-decisions in the spec's table are implemented: folder casing, multi-author, sanitization rule, `http(s)` URL guard, silent-skip cases, notice on failure, no-extension wikilink, no backfill, Vitest for pure modules.
- **Placeholder scan:** no TBDs, no "add error handling", no "tests for the above" — every code-step contains the actual code.
- **Type consistency:** `Processor.process(file, cache)` signature matches what `main.ts` calls. `downloadImage` returns `Promise<ArrayBuffer>` and `processor.ts` consumes it as `ArrayBuffer`. `wikilinkFor` returns a string assigned to `mut.image`. `firstAuthor` returns `string | undefined` consumed by `buildBasename(title, author?)`. All consistent.
