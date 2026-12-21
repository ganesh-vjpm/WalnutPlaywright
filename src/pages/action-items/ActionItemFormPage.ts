import type { Locator, Page } from '@playwright/test';
import { ElementActions } from '../../actions/ElementActions';
import { actionItemLocators } from '../../locators/action-items.locators';

/** Built-in types, or a custom type name as it appears in the Action Item menu (for example "Spike"). */
export type ActionItemType = 'Epic' | 'Feature' | 'Story' | 'Task' | 'Defect' | (string & {});

export interface ActionItemData {
  type: ActionItemType;
  title: string;
  status?: string;
  priority?: string;
  assignee?: string;
  points?: number;
  description?: string;
  acceptanceCriteria?: string; // used only when the Acceptance Criteria field is visible
  tags?: string[];
}

const ACCEPTANCE_CHECK_MS = 2_000;

export class ActionItemFormPage {
  private readonly actions: ElementActions;
  private readonly el;

  constructor(private readonly page: Page) {
    this.actions = new ElementActions(page);
    this.el = actionItemLocators(page);
  }

  /**
   * Custom types offered by the Action Item menu in the current project: every menu entry
   * except the built-in types and non-type entries (such as "Add using AI").
   */
  async customTypesInMenu(builtinLabels: string[], nonTypePrefixes: string[]): Promise<string[]> {
    await this.page.goto('/stories');
    await this.actions.click(this.el.newItemButton);
    await this.page.getByRole('menuitem').first().waitFor({ state: 'visible' });
    const labels = (await this.page.getByRole('menuitem').allTextContents()).map((t) => t.trim()).filter(Boolean);
    await this.page.keyboard.press('Escape');
    return labels.filter(
      (label) => !builtinLabels.includes(label) && !nonTypePrefixes.some((p) => label.startsWith(p)),
    );
  }

  /** Opens the Action Items list and starts a new item of the given type. */
  async openNewForm(type: ActionItemType): Promise<void> {
    await this.page.goto('/stories');
    await this.actions.click(this.el.newItemButton);
    await this.actions.click(this.el.typeMenuItem(type));
    await this.el.titleInput.waitFor({ state: 'visible' });
  }

  /** True only on forms that have an Acceptance Criteria field (Story). */
  async isAcceptanceCriteriaVisible(): Promise<boolean> {
    return this.actions.isVisible(this.el.acceptanceCriteriaHeading, ACCEPTANCE_CHECK_MS);
  }

  /** Read-only check used by tests: opens the form and reports which optional fields exist. */
  async formFields(type: ActionItemType) {
    await this.openNewForm(type);
    return {
      title: await this.el.titleInput.isVisible(),
      status: await this.el.statusCombobox.isVisible(),
      priority: await this.el.priorityCombobox.isVisible(),
      assignee: await this.el.assigneeCombobox.isVisible(),
      points: await this.el.pointsInput.isVisible(),
      tags: await this.el.tagsInput.isVisible(),
      acceptanceCriteria: await this.isAcceptanceCriteriaVisible(),
    };
  }

  /** Creates an item of any type with the given data and returns the saved item's URL. */
  async createActionItem(data: ActionItemData): Promise<string> {
    await this.openNewForm(data.type);
    await this.actions.fill(this.el.titleInput, data.title);

    if (data.status) await this.pick(this.el.statusCombobox, data.status);
    if (data.priority) await this.pick(this.el.priorityCombobox, data.priority);
    if (data.assignee) await this.pick(this.el.assigneeCombobox, data.assignee);
    if (data.points !== undefined) await this.actions.fill(this.el.pointsInput, String(data.points));

    if (data.description) {
      await this.actions.click(this.el.editDescriptionButton);
      await this.actions.fill(this.el.descriptionEditor, data.description);
    }

    // Conditional: enter acceptance criteria only when that field is visible on this form.
    if (await this.isAcceptanceCriteriaVisible()) {
      if (data.acceptanceCriteria) {
        await this.actions.click(this.el.editAcceptanceCriteriaButton);
        await this.actions.fill(this.el.acceptanceCriteriaEditor, data.acceptanceCriteria);
      }
    }

    for (const tag of data.tags ?? []) {
      await this.actions.fill(this.el.tagsInput, tag);
      await this.el.tagsInput.press('Enter');
    }

    await this.actions.click(this.el.saveButton);
    await this.page.waitForURL(/\/action-items\/(?!new)/);
    return this.page.url();
  }

  private async pick(combobox: Locator, value: string): Promise<void> {
    await this.actions.click(combobox);
    await this.actions.click(this.el.option(value));
  }
}
