import { test, type Locator, type Page } from '@playwright/test';
import { STEP_SEPARATOR } from './ScreenshotUtils';

/** Readable name for a locator, used as the step name, for example getByPlaceholder('Enter your email'). */
export const describeLocator = (locator: Locator): string => locator.toString();

/**
 * Runs one browser action as its own report step. When a page is given and `shot` is true,
 * a full-page screenshot is attached to that step after the action completes.
 */
export async function recordAction<T>(
  name: string,
  body: () => Promise<T>,
  page?: Page,
  shot = true,
): Promise<T> {
  return test.step(name, async () => {
    const result = await body();
    if (shot && page) {
      const png = await page.screenshot({ fullPage: true });
      await test.info().attach(`${name}${STEP_SEPARATOR}after`, { body: png, contentType: 'image/png' });
    }
    return result;
  });
}
