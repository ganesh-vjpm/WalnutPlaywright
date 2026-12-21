import type { Page } from '@playwright/test';

export const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Locators for an action item's detail view (opened from the list or the Workboard). */
export const actionItemDetailLocators = (page: Page) => ({
  statusCombobox: page.locator('xpath=//*[contains(normalize-space(text()), "Status:")]/following::*[@role="combobox"][1]'),
  assigneeCombobox: page.locator('xpath=//*[normalize-space(text())="Assignee:"]/following::*[@role="combobox"][1]'),
  option: (name: string) => page.getByRole('option', { name: new RegExp(`^${escapeRegex(name)}`) }),
  saveButton: page.getByRole('button', { name: 'Save', exact: true }),
  editTitleButton: page.getByRole('button', { name: 'Edit title', exact: true }),
  titleHeading: page.locator('main').getByRole('heading', { level: 1 }),
  updatedToast: page.getByText(/updated successfully/i).first(),
});
