import type { Page } from '@playwright/test';

export const usersLocators = (page: Page) => ({
  heading: page.getByRole('heading', { name: 'Users' }),
});
