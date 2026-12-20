import type { Page } from '@playwright/test';
import { ElementActions } from '../../actions/ElementActions';
import { projectSwitcherLocators } from '../../locators/project-switcher.locators';

export class ProjectSwitcher {
  private readonly actions = new ElementActions();
  private readonly el;

  constructor(page: Page) {
    this.el = projectSwitcherLocators(page);
  }

  async open(): Promise<void> {
    await this.actions.click(this.el.trigger);
    await this.el.searchInput.waitFor({ state: 'visible' });
  }

  /** Opens the header project switcher and selects the given project. */
  async switchTo(projectName: string, onStep?: (stepName: string) => Promise<void>): Promise<void> {
    await this.open();
    await this.actions.fill(this.el.searchInput, projectName);
    await onStep?.('05 - Project list filtered');
    await this.actions.click(this.el.option(projectName));
  }

  async currentProjectName(): Promise<string> {
    return this.actions.getText(this.el.trigger);
  }

  get triggerLocator() {
    return this.el.trigger;
  }
}
