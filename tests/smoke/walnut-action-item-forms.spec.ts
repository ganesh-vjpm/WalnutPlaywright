import { test, expect } from '../../src/fixtures/base.fixture';
import { ProjectSwitcher } from '../../src/pages/projects/ProjectSwitcher';
import { waitForDashboard } from '../../src/utils/SessionUtils';
import { environment, assertWalnutConfigured } from '../../src/environments/environment.config';
import { TAGS } from '../../src/constants/test-tags';
import { ActionItemFormPage, type ActionItemType } from '../../src/pages/action-items/ActionItemFormPage';
import { stepRecorder } from '../../src/utils/ScreenshotUtils';
import { dashboardLocators } from '../../src/locators/dashboard.locators';

// Settings come from environment variables, never from this file.
assertWalnutConfigured();

// Read-only: opens each new-item form and checks its fields. Nothing is saved.
test.describe('WalnutAI action item forms', () => {
  // Serial: all tests use the same account, and parallel logins interfere with each other.
  test.describe.configure({ mode: 'serial' });
  const types: ActionItemType[] = ['Epic', 'Feature', 'Story', 'Task', 'Defect'];

  for (const type of types) {
    test(`${TAGS.smoke} ${type} form shows its fields`, async ({ loginPage, page }, testInfo) => {
      const rec = stepRecorder(page, testInfo);
      await rec.step('Log in and open dashboard', async () => {
        await loginPage.open();
        await loginPage.loginWithEmail(environment.username, environment.password);
        await waitForDashboard(page);
        await new ProjectSwitcher(page).switchTo(environment.project);
      });

      const form = new ActionItemFormPage(page);
      const fields = await rec.step(`Open ${type} form`, async () => {
        const result = await form.formFields(type);
        await rec.snap(`01 - ${type} form`);
        return result;
      });

      await rec.step(`Verify ${type} form fields`, async () => {
        expect(fields.title).toBe(true);
        expect(fields.priority).toBe(true);
        expect(fields.tags).toBe(true);
        // Acceptance Criteria exists only on Story forms.
        expect(fields.acceptanceCriteria).toBe(type === 'Story');
      });
    });
  }
});
