import { test } from '../../src/fixtures/base.fixture';
import { AssertionActions } from '../../src/actions/AssertionActions';
import { environment, assertWalnutConfigured } from '../../src/environments/environment.config';
import { TAGS } from '../../src/constants/test-tags';
import { ProjectSwitcher } from '../../src/pages/projects/ProjectSwitcher';
import { stepRecorder } from '../../src/utils/ScreenshotUtils';
import { attachTestData } from '../../src/utils/TestDataUtils';

// Settings come from environment variables, never from this file.
assertWalnutConfigured();

test.describe('WalnutAI switch project', () => {
  test(`${TAGS.smoke} switch to the configured project`, async ({ loginPage, page }, testInfo) => {
    const rec = stepRecorder(page, testInfo);
    const switcher = new ProjectSwitcher(page);
    const target = environment.project;
    await attachTestData(testInfo, 'PROJECT_SWITCH_001', {
      username: environment.username,
      password: environment.password,
      targetProject: target,
      expected: `${target} is the active project`,
    });

    await rec.step('Log in', async () => {
      await loginPage.open();
      await loginPage.loginWithEmail(environment.username, environment.password);
    });

    await rec.step('Open project switcher and select the target project', async () => {
      await switcher.switchTo(target);
      await rec.snap('06 - Target project selected');
    });

    await rec.step('Verify the target project is the active project', async () => {
      await new AssertionActions(page).expectText(switcher.triggerLocator, target);
      await rec.snap('07 - Header shows target project');
    });
  });
});
