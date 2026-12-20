import type { Page } from '@playwright/test';

export const profileLocators = (page: Page) => ({
  heading: page.getByRole('heading', { name: 'Profile' }),
});
