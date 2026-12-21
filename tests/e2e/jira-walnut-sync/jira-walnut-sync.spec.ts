import { randomUUID } from 'crypto';
import { test, expect } from '../../../src/fixtures/base.fixture';
import { environment, assertWalnutConfigured } from '../../../src/environments/environment.config';
import { TAGS } from '../../../src/constants/test-tags';
import { ProjectSwitcher } from '../../../src/pages/projects/ProjectSwitcher';
import { ActionItemFormPage, type ActionItemData, type ActionItemType } from '../../../src/pages/action-items/ActionItemFormPage';
import { ActionItemDetailPage } from '../../../src/pages/action-items/ActionItemDetailPage';
import { AdminJiraSettingsPage, JIRA_TO_WALNUT, SYNC_TOGGLES, type JiraConnection } from '../../../src/pages/admin/AdminJiraSettingsPage';
import { JiraRestClient, adfText } from '../../../src/api/JiraRestClient';
import { randomActionItem } from '../../../src/test-data/action-items/randomActionItem';
import { loggedInUserName, waitForDashboard } from '../../../src/utils/SessionUtils';

/*
 * Walnut ↔ Jira sync, end to end. Run in order (serial):
 *   1. Configure Jira in Walnut Admin Settings
 *   2. Enable the four sync toggles and check they persist
 *   3. Create Epic, Feature, Story, Task, Defect in Walnut → check each in Jira (fields and hierarchy)
 *   4. Create Epic, Feature, Story, Task, Bug in Jira → check each in Walnut (fields and hierarchy)
 *
 * Jira hierarchy in JW1: Feature, Story, Task and Bug can only sit under an Epic. So every child here
 * goes under an Epic. Creates real items in Walnut and Jira, and deletes the Jira issues at the end.
 *
 * Needs: JIRA_ALLOW_WRITE=1, JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT_KEY (set in the shell),
 * and the Walnut settings (BASE_URL, APP_USERNAME, APP_PASSWORD, APP_PROJECT).
 *
 * UNVERIFIED: the Walnut Admin Settings, parent and search locators were written without the live screens.
 * See src/locators/admin-jira.locators.ts and the marked helpers below.
 */
assertWalnutConfigured();

// Alphanumeric so Jira's text search can match it. Every title in this run contains it.
const RUN = randomUUID().replace(/-/g, '').slice(0, 10);

// Walnut → Jira, inverted from the Jira → Walnut mappings. Values with no mapping pass through unchanged.
const invert = (pairs: Record<string, string>) => Object.fromEntries(Object.entries(pairs).map(([j, w]) => [w, j]));
const jiraTypeFor = (walnutType: string) => invert(JIRA_TO_WALNUT['Issue Type'])[walnutType] ?? walnutType;
const jiraPriorityFor = (walnutPriority: string) => invert(JIRA_TO_WALNUT.Priority)[walnutPriority] ?? walnutPriority;
// Jira → Walnut, for items created in Jira.
const walnutTypeFor = (jiraType: string) => (JIRA_TO_WALNUT['Issue Type'] as Record<string, string>)[jiraType] ?? jiraType;
const walnutPriorityFor = (jiraPriority: string) => (JIRA_TO_WALNUT.Priority as Record<string, string>)[jiraPriority] ?? jiraPriority;

const WALNUT_PLAN: { type: ActionItemType; parent?: ActionItemType }[] = [
  { type: 'Epic' },
  { type: 'Feature', parent: 'Epic' },
  { type: 'User Story', parent: 'Epic' },
  { type: 'Task', parent: 'Epic' },
  { type: 'Defect', parent: 'Epic' },
];

const JIRA_PLAN: { jiraType: string; parent?: string }[] = [
  { jiraType: 'Epic' },
  { jiraType: 'Feature', parent: 'Epic' },
  { jiraType: 'Story', parent: 'Epic' },
  { jiraType: 'Task', parent: 'Epic' },
  { jiraType: 'Bug', parent: 'Epic' },
];

