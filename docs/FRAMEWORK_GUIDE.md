# Playwright POM Framework: How It Works

Written for: QA engineers who will run this framework, add tests, or read its reports.

This framework is a Playwright + TypeScript Page Object Model (POM) for the WalnutAI web app. It is set up so that the same tests run against different environments, accounts and projects without editing code.

---

## 1. The big picture

A test is a short story in words. The layers below do the work, from the bottom up:

| Layer | Folder | Job | Example |
|---|---|---|---|
| Locators | `src/locators/` | Every way of finding an element on a page | `login.locators.ts` |
| Actions | `src/actions/` | Reusable browser operations (click, fill, read text) | `ElementActions.ts` |
| Pages | `src/pages/` | Page workflows built from locators and actions | `LoginPage.ts`, `WorkboardPage.ts` |
| Fixtures | `src/fixtures/` | Inject page objects into tests | `base.fixture.ts` |
| Test data | `src/test-data/` | Option lists, ranges and generated values | `action-item.data.json` |
| Environments | `src/environments/` | Settings for qa, staging and prod | `environment.config.ts` |
| Utilities | `src/utils/` | Screenshots, masked test data, random values, session helpers | `ScreenshotUtils.ts` |
| Tests | `tests/` | The test cases themselves | `walnut-login.spec.ts` |
| Reporting | `config/` | Custom reporters that write the reports | `step-report-reporter.ts` |

**Rules the framework follows**
- Locators are never written inside a test. They live in `src/locators/`.
- Tests call page objects, not the browser directly.
- Settings and test data are never hardcoded in tests. They come from environment variables or from the JSON and generator files in `src/test-data/`.
- Tests cover positive flows only, unless a negative check is explicitly added.

---

## 2. Folder layout

```
POM Framework/
├── config/                 Playwright and reporter configuration
│   ├── reporters.config.ts     Which reporters run and where they write
│   ├── step-report-reporter.ts Writes reports/step-report/index.html
│   ├── summary-reporter.ts     Writes reports/execution-summary/ (JSON and CSV)
│   └── projects.config.ts      Browser projects
├── docs/                   This guide
├── scripts/                run-qa.ts, run-staging.ts, run-prod.ts (environment runners)
├── src/
│   ├── actions/            Reusable browser operations
│   ├── api/                API client helpers (for API tests)
│   ├── constants/          Route names, messages, test tags
│   ├── environments/       environment.config.ts and qa.env / staging.env / prod.env
│   ├── fixtures/           base.fixture.ts (page objects), auth and api fixtures
│   ├── locators/           One file per page
│   ├── pages/              Page objects (LoginPage, WorkboardPage, ...)
│   ├── test-data/          JSON data and data generators
│   └── utils/              Screenshots, test data attachments, random values, session helpers
├── tests/
│   ├── smoke/              Quick checks, tagged @smoke
│   ├── regression/         Fuller checks, tagged @regression
│   ├── sanity/ and api/    Placeholder folders
├── TestcaseFiles/          TesrcaseCreated.xlsx: the test case record (not generated)
├── playwright.config.ts
└── package.json
```

**Placeholder tests.** The files `login.spec.ts`, `dashboard.spec.ts`, `users.spec.ts`, `profile.spec.ts`, `login-regression.spec.ts`, `application-sanity.spec.ts` and `users-api.spec.ts` came from the original scaffold. They target example.com and are marked `test.fixme`, so they show as skipped. Run only the WalnutAI specs (listed in section 7).

---

## 3. Configuration and environments

### 3.1 Environment variables

All run-specific values come from environment variables. Nothing about the account or project is written in code.

| Variable | Required | What it is |
|---|---|---|
| `TEST_ENV` | No (default `qa`) | Which environment file to load: `qa`, `staging` or `prod` |
| `BASE_URL` | Yes | The app address, for example `https://app.walnutai.ai` |
| `APP_USERNAME` | Yes | The login email |
| `APP_PASSWORD` | Yes | The login password |
| `APP_PROJECT` | Yes | The project the tests switch to and work in |
| `API_BASE_URL` | Only for API tests | API address |
| `BUILD_BUILDNUMBER` | No | Build number written into the execution summary (Azure sets it) |

