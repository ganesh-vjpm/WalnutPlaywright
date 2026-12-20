import type { PlaywrightTestConfig } from '@playwright/test';

export const reporters: PlaywrightTestConfig['reporter'] = [
  ['list'],
  ['html', { outputFolder: 'reports/html', open: 'never' }],
  ['junit', { outputFile: 'reports/junit/results.xml' }],
  ['allure-playwright', { resultsDir: 'reports/allure-results', detail: false, suiteTitle: true }],
  ['./config/summary-reporter.ts'],
  ['./config/step-report-reporter.ts'],
];
