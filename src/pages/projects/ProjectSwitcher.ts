import type { Page } from '@playwright/test';
import { AssertionActions } from '../../actions/AssertionActions';
import { ElementActions } from '../../actions/ElementActions';
import { projectSwitcherLocators } from '../../locators/project-switcher.locators';

export class ProjectSwitcher {
  private readonly actions: ElementActions;
  private readonly el;

  constructor(private readonly page: Page) {
    this.actions = new ElementActions(page);
    this.el = projectSwitcherLocators(page);
  }

  async open(): Promise<void> {
    await this.actions.click(this.el.trigger);
    await this.el.searchInput.waitFor({ state: 'visible' });
  }

  /**
   * Makes the given project the active one. Does nothing if it is already active, and waits
   * until the header shows the new project before returning.
   */
  async switchTo(projectName: string): Promise<void> {
    if ((await this.currentProjectName()).includes(projectName)) return;
    await this.open();
    await this.actions.fill(this.el.searchInput, projectName);
    await this.actions.click(this.el.option(projectName));
    await new AssertionActions(this.page).expectText(this.el.trigger, projectName, 15_000);
  }

  async currentProjectName(): Promise<string> {
    return this.actions.getText(this.el.trigger);
  }

  get triggerLocator() {
    return this.el.trigger;
  }
}
