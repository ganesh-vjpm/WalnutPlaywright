import type { Locator, Page } from '@playwright/test';

/** Keyboard input on the page. Key names follow Playwright (for example 'Enter', 'Escape', 'Control+A'). */
export class KeyboardActions {
  constructor(private readonly page: Page) {}

  async press(key: string): Promise<void> {
    await this.page.keyboard.press(key);
  }

  /** Types text one key at a time. `delayMs` sets the pause between keys. */
  async type(text: string, delayMs = 0): Promise<void> {
    await this.page.keyboard.type(text, { delay: delayMs });
  }

  async pressEnter(): Promise<void> {
    await this.press('Enter');
  }

  async pressEscape(): Promise<void> {
    await this.press('Escape');
  }

  async selectAll(locator: Locator): Promise<void> {
    await locator.click();
    await this.press("Control+A");
  }
}
