# Image Store — Design

## Purpose

Obsidian plugin that, immediately after a new note is created (typically by Obsidian Web Clipper), finds the `image` URL in the note's YAML frontmatter, downloads the image into a sibling `Images/` folder, and rewrites the frontmatter field to an internal wikilink pointing at the downloaded file.

The plugin processes each note **once**. It does not continuously monitor or backfill existing notes.

## User-facing behavior

Given a note `Books/Knight Commander.md` with frontmatter:

```yaml
---
author:
  - 오늘도요
image: https://cdn.novelupdates.com/images/2026/01/Knight-Commander-of-the-Doomed-Heroes.jpg
title: Knight Commander of the Doomed Heroes
---
```

After processing:

- The file `Books/Images/Knight Commander of the Doomed Heroes-오늘도요.jpg` exists.
- The note's frontmatter `image` field is rewritten to `[[Knight Commander of the Doomed Heroes-오늘도요.jpg]]`. The extension is included because Obsidian's frontmatter wikilink resolver needs the full filename for non-markdown files; without it, the link resolves to a note rather than the image.
- All other frontmatter fields are unchanged.

If the note has no `image` field, an empty/non-URL `image` field, or any required precondition is missing, the plugin does nothing (silent skip).

## Architecture

Modular TypeScript plugin. Each module has one responsibility and can be unit-tested in isolation where it doesn't require Obsidian APIs.

```
Image-Store/
├── main.ts                  # Plugin class; wires lifecycle and the metadataCache trigger
├── src/
│   ├── processor.ts         # Orchestrates the per-note workflow
│   ├── downloader.ts        # Image fetch via Obsidian's requestUrl
│   ├── filename.ts          # Pure: sanitize, build basename, derive extension
│   └── frontmatter.ts       # Pure helpers: classify field value, build wikilink string
├── tests/
│   ├── filename.test.ts
│   └── frontmatter.test.ts
├── manifest.json
├── package.json
├── tsconfig.json
├── esbuild.config.mjs
├── vitest.config.ts
└── styles.css               # empty; required by Obsidian
```

### Module responsibilities

- **`main.ts`** — Plugin class extending `Plugin`. Registers a `metadataCache.on('changed')` listener on load, unregisters on unload. Holds the in-flight `Set<string>` and the `Processor` instance. No business logic.
- **`src/processor.ts`** — `Processor` class. Takes an `App` and an in-flight set. Exposes `process(file, cache)`. Orchestrates parse → download → frontmatter rewrite. Owns error handling and user-visible notices.
- **`src/downloader.ts`** — `downloadImage(url): Promise<{ data: ArrayBuffer; extension: string }>`. Uses `requestUrl` (avoids CORS). Throws on non-2xx, network error, or empty body.
- **`src/filename.ts`** — Pure functions:
  - `sanitize(s: string): string` — strips `/ \ : * ? " < > |`.
  - `buildBasename(title: string, author: string | undefined): string` — `${sanitize(title)}` or `${sanitize(title)}-${sanitize(author)}`.
  - `extensionFromUrl(url: string): string` — parses `new URL(url).pathname`, takes the substring after the last `.`, lowercases it, and returns it if it matches `/^[a-z0-9]{2,5}$/`. Falls back to `'jpg'`. Query strings and fragments are ignored because `URL.pathname` excludes them.
- **`src/frontmatter.ts`** — Pure functions:
  - `isProcessableImageUrl(value: unknown): value is string` — true only for strings starting with `http://` or `https://`.
  - `firstAuthor(value: unknown): string | undefined` — handles `string`, `string[]`, or missing/empty.
  - `wikilinkFor(name: string): string` — returns `[[name]]`. The processor passes the full filename (`basename.ext`) so the resulting frontmatter link resolves to the image file in Obsidian.

### Data flow

1. **Trigger.** `metadataCache.on('changed', file, _, cache)` fires after Obsidian successfully parses a note's frontmatter. This is the "Web Clipper finished writing" signal — no debounce needed because the event only fires when the frontmatter is valid YAML.
2. **Guard.** If `file.path` is already in the in-flight set, return. Otherwise add it (and `finally`-remove it).
3. **Preconditions.** From `cache.frontmatter`:
   - `image` must satisfy `isProcessableImageUrl` → else silent skip.
   - `title` must be a non-empty string (not a list, not missing) → else silent skip. After `sanitize(title)` the result must also be non-empty.
