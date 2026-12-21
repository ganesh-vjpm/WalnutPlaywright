import type { Locator, Page } from '@playwright/test';
import { recordAction, describeLocator } from '../utils/ActionRecorder';

/**
 * Element operations. Each action is recorded as its own report step with a screenshot
 * taken after it. Pass the page so screenshots can be taken; without it, steps are still recorded.
 */
export class ElementActions {
  constructor(private readonly page?: Page) {}

  async click(locator: Locator): Promise<void> {
    await recordAction(`Click ${describeLocator(locator)}`, () => locator.click(), this.page);
  }

  async fill(locator: Locator, value: string): Promise<void> {
    await recordAction(`Fill ${describeLocator(locator)} with "${value}"`, () => locator.fill(value), this.page);
  }

  /**
   * Fills a secret (password, token). Sets the value in the page directly, so the
   * typed value does not appear as a step name in Playwright or Allure reports.
   */
  async fillSecret(locator: Locator, value: string): Promise<void> {
    await recordAction(
      `Enter ${describeLocator(locator)} (masked)`,
      () =>
        locator.evaluate((el, secret) => {
          const input = el as HTMLInputElement;
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
          setter?.call(input, secret);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }, value),
      this.page,
    );
  }

  async getText(locator: Locator): Promise<string> {
    return (await locator.textContent())?.trim() ?? '';
  }

  async isVisible(locator: Locator, timeoutMs = 5_000): Promise<boolean> {
    try {
      await locator.waitFor({ state: 'visible', timeout: timeoutMs });
      return true;
    } catch {
      return false;
    }
  }

  async check(locator: Locator): Promise<void> {
    await recordAction(`Check ${describeLocator(locator)}`, () => locator.check(), this.page);
  }

  async uncheck(locator: Locator): Promise<void> {
    await recordAction(`Uncheck ${describeLocator(locator)}`, () => locator.uncheck(), this.page);
  }

  async isChecked(locator: Locator): Promise<boolean> {
    return locator.isChecked();
  }

  async clearText(locator: Locator): Promise<void> {
    await recordAction(`Clear ${describeLocator(locator)}`, () => locator.clear(), this.page);
  }

  async waitForVisible(locator: Locator, timeout = 10_000): Promise<void> {
    await locator.waitFor({ state: 'visible', timeout });
  }

  async waitForHidden(locator: Locator, timeout = 10_000): Promise<void> {
    await locator.waitFor({ state: 'hidden', timeout });
  }
}
