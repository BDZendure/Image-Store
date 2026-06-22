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
