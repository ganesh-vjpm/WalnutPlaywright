import type { Page } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { profileLocators } from '../../locators/profile.locators';
import { routes } from '../../constants/routes';

export class ProfilePage extends BasePage {
  private readonly el = profileLocators(this.page);

  constructor(page: Page) {
    super(page);
  }

  async open(): Promise<void> {
    await this.navigate(routes.profile);
  }

  get heading() {
    return this.el.heading;
  }
}
