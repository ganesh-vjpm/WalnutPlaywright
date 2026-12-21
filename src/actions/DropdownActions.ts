import type { Locator, Page } from '@playwright/test';

/**
 * Dropdowns in two kinds: native <select> elements, and custom comboboxes
 * (click to open, then click an option in the list).
 */
export class DropdownActions {
  constructor(private readonly page: Page) {}

  /** Selects an option of a native <select> by its visible label. */
  async selectByLabel(select: Locator, label: string): Promise<void> {
    await select.selectOption({ label });
  }

  /** Selects an option of a native <select> by its value attribute. */
  async selectByValue(select: Locator, value: string): Promise<void> {
    await select.selectOption({ value });
  }

  /** Current selected label of a native <select>. */
  async selectedLabel(select: Locator): Promise<string> {
    return (await select.locator('option:checked').textContent())?.trim() ?? '';
  }

  /**
   * Opens a custom combobox and picks the option whose name starts with `optionName`.
   * The prefix match lets options that include extra text (such as an email) still match.
   */
  async pickCustomOption(combobox: Locator, optionName: string): Promise<void> {
    await combobox.click();
    const escaped = optionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await this.page.getByRole('option', { name: new RegExp(`^${escaped}`) }).click();
  }

  async selectedLabels(select: Locator): Promise<string[]> {
    return select.locator("option:checked").allTextContents();
  }

  async optionCount(select: Locator): Promise<number> {
    return select.locator("option").count();
  }
}
