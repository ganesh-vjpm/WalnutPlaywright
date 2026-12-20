import { test, expect } from '../../src/fixtures/base.fixture';
import { messages } from '../../src/constants/messages';
import { TAGS } from '../../src/constants/test-tags';
import loginData from '../../src/test-data/login/login.data.json';

test.describe('Login - regression', () => {
  test(`${TAGS.regression} invalid credentials show an error`, async ({ loginPage }) => {
    await loginPage.open();
    await loginPage.login(loginData.invalidUser.username, loginData.invalidUser.password);
    await expect(await loginPage.getErrorMessage()).toContain(messages.invalidLoginError);
  });
});