Values set in the shell or in the Azure pipeline take precedence over the `.env` files. `qa.env`, `staging.env` and `prod.env` hold only non-secret URLs. The current URLs are placeholders (`example.com`), so set `BASE_URL` on the command line.

`assertWalnutConfigured()` runs at the top of every WalnutAI spec. If a required variable is missing, the run stops at once with a message such as `Set these before running WalnutAI tests: APP_PROJECT`.

### 3.2 Environment files

`src/environments/environment.config.ts` reads `TEST_ENV`, loads the matching `.env` file, and exposes one object:

```ts
environment.name       // 'qa' | 'staging' | 'prod'
environment.baseUrl    // BASE_URL
environment.username   // APP_USERNAME
environment.password   // APP_PASSWORD
environment.project    // APP_PROJECT
environment.isProduction
```

### 3.3 Browser projects

`config/projects.config.ts` defines the browser (Chromium by default). The config file sets `baseURL` from `BASE_URL`, so tests can use relative paths such as `/workboard`.

---

## 4. Running tests

Install once:

```bash
npm install
npx playwright install chromium
```

Set the variables, then run. Example for WalnutAI on a single worker, with a visible browser:

```bash
BASE_URL=https://app.walnutai.ai APP_PROJECT=CHECKWAL APP_USERNAME=<email> APP_PASSWORD=<password> \
npx playwright test tests/smoke/walnut-login.spec.ts tests/smoke/walnut-switch-project.spec.ts \
  tests/smoke/walnut-action-item-forms.spec.ts tests/regression/walnut-create-action-items.spec.ts \
  tests/regression/walnut-status-consistency.spec.ts --headed --workers=1
```

On Windows PowerShell, set the variables with `$env:BASE_URL="..."` on separate lines.

| Command | What it does |
|---|---|
| `npm run test:smoke` | Runs everything tagged `@smoke` |
| `npm run test:regression` | Runs everything tagged `@regression` |
| `npx playwright test <file> --headed` | Shows the browser |
| `npx playwright test <file> --workers=1` | One test at a time (recommended for WalnutAI) |
| `npm run typecheck` | Checks TypeScript without running tests |

**Workers.** All WalnutAI tests use one account. Parallel workers log in at the same time and interfere with each other, so run with `--workers=1`. The WalnutAI specs are also marked serial inside each file.

**Do not pass `--reporter`.** A command-line reporter replaces the configured reporters, so the step report and summary are not written. Leave the flag off.

---

## 5. How a test is written

Here is the login test, trimmed:

```ts
import { test, expect } from '../../src/fixtures/base.fixture';
import { environment, assertWalnutConfigured } from '../../src/environments/environment.config';
import { stepRecorder } from '../../src/utils/ScreenshotUtils';
import { attachTestData } from '../../src/utils/TestDataUtils';

assertWalnutConfigured();

test('valid login opens the dashboard', async ({ loginPage, page }, testInfo) => {
  const rec = stepRecorder(page, testInfo);            // steps and screenshots
  await attachTestData(testInfo, 'LOGIN_WALNUT_001', { // test data shown in the report
    username: environment.username,
    password: environment.password,                     // masked automatically
  });

  await rec.step('Open login page', async () => {
    await loginPage.open();
    await rec.snap('01 - Login page');                  // screenshot under this step
  });

  await rec.step('Enter email and click Continue', async () => {
    await loginPage.loginWithEmail(environment.username, environment.password, rec.snap);
  });
});
```

Four things to notice:
1. **`rec.step(title, body)`** creates a named step. The report lists steps in order, and each step shows its screenshots.
2. **`rec.snap(caption)`** takes a full-page screenshot and attaches it to the current step. Page objects can take `rec.snap` as a callback.
3. **`attachTestData`** attaches the test data. Any key containing `pass`, `pwd`, `secret`, `token` or `key` is replaced with `********` before it is written.
4. **`assertWalnutConfigured()`** stops the run early if settings are missing.

---

## 6. Test data

Test data comes from three places. Pick the one that matches the kind of value.

