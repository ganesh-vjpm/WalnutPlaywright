import type { Page } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { dashboardLocators } from '../../locators/dashboard.locators';
import { routes } from '../../constants/routes';

export class DashboardPage extends BasePage {
  private readonly el = dashboardLocators(this.page);

  constructor(page: Page) {
    super(page);
  }

  async open(): Promise<void> {
    await this.navigate(routes.dashboard);
  }

  get heading() {
    return this.el.heading;
  }
}
