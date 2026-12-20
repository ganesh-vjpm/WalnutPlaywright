import { test, expect } from '../../src/fixtures/base.fixture';
import { environment, assertWalnutConfigured } from '../../src/environments/environment.config';
import { TAGS } from '../../src/constants/test-tags';
import { ProjectSwitcher } from '../../src/pages/projects/ProjectSwitcher';
import { ActionItemFormPage, type ActionItemType } from '../../src/pages/action-items/ActionItemFormPage';
import { stepRecorder } from '../../src/utils/ScreenshotUtils';
import { dashboardLocators } from '../../src/locators/dashboard.locators';
import { attachTestData } from '../../src/utils/TestDataUtils';
import { loggedInUserName } from '../../src/utils/SessionUtils';
import { randomActionItem } from '../../src/test-data/action-items/randomActionItem';

// Positive flows only. Creates real items in the configured project on each run.
// Settings and data come from environment variables and the test data files, never from this file.
assertWalnutConfigured();

const types: ActionItemType[] = ['Epic', 'Feature', 'Story', 'Task', 'Defect'];

test.describe('WalnutAI create action items', () => {
  // Serial: all tests use the same account, and parallel logins interfere with each other.
  test.describe.configure({ mode: 'serial' });
  for (const type of types) {
    test(`${TAGS.smoke} create ${type}`, async ({ loginPage, page }, testInfo) => {
      const rec = stepRecorder(page, testInfo);
      let assignee = '';

      await rec.step('Log in and switch to the configured project', async () => {
        await loginPage.open();
        await loginPage.loginWithEmail(environment.username, environment.password);
        await expect(dashboardLocators(page).welcomeBanner).toBeVisible();
        assignee = await loggedInUserName(page);
        await new ProjectSwitcher(page).switchTo(environment.project);
      });

      // Built after login, so the item is assigned to the user who is actually logged in.
      const item = randomActionItem(type, assignee);
      await attachTestData(testInfo, `ACTION_ITEM_${type.toUpperCase()}`, {
        username: environment.username,
        password: environment.password,
        targetProject: environment.project,
        type: item.type,
        title: item.title,
        assignee,
        expected: `${item.type} saved in ${environment.project}`,
      });

      const form = new ActionItemFormPage(page);
      let savedUrl = '';
      await rec.step(`Create ${type}`, async () => {
        savedUrl = await form.createActionItem(item, rec.snap);
      });

      await rec.step('Verify the item was saved', async () => {
        expect(savedUrl).toMatch(/\/action-items\/(?!new)/);
        await rec.snap(`02 - ${type} saved`);
      });
    });
  }
});
