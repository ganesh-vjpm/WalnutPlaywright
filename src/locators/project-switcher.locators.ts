import type { Page } from '@playwright/test';

export const projectSwitcherLocators = (page: Page) => ({
  // Header button that shows the current project name (second button in the banner,
  // after the Toggle Sidebar button).
  trigger: page.getByRole('banner').getByRole('button').nth(1),
  searchInput: page.getByPlaceholder('Search projects...'),
  // Dropdown item. The trigger can show the same name, so take the last match (the dropdown item).
  option: (name: string) => page.getByRole('button', { name, exact: true }).last(),
});
