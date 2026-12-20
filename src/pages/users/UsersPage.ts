import type { Page } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { usersLocators } from '../../locators/users.locators';
import { routes } from '../../constants/routes';

export class UsersPage extends BasePage {
  private readonly el = usersLocators(this.page);

  constructor(page: Page) {
    super(page);
  }

  async open(): Promise<void> {
    await this.navigate(routes.users);
  }

  get heading() {
    return this.el.heading;
  }
}
