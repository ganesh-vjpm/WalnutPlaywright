import type { Page } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { ElementActions } from '../../actions/ElementActions';
import { loginLocators } from '../../locators/login.locators';
import { routes } from '../../constants/routes';

export class LoginPage extends BasePage {
  private readonly actions: ElementActions;
  private readonly el = loginLocators(this.page);

  constructor(page: Page) {
    super(page);
    this.actions = new ElementActions(page);
  }

  async open(): Promise<void> {
    await this.navigate(routes.login);
  }

  async login(username: string, password: string): Promise<void> {
    await this.actions.fill(this.el.usernameInput, username);
    await this.actions.fill(this.el.passwordInput, password);
    await this.actions.click(this.el.loginButton);
  }

  /** WalnutAI step 1: enter the email and click Continue. */
  async enterEmail(email: string): Promise<void> {
    await this.actions.fill(this.el.emailInput, email);
    await this.actions.click(this.el.continueButton);
  }

  /** WalnutAI step 2: enter the password (masked in the report). */
  async enterPassword(password: string): Promise<void> {
    await this.actions.fillSecret(this.el.walnutPasswordInput, password);
  }

  /** WalnutAI step 3: click Sign In. */
  async clickSignIn(): Promise<void> {
    await this.actions.click(this.el.walnutSignInButton);
  }

  /** Whole WalnutAI flow in one call: email, Continue, password, Sign In. */
  async loginWithEmail(email: string, password: string): Promise<void> {
    await this.enterEmail(email);
    await this.enterPassword(password);
    await this.clickSignIn();
  }

  async getErrorMessage(): Promise<string> {
    return this.actions.getText(this.el.errorMessage);
  }
}
