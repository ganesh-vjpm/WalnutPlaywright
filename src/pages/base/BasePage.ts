import type { Page } from '@playwright/test';
import { recordAction } from '../../utils/ActionRecorder';

export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  protected async navigate(path: string): Promise<void> {
    await recordAction(`Navigate to ${path}`, () => this.page.goto(path), this.page);
  }

  async waitForPageLoad(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getTitle(): Promise<string> {
    return this.page.title();
  }
}
