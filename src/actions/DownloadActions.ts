import type { Page } from '@playwright/test';
import path from 'path';

export interface SavedDownload {
  suggestedFilename: string;
  savedTo: string;
}

/** Captures a file download started by an action, and saves it to a folder. */
export class DownloadActions {
  constructor(private readonly page: Page) {}

  /**
   * Runs `trigger` (for example a click on an export button), waits for the download it starts,
   * and saves the file into `saveDir`.
   */
  async saveDownloadFrom(trigger: () => Promise<void>, saveDir: string, timeout = 30_000): Promise<SavedDownload> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download', { timeout }),
      trigger(),
    ]);
    const savedTo = path.join(saveDir, download.suggestedFilename());
    await download.saveAs(savedTo);
    return { suggestedFilename: download.suggestedFilename(), savedTo };
  }
}
