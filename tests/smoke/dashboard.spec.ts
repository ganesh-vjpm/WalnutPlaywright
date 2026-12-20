import { test } from '../../src/fixtures/base.fixture';
import { TAGS } from '../../src/constants/test-tags';

test.describe('Dashboard - smoke', () => {
  test.fixme(`${TAGS.smoke} dashboard loads after login`, async ({ dashboardPage }) => {
    // TODO: add login via fixture once auth.fixture.ts is implemented
    await dashboardPage.open();
  });
});
