import { expect, type Page } from '@playwright/test';
import { dashboardLocators } from '../locators/dashboard.locators';

/** Name of the logged-in user, read from the dashboard greeting ("Welcome back, <name>"). */
export async function loggedInUserName(page: Page): Promise<string> {
  const banner = dashboardLocators(page).welcomeBanner;
  await expect(banner).toBeVisible();
  const text = ((await banner.textContent()) ?? '').trim();
  const name = text.replace(/^Welcome back,\s*/, '').replace(/[!.]+$/, '').trim();
  if (!name) throw new Error(`Could not read the logged-in user from the greeting "${text}"`);
  return name;
}
