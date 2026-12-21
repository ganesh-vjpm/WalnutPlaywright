import type { Page } from '@playwright/test';

/** Browser windows and tabs: open a new one from an action, switch to it, close it, resize it. */
export class WindowActions {
  constructor(private readonly page: Page) {}

  /**
   * Runs `trigger` (for example a link with target="_blank"), waits for the new tab,
   * and returns it. The new tab is fully loaded before it is returned.
   */
  async waitForNewPage(trigger: () => Promise<void>, timeout = 30_000): Promise<Page> {
    const [newPage] = await Promise.all([
      this.page.context().waitForEvent('page', { timeout }),
      trigger(),
    ]);
    await newPage.waitForLoadState('load');
    return newPage;
  }

  async close(): Promise<void> {
    await this.page.close();
  }

  async resize(width: number, height: number): Promise<void> {
    await this.page.setViewportSize({ width, height });
  }

  pageCount(): number {
    return this.page.context().pages().length;
  }

  pageAt(index: number): Page {
    const target = this.page.context().pages()[index];
    if (!target) throw new Error(`No tab at index ${index}`);
    return target;
  }

  async bringToFront(): Promise<void> {
    await this.page.bringToFront();
  }
}
