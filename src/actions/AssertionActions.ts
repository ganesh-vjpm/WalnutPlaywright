import { expect, type Locator, type Page } from '@playwright/test';
import { recordAction, describeLocator } from '../utils/ActionRecorder';

/**
 * Reusable assertions. Each check is recorded as its own report step ("Verify ...").
 * Page-level checks (URL, title) also take a screenshot, so each page change is visible in the report.
 * Every check waits (auto-retries) up to the timeout, then fails the test with a clear message.
 */
export class AssertionActions {
  constructor(private readonly page: Page) {}

  async expectVisible(locator: Locator, timeout = 10_000): Promise<void> {
    await recordAction(`Verify visible: ${describeLocator(locator)}`, () =>
      expect(locator, `Expected visible: ${locator}`).toBeVisible({ timeout }), undefined, false);
  }

  async expectHidden(locator: Locator, timeout = 10_000): Promise<void> {
    await recordAction(`Verify hidden: ${describeLocator(locator)}`, () =>
      expect(locator, `Expected hidden: ${locator}`).toBeHidden({ timeout }), undefined, false);
  }

  async expectEnabled(locator: Locator, timeout = 10_000): Promise<void> {
    await recordAction(`Verify enabled: ${describeLocator(locator)}`, () =>
      expect(locator, `Expected enabled: ${locator}`).toBeEnabled({ timeout }), undefined, false);
  }

  async expectDisabled(locator: Locator, timeout = 10_000): Promise<void> {
    await recordAction(`Verify disabled: ${describeLocator(locator)}`, () =>
      expect(locator).toBeDisabled({ timeout }), undefined, false);
  }

  async expectText(locator: Locator, text: string | RegExp, timeout = 10_000): Promise<void> {
    await recordAction(`Verify text "${text}": ${describeLocator(locator)}`, () =>
      expect(locator, `Expected text ${text}: ${locator}`).toContainText(text, { timeout }), undefined, false);
  }

  async expectValue(locator: Locator, value: string, timeout = 10_000): Promise<void> {
    await recordAction(`Verify value "${value}": ${describeLocator(locator)}`, () =>
      expect(locator, `Expected value ${value}: ${locator}`).toHaveValue(value, { timeout }), undefined, false);
  }

  async expectCount(locator: Locator, count: number, timeout = 10_000): Promise<void> {
    await recordAction(`Verify count ${count}: ${describeLocator(locator)}`, () =>
      expect(locator, `Expected ${count} elements: ${locator}`).toHaveCount(count, { timeout }), undefined, false);
  }

  async expectChecked(locator: Locator, checked = true, timeout = 10_000): Promise<void> {
    await recordAction(`Verify checked=${checked}: ${describeLocator(locator)}`, () =>
      expect(locator).toBeChecked({ checked, timeout }), undefined, false);
  }

  async expectAttribute(locator: Locator, name: string, value: string | RegExp, timeout = 10_000): Promise<void> {
    await recordAction(`Verify attribute ${name}="${value}": ${describeLocator(locator)}`, () =>
      expect(locator, `Expected attribute ${name}`).toHaveAttribute(name, value, { timeout }), undefined, false);
  }

  /** Page change check: the URL matches, then a screenshot of the page is attached. */
  async expectUrl(pattern: string | RegExp, timeout = 10_000): Promise<void> {
    await recordAction(`Verify URL matches ${pattern}`, () =>
      expect(this.page, `Expected URL ${pattern}`).toHaveURL(pattern, { timeout }), this.page);
  }

  /** Page change check: the URL no longer matches, then a screenshot of the page is attached. */
  async expectNotUrl(pattern: RegExp, timeout = 10_000): Promise<void> {
    await recordAction(`Verify URL does not match ${pattern}`, () =>
      expect(this.page, `Expected URL not ${pattern}`).not.toHaveURL(pattern, { timeout }), this.page);
  }

  /** Page change check: the title matches, then a screenshot of the page is attached. */
  async expectTitle(title: string | RegExp, timeout = 10_000): Promise<void> {
    await recordAction(`Verify title matches ${title}`, () =>
      expect(this.page, `Expected title ${title}`).toHaveTitle(title, { timeout }), this.page);
  }
}