const connectionFromEnv = (): JiraConnection => ({
  url: process.env.JIRA_BASE_URL ?? '',
  email: process.env.JIRA_EMAIL ?? '',
  token: process.env.JIRA_API_TOKEN ?? '',
  projectKey: process.env.JIRA_PROJECT_KEY ?? 'JW1',
});

const state = {
  assignee: '',
  walnutTitles: {} as Record<string, string>,
  walnutItems: {} as Record<string, ActionItemData>,
  jiraKeys: {} as Record<string, string>,      // Jira key per type, from the Walnut → Jira pass
  jiraCreated: [] as string[],                 // every Jira key this run created, for cleanup
};

let jira: JiraRestClient;

async function login(loginPage: { open(): Promise<void>; loginWithEmail(u: string, p: string): Promise<void> }, page: import('@playwright/test').Page) {
  await loginPage.open();
  await loginPage.loginWithEmail(environment.username, environment.password);
  await waitForDashboard(page);
}

/** Finds the Jira issue whose summary is exactly the title. Waits while Jira catches up. */
async function waitForJiraIssue(title: string): Promise<string> {
  let key = '';
  await expect
    .poll(
      async () => {
        const keys = await jira.search(`project = ${jira.projectKey} AND summary ~ "\\"${title}\\""`);
        key = keys[0] ?? '';
        return key;
      },
      { timeout: 180_000, intervals: [5_000] },
    )
    .not.toBe('');
  return key;
}

/** UNVERIFIED: sets the Parent on the open Walnut item and saves. Check the Parent field locator on the live app. */
async function setWalnutParent(page: import('@playwright/test').Page, parentTitle: string) {
  await page.getByLabel(/parent/i).click();
  await page.getByPlaceholder(/search/i).fill(parentTitle);
  await page.getByRole('option', { name: parentTitle }).click();
  await page.getByRole('button', { name: /^save$/i }).click();
}

/** UNVERIFIED: finds a Walnut item by title in the list and opens it. Check the search and list locators on the live app. */
async function openWalnutItem(page: import('@playwright/test').Page, title: string) {
  await page.goto('/stories');
  await page.getByPlaceholder(/search/i).fill(title);
  await page.getByText(title, { exact: true }).first().click();
}

