"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ImageStorePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");

// src/processor.ts
var import_obsidian2 = require("obsidian");

// src/downloader.ts
var import_obsidian = require("obsidian");
async function downloadImage(url) {
  let response;
  try {
    response = await (0, import_obsidian.requestUrl)({ url, method: "GET", throw: false });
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

// src/filename.ts
var ILLEGAL = /[\/\\:*?"<>|]/g;
var VALID_EXT = /^[a-z0-9]{2,5}$/;
function sanitize(s) {
  return s.replace(ILLEGAL, "");
}
function buildBasename(title, author) {
  const cleanTitle = sanitize(title);
  if (author === void 0) {
    return cleanTitle;
  }
  const cleanAuthor = sanitize(author);
  if (cleanAuthor.length === 0) {
    return cleanTitle;
  }
  return `${cleanTitle}-${cleanAuthor}`;
}
function extensionFromUrl(url) {
  let pathname;
  try {
    pathname = new URL(url).pathname;
  } catch (e) {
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

// src/frontmatter.ts
function isProcessableImageUrl(value) {
  return typeof value === "string" && /^https?:\/\//.test(value);
}
function firstAuthor(value) {
  if (typeof value === "string") {
    return value.length > 0 ? value : void 0;
  }
  if (Array.isArray(value) && value.length > 0) {
    const first = value[0];
    return typeof first === "string" && first.length > 0 ? first : void 0;
  }
  return void 0;
}
function wikilinkFor(basename) {
  return `[[${basename}]]`;
}

// src/processor.ts
var Processor = class {
  constructor(app) {
    this.app = app;
    this.inFlight = /* @__PURE__ */ new Set();
  }
  async process(file, cache) {
    var _a, _b;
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
      const parentPath = (_b = (_a = file.parent) == null ? void 0 : _a.path) != null ? _b : "";
      const imagesFolder = parentPath === "" || parentPath === "/" ? "Images" : `${parentPath}/Images`;
      const ext = extensionFromUrl(url);
      const filename = `${basename}.${ext}`;
      const targetPath = `${imagesFolder}/${filename}`;
      await this.ensureFolder(imagesFolder);
      const existing = this.app.vault.getAbstractFileByPath(targetPath);
      if (!existing) {
        const data = await downloadImage(url);
        await this.app.vault.createBinary(targetPath, data);
      }
      await this.app.fileManager.processFrontMatter(file, (mut) => {
        mut.image = wikilinkFor(filename);
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      new import_obsidian2.Notice(`Image Store: ${reason}`);
    } finally {
      this.inFlight.delete(file.path);
    }
  }
  async ensureFolder(path) {
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof import_obsidian2.TFolder) {
      return;
    }
    if (existing) {
      throw new Error(`path exists but is not a folder: ${path}`);
    }
    await this.app.vault.createFolder(path);
  }
};

// main.ts
var ImageStorePlugin = class extends import_obsidian3.Plugin {
  async onload() {
    this.processor = new Processor(this.app);
    this.registerEvent(
      this.app.metadataCache.on("changed", (file, _data, cache) => {
        void this.processor.process(file, cache);
      })
    );
  }
};
