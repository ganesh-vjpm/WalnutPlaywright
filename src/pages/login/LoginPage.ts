import type { Page } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { ElementActions } from '../../actions/ElementActions';
import { loginLocators } from '../../locators/login.locators';
import { routes } from '../../constants/routes';

export class LoginPage extends BasePage {
  private readonly actions = new ElementActions();
  private readonly el = loginLocators(this.page);

  constructor(page: Page) {
    super(page);
  }

  async open(): Promise<void> {
    await this.navigate(routes.login);
  }

  async login(username: string, password: string): Promise<void> {
    await this.actions.fill(this.el.usernameInput, username);
    await this.actions.fill(this.el.passwordInput, password);
    await this.actions.click(this.el.loginButton);
  }

  /** WalnutAI flow: enter email, click Continue, then enter password and sign in. */
  async loginWithEmail(
    email: string,
    password: string,
    onStep?: (stepName: string) => Promise<void>,
  ): Promise<void> {
    await this.actions.fill(this.el.emailInput, email);
    await onStep?.('02 - Email entered');
    await this.actions.click(this.el.continueButton);
    await this.actions.fillSecret(this.el.walnutPasswordInput, password);
    await onStep?.('03 - Password entered');
    await this.actions.click(this.el.walnutSignInButton);
  }

  async getErrorMessage(): Promise<string> {
    return this.actions.getText(this.el.errorMessage);
  }
}
