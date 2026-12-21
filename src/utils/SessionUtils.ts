import { expect, type Page } from '@playwright/test';
import { dashboardLocators } from '../locators/dashboard.locators';

/**
 * Waits for the dashboard after sign-in. Sign-in can take longer than a normal check,
 * so this allows 30 seconds before failing.
 */
export async function waitForDashboard(page: Page): Promise<void> {
  await expect(dashboardLocators(page).welcomeBanner).toBeVisible({ timeout: 30_000 });
}

/** Name of the logged-in user, read from the dashboard greeting ("Welcome back, <name>"). */
export async function loggedInUserName(page: Page): Promise<string> {
  const banner = dashboardLocators(page).welcomeBanner;
  await expect(banner).toBeVisible();
  const text = ((await banner.textContent()) ?? '').trim();
  const name = text.replace(/^Welcome back,\s*/, '').replace(/[!.]+$/, '').trim();
  if (!name) throw new Error(`Could not read the logged-in user from the greeting "${text}"`);
  return name;
}
