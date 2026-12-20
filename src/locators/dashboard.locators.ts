import type { Page } from '@playwright/test';

export const dashboardLocators = (page: Page) => ({
  heading: page.getByRole('heading', { name: 'Dashboard' }),
  // WalnutAI dashboard greeting
  welcomeBanner: page.getByRole('heading', { name: /^Welcome back,/ }),
});
