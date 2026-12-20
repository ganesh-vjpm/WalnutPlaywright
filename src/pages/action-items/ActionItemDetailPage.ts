import { expect, type Page } from '@playwright/test';
import { actionItemDetailLocators } from '../../locators/action-item-detail.locators';

export class ActionItemDetailPage {
  private readonly locators;

  constructor(private readonly page: Page) {
    this.locators = actionItemDetailLocators(page);
  }

  /** Key of the open item, read from the page (for example the key shown under the title). */
  async itemKey(): Promise<string> {
    const keyText = this.page.locator('main').getByText(/^[A-Z]{2}_\d+$/).first();
    await expect(keyText).toBeVisible();
    return ((await keyText.textContent()) ?? '').trim();
  }

  async status(): Promise<string> {
    return ((await this.locators.statusCombobox.textContent()) ?? '').trim();
  }

  async assignee(): Promise<string> {
    return ((await this.locators.assigneeCombobox.textContent()) ?? '').trim();
  }

  async setStatus(status: string): Promise<void> {
    await this.locators.statusCombobox.click();
    await this.locators.option(status).click();
  }

  /** Assigns the item to the named user and saves. */
  async assignTo(userName: string): Promise<void> {
    await this.locators.assigneeCombobox.click();
    await this.locators.option(userName).click();
    await this.locators.saveButton.click();
    await expect(this.locators.updatedToast).toBeVisible();
  }
}
