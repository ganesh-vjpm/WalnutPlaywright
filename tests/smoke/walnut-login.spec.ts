import { test, expect } from '../../src/fixtures/base.fixture';
import { environment, assertWalnutConfigured } from '../../src/environments/environment.config';
import { TAGS } from '../../src/constants/test-tags';
import { dashboardLocators } from '../../src/locators/dashboard.locators';
import { stepRecorder } from '../../src/utils/ScreenshotUtils';
import { attachTestData } from '../../src/utils/TestDataUtils';
import { randomWrongPassword } from '../../src/test-data/login/wrong-password';

// Settings come from environment variables (BASE_URL, APP_USERNAME, APP_PASSWORD, APP_PROJECT), never from this file.
assertWalnutConfigured();

test.describe('WalnutAI login', () => {
  test(`${TAGS.smoke} valid email and password open the dashboard`, async ({ loginPage, page }, testInfo) => {
    const rec = stepRecorder(page, testInfo);
    await attachTestData(testInfo, 'LOGIN_WALNUT_001', {
      username: environment.username,
      password: environment.password,
      expected: 'Dashboard displayed',
    });

    await rec.step('Open login page', async () => {
      await loginPage.open();
      await rec.snap('01 - Login page');
    });

    await rec.step('Enter email and click Continue', async () => {
      await loginPage.loginWithEmail(environment.username, environment.password, rec.snap);
    });

    await rec.step('Verify dashboard is shown', async () => {
      await expect(page).not.toHaveURL(/\/login/);
      await expect(dashboardLocators(page).welcomeBanner).toBeVisible();
      await rec.snap('04 - Dashboard after login');
    });
  });

  test(`${TAGS.regression} wrong password stays on the login page`, async ({ loginPage, page }, testInfo) => {
    const rec = stepRecorder(page, testInfo);
    const wrongPassword = randomWrongPassword(environment.password);
    await attachTestData(testInfo, 'LOGIN_WALNUT_002', {
      username: environment.username,
      password: wrongPassword,
      expected: 'User stays on login page',
    });

    await rec.step('Open login page', async () => {
      await loginPage.open();
      await rec.snap('01 - Login page');
    });

    await rec.step('Enter email and a wrong password', async () => {
      await loginPage.loginWithEmail(environment.username, wrongPassword, rec.snap);
    });

    await rec.step('Verify user is still on the login page', async () => {
      await expect(page).toHaveURL(/\/login/);
      await expect(page.getByPlaceholder('Enter your password')).toBeVisible();
      await rec.snap('05 - Still on login page');
    });
  });
});
