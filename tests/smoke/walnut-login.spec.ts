import { test } from '../../src/fixtures/base.fixture';
import { environment, assertWalnutConfigured } from '../../src/environments/environment.config';
import { TAGS } from '../../src/constants/test-tags';
import { dashboardLocators } from '../../src/locators/dashboard.locators';
import { loginLocators } from '../../src/locators/login.locators';
import { AssertionActions } from '../../src/actions/AssertionActions';
import { stepRecorder } from '../../src/utils/ScreenshotUtils';
import { attachTestData } from '../../src/utils/TestDataUtils';
import { randomWrongPassword } from '../../src/test-data/login/wrong-password';

// Settings come from environment variables (BASE_URL, APP_USERNAME, APP_PASSWORD, APP_PROJECT), never from this file.
assertWalnutConfigured();

test.describe('WalnutAI login', () => {
  test(`${TAGS.smoke} valid email and password open the dashboard`, async ({ loginPage, page }, testInfo) => {
    const rec = stepRecorder(page, testInfo);
    const assert = new AssertionActions(page);
    const el = loginLocators(page);
    await attachTestData(testInfo, 'LOGIN_WALNUT_001', {
      username: environment.username,
      password: environment.password,
      expected: 'Dashboard displayed',
    });

    await rec.step('Open login page', async () => {
      await loginPage.open();
      await assert.expectUrl(/\/login/);
      await assert.expectVisible(el.emailInput);
    });

    await rec.step('Enter email and click Continue', async () => {
      await loginPage.enterEmail(environment.username);
      await assert.expectVisible(el.walnutPasswordInput);
    });

    await rec.step('Enter password and click Sign In', async () => {
      await loginPage.enterPassword(environment.password);
      await loginPage.clickSignIn();
    });

    await rec.step('Verify dashboard is shown', async () => {
      await assert.expectNotUrl(/\/login/);
      await assert.expectVisible(dashboardLocators(page).welcomeBanner);
    });
  });

  test(`${TAGS.regression} wrong password stays on the login page`, async ({ loginPage, page }, testInfo) => {
    const rec = stepRecorder(page, testInfo);
    const assert = new AssertionActions(page);
    const el = loginLocators(page);
    const wrongPassword = randomWrongPassword(environment.password);
    await attachTestData(testInfo, 'LOGIN_WALNUT_002', {
      username: environment.username,
      password: wrongPassword,
      expected: 'User stays on login page',
    });

    await rec.step('Open login page', async () => {
      await loginPage.open();
      await assert.expectUrl(/\/login/);
      await assert.expectVisible(el.emailInput);
    });

    await rec.step('Enter email and click Continue', async () => {
      await loginPage.enterEmail(environment.username);
      await assert.expectVisible(el.walnutPasswordInput);
    });

    await rec.step('Enter a wrong password and click Sign In', async () => {
      await loginPage.enterPassword(wrongPassword);
      await loginPage.clickSignIn();
    });

    await rec.step('Verify user is still on the login page', async () => {
      await assert.expectUrl(/\/login/);
      await assert.expectVisible(el.walnutPasswordInput);
    });
  });
});