| Kind of value | Where it lives | Example |
|---|---|---|
| Option lists and ranges | JSON file in `src/test-data/` | `action-item.data.json`: priorities, story statuses, points range |
| Generated values | Generator modules in `src/test-data/` | `randomActionItem(type, assignee)`, `randomWrongPassword(realPassword)` |
| Values read from the app at run time | The test itself | The logged-in user's name (`loggedInUserName`), the item key, the Kanban column names |
| Settings | Environment variables | Project, account, URL |

### 6.1 Random values

`src/utils/RandomUtils.ts` provides `randomInt`, `randomItem`, `randomCode` (for example `QX7R2M`, with no ambiguous characters), `randomTag` and `randomTags`. Titles, descriptions and tags built from these are unique per run.

### 6.2 Values read at run time

Some values are not known in advance, so the test reads them from the app:
- **Logged-in user:** `loggedInUserName(page)` reads the name from the dashboard greeting. Items are assigned to this user.
- **Item key:** the key of an item the test created, read from the open item.
- **Kanban columns:** `WorkboardPage.columnNames()` reads the column headings from the board.

### 6.3 Runtime variables

The status test keeps values in a dictionary as it runs, then attaches them to the report:

```ts
const runtime: Record<string, string> = {};
runtime.itemNumber = await detail.itemKey();   // Runtime 1: item key
runtime.status1 = await detail.status();       // Runtime 1: status before changes
// ... later ...
runtime.status2 = await workboard.columnOf(runtime.itemNumber);  // Runtime 2
```

The dictionary is attached in a `finally` block, so the values appear in the report even when the test fails.

### 6.4 Masking

`attachTestData` masks sensitive keys before they reach the report. Screenshots are not masked, so a screenshot can show the account email or other text on the page.

### 6.5 Changing the data

- To change the priorities or the story points range, edit `src/test-data/action-items/action-item.data.json`.
- To change how a random item is built, edit `src/test-data/action-items/randomActionItem.ts`.
- To change the wrong password rule, edit `src/test-data/login/wrong-password.ts`.

---

## 7. The WalnutAI tests

| File | Tests | What it checks | Changes data? |
|---|---|---|---|
| `tests/smoke/walnut-login.spec.ts` | 2 | Valid login opens the dashboard; a random wrong password keeps the user on the login page | No |
| `tests/smoke/walnut-switch-project.spec.ts` | 1 | The project switcher changes to `APP_PROJECT` | Yes (active project) |
| `tests/smoke/walnut-action-item-forms.spec.ts` | 5 | Epic, Feature, Story, Task and Defect forms show their fields; Acceptance Criteria only on Story | No |
| `tests/regression/walnut-create-action-items.spec.ts` | 5 | One random item of each type is saved, assigned to the logged-in user | Yes (creates items) |
| `tests/regression/walnut-status-consistency.spec.ts` | 1 | A Story is created and moved on the Workboard; Action Items and Workboard agree on its status | Yes (creates and moves an item) |

The status test checks:
- **Status 1 != Status 2:** the Workboard drop moved the item to a different status.
- **Status 2 == Status 3:** the status in the item's detail view matches the column it was dropped into.
- **Same key, same user, same column:** the item key, assignee and column match across both modules.

If the drop does not move the card, the test tries one other column before failing.

---

## 8. Reports and outputs

Every run writes these outputs. The folders are generated, so you can delete them at any time (see section 10).

| Output | Location | Open with | Contents |
|---|---|---|---|
| **Step report** | `reports/step-report/index.html` | Double-click, or `start` on Windows | One page: failure summary, then a section per test. Each step is followed by its screenshots. Nested steps are collapsed. Test data is shown masked. |
| Playwright HTML | `reports/html/` | `npm run report` | Playwright's own report, with traces and screenshots |
| Allure | `reports/allure-results/` then `reports/allure-report/` | `npm run report:allure`, then `npm run report:allure:open` | Allure view of steps and attachments. Needs Java and the Allure CLI |
| JUnit | `reports/junit/results.xml` | Azure DevOps or any CI tool | Machine-readable results |
| Execution summary | `reports/execution-summary/` (`.json` and `.csv`) | Excel (CSV has a byte-order mark) | Totals, pass rate, one row per test |
| Failure artifacts | `test-results/` | `npx playwright show-trace <trace.zip>` | Trace, video and failure screenshot for failed tests |

