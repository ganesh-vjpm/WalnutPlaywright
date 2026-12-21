import type { Page } from '@playwright/test';

/**
 * Walnut Admin Settings → Jira Integration locators.
 *
 * UNVERIFIED: these were written without access to the live Walnut Admin Settings screen.
 * Check each one on the real app and fix it here. The page object and the specs use only these names.
 */
export function adminJiraLocators(page: Page) {
  return {
    projectsLink: page.getByRole('link', { name: /^projects$/i }),
    projectSettingsLink: page.getByRole('link', { name: /project settings/i }),
    externalConnectionsTab: page.getByRole('tab', { name: /external data & connections/i }),
    jiraCard: page.getByText(/^jira$/i).first(),
    editConfigurationButton: page.getByRole('button', { name: /edit configuration/i }),
    editMappingsButton: page.getByRole('button', { name: /edit mappings/i }),
    saveMappingsButton: page.getByRole('button', { name: /save mappings/i }),
    mappingSection: (section: string) => page.getByRole('region', { name: section }),
    mappingRow: (section: string, jiraValue: string) =>
      page.getByRole('region', { name: section }).getByRole('row', { name: new RegExp(`^${jiraValue}\\b`) }),
    jiraUrlInput: page.getByLabel(/jira url/i),
    jiraEmailInput: page.getByLabel(/^email$/i),
    jiraTokenInput: page.getByLabel(/api token/i),
    jiraProjectSelect: page.getByLabel(/jira project/i),
    verifyConnectionButton: page.getByRole('button', { name: /verify connection/i }),
    connectionSuccess: page.getByText(/connection (verified|successful)/i),
    saveButton: page.getByRole('button', { name: /^save$/i }),
    savedToast: page.getByText(/saved/i),
    syncSwitch: (label: string) => page.getByRole('switch', { name: label }),
  };
}
