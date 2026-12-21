import type { Locator } from '@playwright/test';

/** File upload through an <input type="file"> element. */
export class UploadActions {
  /** Sets one or more files on the input. The input can be hidden; Playwright still sets its files. */
  async upload(fileInput: Locator, filePaths: string | string[]): Promise<void> {
    await fileInput.setInputFiles(filePaths);
  }

  /** Removes any selected files from the input. */
  async clear(fileInput: Locator): Promise<void> {
    await fileInput.setInputFiles([]);
  }
}