**The step report is rebuilt on every run**, so it only contains the tests from that run. Run the whole suite if you want every test in the report.

**Password redaction.** The step report replaces the `APP_PASSWORD` value with `********` everywhere, including error messages. Password fields are filled without logging the typed value, so it does not appear in step names. After a run, search `reports/` for the password to confirm it is absent.

**Test case record.** `TestcaseFiles/TesrcaseCreated.xlsx` is maintained by hand. It is not generated. Update it after a run, with the Pass/Fail status and the error for each test.

---

## 9. Adding a new test

1. **Find or add the locators.** Put new selectors in the matching file in `src/locators/`. Use role, label or placeholder where possible.
2. **Add page methods.** Put workflows in the matching page object in `src/pages/`. Accept an optional `onStep` callback so the test can pass `rec.snap` in.
3. **Write the test** in the right folder:
   - `tests/smoke/` for quick checks (tag the title with `${TAGS.smoke}`)
   - `tests/regression/` for fuller checks (`${TAGS.regression}`)
4. **Start with** `assertWalnutConfigured()`.
5. **Name every step** with `rec.step`, and take a screenshot with `rec.snap` at each important point.
6. **Attach the test data** with `attachTestData` before the first step.
7. **Use generated or read values**, not literals. Put option lists in a JSON file.
8. **Keep it positive** unless a negative check is explicitly requested.
9. **Run it** with `--workers=1 --headed`, check the step report, then update the workbook.

Checklist:
- [ ] No locators in the test file
- [ ] No project name, username, password, item name or assignee written in code
- [ ] Every step is named and has a screenshot
- [ ] Test data is attached and masked
- [ ] `npm run typecheck` passes

---

## 10. Cleaning up

These folders are generated and safe to delete. The framework recreates them on the next run.

| Folder | Delete? |
|---|---|
| `reports/` (step report, HTML, Allure, JUnit, summary) | Yes |
| `test-results/` (traces, videos, failure screenshots) | Yes, and clear it regularly. Old traces may contain typed values from earlier runs |
| `test-artifacts/` | Yes |
| `playwright/.auth/` | Yes. You will log in again on the next run |
| `node_modules/` | Only to reinstall packages |

Keep `TestcaseFiles/`, `src/`, `tests/`, `config/` and `docs/`.

---

## 11. Known limits

- **One account, one worker.** Parallel runs on the same account interfere. Use `--workers=1`, or give each worker its own account.
- **Live data changes.** The regression tests create items and move them in the configured project. Each run adds items.
- **Screenshots are not masked.** A screenshot can show the account email or project data.
- **Screen text is fixed in locators.** Labels such as "Welcome back", "Searching..." and "updated successfully", and the Kanban layout selectors, describe the current app. If the app's wording or layout changes, update the locator files.
- **Form rules are fixed.** Only Story forms have Acceptance Criteria, and the form check expects that.
- **Drag and drop depends on the board.** The Workboard uses dnd-kit. A change to the board's markup may need an update to `WorkboardPage.dragTo`.
- **Environment URLs are placeholders** in `qa.env`, `staging.env` and `prod.env`. Set `BASE_URL` for each run until they are filled in.
- **Workbook is manual.** `TesrcaseCreated.xlsx` is not generated from the runs.

---

## 12. Troubleshooting

| Symptom | Likely cause | What to do |
|---|---|---|
| `Set these before running WalnutAI tests: ...` | A required variable is missing | Set the named variables |
| Every test fails at login with a connection error | `BASE_URL` is empty or points at a placeholder | Set `BASE_URL` to the real app |
| Login succeeds, then the next page redirects to login | Two tests logged in at the same time | Use `--workers=1` |
| A test passes alone but fails in the full run | Parallel interference on the shared account | Use `--workers=1` |
| The step report is missing a test | The run used `--reporter` or was partial | Run without `--reporter`, with the whole set |
| `Could not read the logged-in user` | The dashboard greeting text changed | Update `loggedInUserName` in `src/utils/SessionUtils.ts` |
| The status test's card does not move | The board markup or drag behaviour changed | Check `WorkboardPage.dragTo` and the locators in `workboard.locators.ts` |
| Screenshots missing from a step | The step did not call `rec.snap` | Add `rec.snap` inside the step |
