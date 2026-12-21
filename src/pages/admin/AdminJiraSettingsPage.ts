import { expect, type Page } from '@playwright/test';
import { adminJiraLocators } from '../../locators/admin-jira.locators';

export interface JiraConnection {
  url: string;
  email: string;
  token: string;
  projectKey: string;
}

/**
 * Jira → Walnut field mappings, as configured in Walnut's Jira mapping (Edit Mappings):
 *   Jira Story → Walnut User Story, Jira Bug → Walnut Defect, Jira Highest → Walnut Critical,
 *   Jira Done → Walnut Closed, Jira In Review → Walnut In Review.
 */
export const JIRA_TO_WALNUT = {
  'Issue Type': { Story: 'User Story', Bug: 'Defect' },
  Priority: { Highest: 'Critical' },
  Status: { Done: 'Closed', 'In Review': 'In Review' },
} as const;

/** Sync toggle labels as shown in Admin Settings → Jira Integration → Sync Settings. UNVERIFIED labels. */
export const SYNC_TOGGLES = {
  manualWalnutToJira: 'Manual Sync: Walnut to Jira',
  manualJiraToWalnut: 'Manual Sync: Jira to Walnut',
  liveWalnutToJira: 'Live Sync: Walnut to Jira',
  liveJiraToWalnut: 'Live Sync: Jira to Walnut',
} as const;

export class AdminJiraSettingsPage {
  private readonly el;

  constructor(private readonly page: Page) {
    this.el = adminJiraLocators(page);
  }

  /** Projects → current project → Project Settings → External Data & Connections → Jira. */
  async open(): Promise<void> {
    await this.el.projectsLink.click();
    await this.el.projectSettingsLink.click();
    await this.el.externalConnectionsTab.click();
    await this.el.jiraCard.click();
  }

  /** Opens Edit Mappings for the existing connection. Requires admin or project integration permission. */
  async openMappings(): Promise<void> {
    await this.el.editMappingsButton.click();
  }

  /** Sets each Jira value to its Walnut value in every section, then saves the mappings. */
  async applyMappings(mappings: Record<string, Record<string, string>> = JIRA_TO_WALNUT): Promise<void> {
    for (const [section, pairs] of Object.entries(mappings)) {
      for (const [jiraValue, walnutValue] of Object.entries(pairs)) {
        // UNVERIFIED: the mapping control is assumed to be a combobox per Jira value. Check on the live app.
        await this.el.mappingRow(section, jiraValue).getByRole('combobox').click();
        await this.page.getByRole('option', { name: walnutValue, exact: true }).click();
      }
    }
    await this.el.saveMappingsButton.click();
    await expect(this.el.savedToast).toBeVisible();
  }

  /** Fills the Jira connection form. The token is typed, never read back. */
  async configure(connection: JiraConnection): Promise<void> {
    await this.el.jiraUrlInput.fill(connection.url);
    await this.el.jiraEmailInput.fill(connection.email);
    await this.el.jiraTokenInput.fill(connection.token);
    await this.el.jiraProjectSelect.click();
    await this.page.getByRole('option', { name: connection.projectKey }).click();
  }

  async verifyConnection(): Promise<void> {
    await this.el.verifyConnectionButton.click();
    await expect(this.el.connectionSuccess).toBeVisible();
  }

  async save(): Promise<void> {
    await this.el.saveButton.click();
    await expect(this.el.savedToast).toBeVisible();
  }

  /** Checks the saved URL, email and project after a reload. The token is not shown back. */
  async expectConnection(connection: JiraConnection): Promise<void> {
    await expect(this.el.jiraUrlInput).toHaveValue(connection.url);
    await expect(this.el.jiraEmailInput).toHaveValue(connection.email);
    await expect(this.page.getByText(connection.projectKey).first()).toBeVisible();
  }

  async setToggle(label: string, on: boolean): Promise<void> {
    const sw = this.el.syncSwitch(label);
    if ((await sw.getAttribute('aria-checked')) !== String(on)) await sw.click();
  }

  async isToggleOn(label: string): Promise<boolean> {
    return (await this.el.syncSwitch(label).getAttribute('aria-checked')) === 'true';
  }
}
