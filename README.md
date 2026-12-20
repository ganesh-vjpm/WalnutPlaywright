# Playwright Automation Framework

TypeScript + Playwright, Page Object Model. Environments: QA, Staging, Production.

## Setup
```bash
npm ci
npx playwright install chromium
cp .env.example .env        # local only; never commit .env
```

## Run
```bash
npm test                    # all tests against TEST_ENV (default qa)
npm run test:smoke
npm run test:qa
npm run test:staging
npm run test:prod           # runs only @prodsafe tests
npm run report              # open the HTML report
```

## Rules
1. Locators live in `src/locators/` only, never in test files.
2. Reusable Playwright operations live in `src/actions/`.
3. URLs and credentials stay out of tests; secrets come from Azure secure variables.
4. Tests get page objects through fixtures in `src/fixtures/`.
5. Production tests must be non-destructive and tagged `@prodsafe`.
6. Reports, auth state and artifacts are never committed.
# WalnutPlaywright
