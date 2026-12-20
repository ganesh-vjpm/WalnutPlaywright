import type { Page } from '@playwright/test';

export const loginLocators = (page: Page) => ({
  // Classic single-page login (placeholder app)
  usernameInput: page.getByLabel('Username'),
  passwordInput: page.getByLabel('Password'),
  loginButton: page.getByRole('button', { name: 'Login' }),
  errorMessage: page.getByRole('alert'),

  // WalnutAI two-step login: email -> Continue -> password -> Sign In
  emailInput: page.getByPlaceholder('you@company.com'),
  continueButton: page.getByRole('button', { name: 'Continue' }),
  walnutPasswordInput: page.getByPlaceholder('Enter your password'),
  walnutSignInButton: page.locator('form button[type="submit"]'),
});
