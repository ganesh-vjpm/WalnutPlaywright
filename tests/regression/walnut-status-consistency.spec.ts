import { test, expect } from '../../src/fixtures/base.fixture';
import { environment, assertWalnutConfigured } from '../../src/environments/environment.config';
import { TAGS } from '../../src/constants/test-tags';
import { ProjectSwitcher } from '../../src/pages/projects/ProjectSwitcher';
import { ActionItemDetailPage } from '../../src/pages/action-items/ActionItemDetailPage';
import { ActionItemFormPage } from '../../src/pages/action-items/ActionItemFormPage';
import { WorkboardPage, pickTargetColumn } from '../../src/pages/workboard/WorkboardPage';
import { dashboardLocators } from '../../src/locators/dashboard.locators';
import { stepRecorder } from '../../src/utils/ScreenshotUtils';
import { attachTestData } from '../../src/utils/TestDataUtils';
import { loggedInUserName } from '../../src/utils/SessionUtils';
import { randomActionItem } from '../../src/test-data/action-items/randomActionItem';

// Settings and data come from environment variables and the test data files, never from this file.
// Creates one Story in the configured project and moves it on the Workboard. The item is its own test data.
assertWalnutConfigured();

test.describe('WalnutAI status consistency', () => {
  test(`${TAGS.regression} item status stays consistent between Action Items and Workboard`, async ({ loginPage, page }, testInfo) => {
    const rec = stepRecorder(page, testInfo);

    // Runtime variables, filled in as the steps run.
    const runtime: Record<string, string> = {};

    try {
      await rec.step('Log in and switch to the configured project', async () => {
        await loginPage.open();
        await loginPage.loginWithEmail(environment.username, environment.password);
        await expect(dashboardLocators(page).welcomeBanner).toBeVisible();
        await new ProjectSwitcher(page).switchTo(environment.project);
        runtime.loggedInUser = await loggedInUserName(page);
      });

      const detail = new ActionItemDetailPage(page);

      await rec.step('Create a Story assigned to the logged-in user', async () => {
        const item = randomActionItem('Story', runtime.loggedInUser);
        await new ActionItemFormPage(page).createActionItem(item, rec.snap);
        await rec.snap('01 - Story saved');
      });

      await rec.step('Store the item key and current status (Runtime 1)', async () => {
        runtime.itemNumber = await detail.itemKey();
        runtime.status1 = await detail.status();
        await rec.snap(`02 - ${runtime.itemNumber} before changes`);
      });

      await rec.step('Assign the item to the logged-in user and save', async () => {
        await detail.assignTo(runtime.loggedInUser);
        await rec.snap(`03 - ${runtime.itemNumber} assigned and saved`);
      });

      const workboard = new WorkboardPage(page);

      await rec.step('Find the item on the Workboard and check its column', async () => {
        await workboard.open();
        await workboard.search(runtime.itemNumber);
        const column = await workboard.columnOf(runtime.itemNumber);
        expect(column, 'Kanban column shows the item status before the drag').toBe(runtime.status1);
        await rec.snap(`04 - ${runtime.itemNumber} on Workboard`);
      });

      await rec.step('Drag the item into a different status column (Runtime 2 and 3)', async () => {
        const columns = await workboard.columnNames();
        // Target must differ from the current status. If the card does not move, try one other column.
        const first = pickTargetColumn(columns, runtime.status1);
        if (await workboard.moveCardTo(runtime.itemNumber, first)) {
          runtime.column3 = first;
        } else {
          await rec.snap(`05a - ${runtime.itemNumber} did not move to ${first}`);
          const alternate = pickTargetColumn(columns, runtime.status1, [first]);
          runtime.column3 = alternate;
          if (!(await workboard.moveCardTo(runtime.itemNumber, alternate))) {
            throw new Error(`Card ${runtime.itemNumber} did not move to ${first} or ${alternate}`);
          }
        }
        runtime.status2 = (await workboard.columnOf(runtime.itemNumber)) ?? '';
        await rec.snap(`05 - ${runtime.itemNumber} dragged to ${runtime.column3}`);
      });

      await rec.step('Open the item from its key and store the detail status (Runtime 4)', async () => {
        await workboard.openItem(runtime.itemNumber);
        runtime.status4 = await detail.status();
        await rec.snap(`06 - ${runtime.itemNumber} detail view`);
      });

      await rec.step('Verify status consistency', async () => {
        expect(runtime.status1, 'Status 1 must differ from Status 2').not.toBe(runtime.status2);
        expect(runtime.status2, 'Status 2 must equal Status 3 (detail view)').toBe(runtime.status4);
        expect(await detail.itemKey(), 'Detail view shows the same item key').toBe(runtime.itemNumber);
        expect(await detail.assignee(), 'Assigned user is the logged-in user').toContain(runtime.loggedInUser);
        expect(runtime.status2, 'Kanban column reflects the selected status').toBe(runtime.column3);
      });
    } finally {
      await attachTestData(testInfo, 'STATUS_SYNC_001', {
        ...runtime,
        expected: 'Status 1 != Status 2 and Status 2 == Status 3',
      });
    }
  });
});
