import { App, CachedMetadata, Notice, TFile, TFolder } from "obsidian";
import { downloadImage } from "./downloader";
import { buildBasename, extensionFromUrl } from "./filename";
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
