import { expect, type Page } from '@playwright/test';
import { actionItemDetailLocators } from '../../locators/action-item-detail.locators';
import { actionItemLocators } from '../../locators/action-items.locators';

export class ActionItemDetailPage {
  private readonly locators;
  private readonly form;

  constructor(private readonly page: Page) {
    this.locators = actionItemDetailLocators(page);
    this.form = actionItemLocators(page);
  }

  /** Title shown in the open item. */
  async title(): Promise<string> {
    return ((await this.locators.titleHeading.textContent()) ?? '').trim();
  }

  /** Replaces the title. Opens the title editor first. */
  async editTitle(newTitle: string): Promise<void> {
    await this.locators.editTitleButton.click();
    await this.form.titleInput.fill(newTitle);
  }

  /** Sets priority from the dropdown. */
  async setPriority(priority: string): Promise<void> {
    await this.form.priorityCombobox.click();
    await this.form.option(priority).click();
  }

  /** Replaces the description. Opens the description editor first. */
  async editDescription(text: string): Promise<void> {
    await this.form.editDescriptionButton.click();
    await this.form.descriptionEditor.fill(text);
  }

  async addTag(tag: string): Promise<void> {
    await this.form.tagsInput.fill(tag);
    await this.form.tagsInput.press('Enter');
  }

  /** Saves the changes and waits for the confirmation message. */
  async save(): Promise<void> {
    await this.locators.saveButton.click();
    await expect(this.locators.updatedToast).toBeVisible();
  }

  /** Priority currently shown in the open item. */
  async priority(): Promise<string> {
    return ((await this.form.priorityCombobox.textContent()) ?? '').trim();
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
