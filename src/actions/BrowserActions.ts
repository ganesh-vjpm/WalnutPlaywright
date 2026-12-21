import type { Locator, Page } from '@playwright/test';
import { recordAction } from '../utils/ActionRecorder';

/** Page-level browser operations: navigation, load state, titles and screenshots. */
export class BrowserActions {
  constructor(private readonly page: Page) {}

  /** Opens a path relative to the configured baseURL (or an absolute URL). */
  async navigate(pathOrUrl: string): Promise<void> {
    await recordAction(`Navigate to ${pathOrUrl}`, () => this.page.goto(pathOrUrl), this.page);
  }

  async reload(): Promise<void> {
    await this.page.reload();
  }

  async goBack(): Promise<void> {
    await this.page.goBack();
  }

  async goForward(): Promise<void> {
    await this.page.goForward();
  }

  async currentUrl(): Promise<string> {
    return this.page.url();
  }

  async pageTitle(): Promise<string> {
    return this.page.title();
  }

  async waitForLoad(state: 'load' | 'domcontentloaded' | 'networkidle' = 'load'): Promise<void> {
    await this.page.waitForLoadState(state);
  }

  /** Takes a full-page PNG. Pass a path to also save it to disk. */
  async screenshot(savePath?: string): Promise<Buffer> {
    return this.page.screenshot({ fullPage: true, path: savePath });
  }

  async logout(logoutButton: Locator, afterLogoutUrl: RegExp = /\/login/): Promise<void> {
    await logoutButton.click();
    await this.page.waitForURL(afterLogoutUrl);
  }

  async clearCookies(): Promise<void> {
    await this.page.context().clearCookies();
  }
}
