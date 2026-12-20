import { test } from '../../src/fixtures/base.fixture';
import { TAGS } from '../../src/constants/test-tags';

test.describe('Users - regression', () => {
  test.fixme(`${TAGS.regression} users page lists users`, async ({ usersPage }) => {
    await usersPage.open();
  });
});
