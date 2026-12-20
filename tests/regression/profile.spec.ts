import { test } from '../../src/fixtures/base.fixture';
import { TAGS } from '../../src/constants/test-tags';

test.describe('Profile - regression', () => {
  test.fixme(`${TAGS.regression} profile page loads`, async ({ profilePage }) => {
    await profilePage.open();
  });
});
