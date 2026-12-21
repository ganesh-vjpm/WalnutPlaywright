import { test, expect } from '../../src/fixtures/base.fixture';
import { environment, assertWalnutConfigured } from '../../src/environments/environment.config';
import { TAGS } from '../../src/constants/test-tags';
import { ProjectSwitcher } from '../../src/pages/projects/ProjectSwitcher';
import { ActionItemFormPage } from '../../src/pages/action-items/ActionItemFormPage';
import { ActionItemDetailPage } from '../../src/pages/action-items/ActionItemDetailPage';
import { stepRecorder } from '../../src/utils/ScreenshotUtils';
import { attachTestData } from '../../src/utils/TestDataUtils';
import { loggedInUserName, waitForDashboard } from '../../src/utils/SessionUtils';
import {
  menuDiscoveryRules,
  randomActionItem,
  randomActionItemEdit,
} from '../../src/test-data/action-items/randomActionItem';

// Settings come from environment variables. Custom types are read from the Action Item menu at run time,
// because each project defines its own. For every custom type found: create an item, edit it, reload and check.
assertWalnutConfigured();

test.describe('WalnutAI custom action items', () => {
  test.describe.configure({ mode: 'serial' });

  test(`${TAGS.regression} create and edit every custom type in the project`, async ({ loginPage, page }, testInfo) => {
    // Several types run in one test, so allow more time than the default.
    test.setTimeout(20 * 60_000);
    const rec = stepRecorder(page, testInfo);
    const form = new ActionItemFormPage(page);
    const detail = new ActionItemDetailPage(page);
    let assignee = '';
    let customTypes: string[] = [];

    await rec.step('Log in and switch to the configured project', async () => {
      await loginPage.open();
      await loginPage.loginWithEmail(environment.username, environment.password);
      await waitForDashboard(page);
      assignee = await loggedInUserName(page);
      await new ProjectSwitcher(page).switchTo(environment.project);
    });

    await rec.step('Read the custom types from the Action Item menu', async () => {
      customTypes = await form.customTypesInMenu(menuDiscoveryRules.builtinLabels, menuDiscoveryRules.nonTypePrefixes);
      expect(customTypes.length, 'The project should offer at least one custom type').toBeGreaterThan(0);
      await attachTestData(testInfo, 'CUSTOM_TYPES', {
        targetProject: environment.project,
        customTypes: customTypes.join(', '),
        expected: 'Each custom type is created, then edited and saved',
      });
    });

    for (const type of customTypes) {
      const item = randomActionItem(type, assignee);
      const edit = randomActionItemEdit(type);

      await rec.step(`Create ${type}`, async () => {
        await form.createActionItem(item);
      });

      await rec.step(`Verify the ${type} was saved with its title`, async () => {
        await expect.poll(() => detail.title()).toBe(item.title);
        await rec.snap(`${type} - saved`);
      });

      await rec.step(`Edit the ${type}: title, priority, description and tag`, async () => {
        await detail.editTitle(edit.title);
        await detail.setPriority(edit.priority);
        await detail.editDescription(edit.description);
        await detail.addTag(edit.tag);
        await rec.snap(`${type} - edited before save`);
        await detail.save();
      });

      await rec.step(`Reload and verify the ${type} edits were saved`, async () => {
        await page.reload();
        await expect.poll(() => detail.title()).toBe(edit.title);
        await expect.poll(() => detail.priority()).toBe(edit.priority);
        await rec.snap(`${type} - after reload`);
      });
    }
  });
});
