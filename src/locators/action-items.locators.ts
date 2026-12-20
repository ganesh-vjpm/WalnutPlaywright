import type { Page } from '@playwright/test';

// Locators for the WalnutAI Action Items list and the create/edit form.
// Dropdowns have no accessible names, so they are found by the label before them
// (for example "Status:") and the first combobox that follows it.
export const actionItemLocators = (page: Page) => ({
  // List page
  newItemButton: page.getByRole('button', { name: 'Action Item', exact: true }),
  typeMenuItem: (type: string) => page.getByRole('menuitem', { name: type, exact: true }),

  // Form
  titleInput: page.getByPlaceholder('Enter title...'),
  statusCombobox: page.getByText('Status:', { exact: true }).locator('xpath=following::*[@role="combobox"][1]'),
  priorityCombobox: page.getByText('Priority:', { exact: true }).locator('xpath=following::*[@role="combobox"][1]'),
  assigneeCombobox: page.getByText('Assignee:', { exact: true }).locator('xpath=following::*[@role="combobox"][1]'),
  // Name matches from the start: assignee options also carry the email as a second line.
  option: (name: string) => page.getByRole('option', { name: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }),
  pointsInput: page.getByPlaceholder('Points'),
  editDescriptionButton: page.getByRole('button', { name: 'Edit description' }),
  descriptionEditor: page.locator('[contenteditable="true"]').nth(0),
  // Only Story forms have Acceptance Criteria.
  acceptanceCriteriaHeading: page.getByText(/^Acceptance Criteria/),
  editAcceptanceCriteriaButton: page.getByRole('button', { name: 'Edit acceptance criteria' }),
  acceptanceCriteriaEditor: page.locator('[contenteditable="true"]').last(),
  tagsInput: page.getByPlaceholder('Add a tag and press Enter'),
  saveButton: page.getByRole('button', { name: 'Save', exact: true }),
});
