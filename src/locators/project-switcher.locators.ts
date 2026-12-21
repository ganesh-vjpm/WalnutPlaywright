import type { Page } from '@playwright/test';

export const projectSwitcherLocators = (page: Page) => ({
  // Header button that shows the current project name (second button in the banner,
  // after the Toggle Sidebar button).
  trigger: page.getByRole('banner').getByRole('button').nth(1),
  searchInput: page.getByPlaceholder('Search projects...'),
  // Dropdown item. Its accessible name includes its badge (for example "CHECKWAL active"), so match the
  // start of the name. The trigger can show the same name, so take the last match (the dropdown item).
  option: (name: string) =>
    page.getByRole('button', { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }).last(),
});
