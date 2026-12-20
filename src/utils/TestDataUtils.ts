import type { TestInfo } from '@playwright/test';

const SENSITIVE_KEY = /pass|pwd|secret|token|key/i;

/** Replaces values of sensitive-looking keys (password, token, ...) with a mask. */
export function maskSensitive(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, SENSITIVE_KEY.test(k) ? '********' : v]),
  );
}

/** Attaches the test data used by a test (masked) so it appears in the report. */
export async function attachTestData(
  testInfo: TestInfo,
  testDataId: string,
  data: Record<string, unknown>,
): Promise<void> {
  await testInfo.attach('test-data', {
    body: JSON.stringify({ testDataId, ...maskSensitive(data) }, null, 2),
    contentType: 'application/json',
  });
}