test.describe.serial('Walnut ↔ Jira sync', () => {
  test.skip(process.env.JIRA_ALLOW_WRITE !== '1', 'Set JIRA_ALLOW_WRITE=1: these tests create issues in Jira and Walnut');

  test.beforeAll(async () => {
    // Only the steps that check Jira need the client, so the Walnut-only steps can run without Jira settings.
    if (process.env.JIRA_EMAIL) jira = await JiraRestClient.create();
  });

  test.afterAll(async () => {
    for (const key of [...state.jiraCreated].reverse()) {
      const status = await jira.deleteIssue(key);
      if (status !== 204 && status !== 404) console.log(`Cleanup: ${key} returned ${status}; delete it by hand`);
    }
    await jira?.dispose();
  });

  test(`${TAGS.regression} configure Jira in Walnut Admin Settings`, async ({ loginPage, page }) => {
    await login(loginPage, page);

    const admin = new AdminJiraSettingsPage(page);
    await admin.open();
    await admin.configure(connectionFromEnv());
    await admin.verifyConnection();
    await admin.save();

    await page.reload();
    await admin.expectConnection(connectionFromEnv());
  });

  test(`${TAGS.regression} map Jira issue types, priorities and statuses to Walnut`, async ({ loginPage, page }) => {
    await login(loginPage, page);

    const admin = new AdminJiraSettingsPage(page);
    await admin.open();
    await admin.openMappings();
    await admin.applyMappings(JIRA_TO_WALNUT);
  });

  test(`${TAGS.regression} enable the four sync toggles and confirm they persist`, async ({ loginPage, page }) => {
    await login(loginPage, page);

    const admin = new AdminJiraSettingsPage(page);
    await admin.open();
    for (const label of Object.values(SYNC_TOGGLES)) await admin.setToggle(label, true);
    await admin.save();

    await page.reload();
    for (const label of Object.values(SYNC_TOGGLES)) {
      expect(await admin.isToggleOn(label), label).toBe(true);
    }
  });

  test(`${TAGS.smoke} items created in Walnut appear in Jira with matching fields and hierarchy`, async ({ loginPage, page }) => {
    test.setTimeout(20 * 60_000);
    await login(loginPage, page);
    await new ProjectSwitcher(page).switchTo(environment.project);
    state.assignee = await loggedInUserName(page);

    const form = new ActionItemFormPage(page);
    for (const { type, parent } of WALNUT_PLAN) {
      const title = `Sync${RUN} walnut ${type}`;
      const item: ActionItemData = { ...randomActionItem(type, state.assignee), title };
      state.walnutTitles[type] = title;
      state.walnutItems[type] = item;

      await form.createActionItem(item);
      if (parent) await setWalnutParent(page, state.walnutTitles[parent]);
    }

    for (const { type, parent } of WALNUT_PLAN) {
      const title = state.walnutTitles[type];
      const item = state.walnutItems[type];
      const key = await waitForJiraIssue(title);
      state.jiraKeys[type] = key;
      state.jiraCreated.push(key);

      const f = (await jira.getIssue(key)) ?? {};
      expect(f.summary, `${type} summary`).toBe(title);
      expect(f.issuetype?.name, `${type} issue type`).toBe(jiraTypeFor(type));
      expect(f.priority?.name, `${type} priority`).toBe(jiraPriorityFor(item.priority ?? ''));
      expect(adfText(f.description), `${type} description`).toContain(item.description ?? '');
      if (parent) {
        expect(f.parent?.key, `${type} parent`).toBe(state.jiraKeys[parent]);
      } else {
        expect(f.parent, `${type} has no parent`).toBeUndefined();
      }
    }
  });

  test(`${TAGS.smoke} items created in Jira appear in Walnut with matching fields and hierarchy`, async ({ loginPage, page }) => {
    test.setTimeout(20 * 60_000);
    const created: Record<string, { key: string; title: string; description: string; priority: string; parentTitle?: string }> = {};

    for (const { jiraType, parent } of JIRA_PLAN) {
      const title = `Sync${RUN} jira ${jiraType}`;
      const description = `Created in Jira for run ${RUN} as ${jiraType}`;
      const key = await jira.createIssue({
        project: { key: jira.projectKey },
        issuetype: { name: jiraType },
        summary: title,
        description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: description }] }] },
        priority: { name: 'Highest' },
        ...(parent ? { parent: { key: created[parent].key } } : {}),
      });
      state.jiraCreated.push(key);
      created[jiraType] = {
        key,
        title,
        description,
        priority: walnutPriorityFor('Highest'),
        parentTitle: parent ? created[parent].title : undefined,
      };
    }

    await login(loginPage, page);
    await new ProjectSwitcher(page).switchTo(environment.project);

    for (const jiraType of Object.keys(created)) {
      const c = created[jiraType];
      // Walnut picks up Jira items through sync. Reload the list until the item appears.
      await expect
        .poll(
          async () => {
            await page.goto('/stories');
            await page.getByPlaceholder(/search/i).fill(c.title);
            return page.getByText(c.title, { exact: true }).count();
          },
          { timeout: 180_000, intervals: [10_000] },
        )
        .toBeGreaterThan(0);

      await openWalnutItem(page, c.title);
      const detail = new ActionItemDetailPage(page);
      expect(await detail.title(), `${jiraType} title`).toBe(c.title);
      expect(await detail.priority(), `${jiraType} priority`).toBe(c.priority);
      await expect(page.getByText(c.description), `${jiraType} description`).toBeVisible();
      if (c.parentTitle) {
        // UNVERIFIED: checks the parent is shown on the item. Adjust to the Walnut Parent field.
        await expect(page.getByText(c.parentTitle, { exact: true }).first(), `${jiraType} parent`).toBeVisible();
      }
    }
  });
});
