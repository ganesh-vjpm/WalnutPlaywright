import { test, expect } from '../../src/fixtures/base.fixture';
import { environment } from '../../src/environments/environment.config';
import { TAGS } from '../../src/constants/test-tags';

test.describe('Login - smoke', () => {
  test(`${TAGS.smoke} valid user can log in`, async ({ loginPage, dashboardPage }) => {
    await loginPage.open();
    await loginPage.login(environment.username, environment.password);
    await expect(dashboardPage.heading).toBeVisible();
  });
});
