import type { Page } from '@playwright/test';

/** Locators for the Workboard page. The Kanban board shows only items assigned to the logged-in user. */
export const workboardLocators = (page: Page) => ({
  heading: page.getByRole('heading', { name: 'Project Workboard' }),
  search: page.getByPlaceholder('Search items by key or title'),
  // Kanban column headings. Read from the board, so the statuses are not fixed in code.
  columnHeadings: page.locator('div.grid.grid-cols-4 h3'),
  // Kanban cards are buttons with a title heading. The search picker also lists the key, so it is excluded here.
  card: (key: string) => page.locator('button, [role="button"]').filter({ has: page.locator('h4'), hasText: key }).first(),
  // dnd-kit sortable wrapper around each card. The key and column come from runtime values, not literals.
  sortableCard: (key: string) =>
    page.locator('[role="button"][aria-roledescription="sortable"]').filter({ hasText: key }).first(),
  columnHeading: (name: string) => page.getByRole('heading', { level: 3, name, exact: true }),
  // Droppable area inside a column. The grab point is taken from this box.
  dropArea: (columnName: string) =>
    page
      .locator('div.space-y-2')
      .filter({ has: page.getByRole('heading', { name: columnName, exact: true }) })
      .locator('div.h-full.rounded-lg.transition-all.duration-300.p-2')
      .first(),
});
