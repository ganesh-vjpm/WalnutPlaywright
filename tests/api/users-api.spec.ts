import { test } from '@playwright/test';
import { TAGS } from '../../src/constants/test-tags';

test.describe('Users API', () => {
  test.fixme(`${TAGS.api} GET users returns 200`, async () => {
    // TODO: use src/api/UserApi.ts once implemented
  });
});
