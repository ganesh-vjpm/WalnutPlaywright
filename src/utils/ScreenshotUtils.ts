import { test, type Page, type TestInfo } from '@playwright/test';

/** Separator between the step title and the screenshot caption in an attachment name. Read by config/step-report-reporter.ts. */
export const STEP_SEPARATOR = '::';

export interface StepRecorder {
  /** Runs a named test step. Screenshots taken inside it are filed under this step in the step report. */
  step<T>(title: string, body: () => Promise<T>): Promise<T>;
  /** Captures the full page and attaches it under the current step. */
  snap(caption: string): Promise<void>;
}

/**
 * Pairs each screenshot with the step it was taken in. Use `step` instead of
 * `test.step`, and `snap` for screenshots, so the step report can place every
 * image under its step.
 */
export function stepRecorder(page: Page, testInfo: TestInfo): StepRecorder {
  let currentStep = 'Setup';
  return {
    step: (title, body) =>
      test.step(title, async () => {
        currentStep = title;
        return body();
      }),
    snap: async (caption) => {
      const body = await page.screenshot({ fullPage: true });
      await testInfo.attach(`${currentStep}${STEP_SEPARATOR}${caption}`, { body, contentType: 'image/png' });
    },
  };
}
