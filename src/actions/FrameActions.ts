import type { FrameLocator, Locator, Page } from '@playwright/test';

/** Elements inside iframes. Pass the selector of the iframe itself, then a selector inside it. */
export class FrameActions {
  constructor(private readonly page: Page) {}

  /** A handle for the iframe that matches `frameSelector`. */
  frame(frameSelector: string): FrameLocator {
    return this.page.frameLocator(frameSelector);
  }

  /** A locator for an element inside the iframe. */
  elementIn(frameSelector: string, elementSelector: string): Locator {
    return this.frame(frameSelector).locator(elementSelector);
  }

  async waitForFrame(frameSelector: string, timeout = 10_000): Promise<void> {
    await this.frame(frameSelector).locator("body").waitFor({ state: "attached", timeout });
  }
}