4. **Build target path.** `<imagesFolder>/<basename>.<ext>` where:
   - `imagesFolder` = `Images` if the note is at vault root (`file.parent.path === ''` or `'/'`), otherwise `${file.parent.path}/Images`.
   - `basename` = `buildBasename(title, firstAuthor(author))`.
   - `ext` = `extensionFromUrl(url)`.
5. **Ensure folder exists.** If `vault.getAbstractFileByPath(imagesFolder)` returns `null`, call `vault.createFolder(imagesFolder)`. (Checking first avoids racing on the "folder exists" error message, which is not part of Obsidian's documented contract.)
6. **Reuse-or-download.** If `vault.getAbstractFileByPath(targetPath)` returns an existing file → skip download. Otherwise call `downloadImage(url)` and `vault.createBinary(targetPath, data)`.
7. **Rewrite frontmatter.** `app.fileManager.processFrontMatter(file, fm => { fm.image = wikilinkFor(`${basename}.${ext}`) })`. This API safely mutates only the `image` field.

### Re-entrancy

`processFrontMatter` will itself cause another `metadataCache.changed` event. Re-entry is prevented in two layers:

- The in-flight `Set<string>` blocks concurrent runs for the same path.
- After the rewrite, `image` is `[[…]]`, so `isProcessableImageUrl` returns false and the next fire silently skips.

## Error handling

All errors are caught at the `Processor.process` boundary.

- **Network / HTTP failure / empty body** — `new Notice('Image Store: download failed — <reason>')`. Frontmatter is not touched; user can fix or retry.
- **Folder creation error other than "exists"** — same notice pattern, processor exits.
- **`processFrontMatter` error** — same notice. Downloaded file remains on disk (acceptable; user can re-run or delete).
- **Missing/invalid preconditions** (no `image`, no `title`, image already a wikilink) — silent skip; no notice, no console log.

## Backfill

None. The plugin processes only notes whose `metadataCache.changed` event fires *after* the plugin is loaded. Pre-existing notes with URL-valued `image` fields are not retroactively processed.

## Testing

- **Vitest** for pure modules: `src/filename.ts`, `src/frontmatter.ts`. These cover sanitization, multi-author handling, URL classification, extension parsing, wikilink formatting, edge cases (empty strings, non-string YAML values, URLs without extensions).
- **`src/downloader.ts`** — light unit test with a mocked `requestUrl` to confirm error mapping.
- **`src/processor.ts`** and **`main.ts`** — manually tested in a vault. Obsidian's plugin model makes end-to-end automated tests heavy; out of scope.

## Build

Standard Obsidian plugin scaffold:

- `esbuild` bundles `main.ts` → `main.js` next to `manifest.json` (so the plugin folder is directly loadable by Obsidian).
- `tsconfig.json` targets ES2018, module `esnext`, strict mode on.
- `package.json` scripts: `dev` (watch), `build` (production), `test` (vitest).
- Dependencies: `obsidian` (types), `typescript`, `esbuild`, `vitest`. No runtime dependencies — only Obsidian APIs.

## Out of scope

- Settings UI (none required; all behavior is fixed by spec).
- Backfilling existing notes.
- Commands in the command palette.
- Image format conversion or resizing.
- Updating notes if the image URL later changes.
- Handling notes outside the standard Markdown file type.

## Open decisions resolved during brainstorming

| Topic | Decision |
|---|---|
| Trigger | `metadataCache.on('changed')` |
| Extension | Parsed from URL pathname; fallback `.jpg` |
| Collisions | Reuse existing file at target path; skip download |
| Folder name | `Images` (capitalized) |
| Multi-author | Use first author only |
| Illegal filename chars | Strip entirely |
| Missing/invalid `image` field | Silent skip |
| Download failure | `Notice` shown; note untouched |
| Wikilink format | `[[basename.ext]]` (extension included; required for Obsidian frontmatter to resolve to the image file) |
| Backfill | None |
| Tests | Vitest for pure modules |
