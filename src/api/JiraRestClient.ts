import { request as playwrightRequest, type APIRequestContext } from '@playwright/test';

/**
 * Jira Cloud REST API v3 client used by the Walnut ↔ Jira sync tests to read and write Jira.
 * Settings come from environment variables: JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT_KEY.
 */
export class JiraRestClient {
  private constructor(
    private readonly api: APIRequestContext,
    readonly projectKey: string,
  ) {}

  static async create(): Promise<JiraRestClient> {
    const baseUrl = (process.env.JIRA_BASE_URL ?? 'https://ganeshrvjpm-prod1.atlassian.net').replace(/\/$/, '');
    const email = process.env.JIRA_EMAIL ?? '';
    const token = process.env.JIRA_API_TOKEN ?? '';
    const projectKey = process.env.JIRA_PROJECT_KEY ?? 'JW1';
    if (!baseUrl || !email || !token) {
      throw new Error('Set JIRA_BASE_URL, JIRA_EMAIL and JIRA_API_TOKEN before running the sync tests');
    }
    const auth = 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64');
    const api = await playwrightRequest.newContext({
      baseURL: `${baseUrl}/rest/api/3/`,
      extraHTTPHeaders: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json' },
    });
    return new JiraRestClient(api, projectKey);
  }

  async dispose(): Promise<void> {
    await this.api.dispose();
  }

  /** Creates an issue and returns its key. Throws with Jira's error text when the create fails. */
  async createIssue(fields: Record<string, unknown>): Promise<string> {
    const r = await this.api.post('issue', { data: { fields } });
    if (r.status() !== 201) throw new Error(`Jira create failed ${r.status()}: ${await r.text()}`);
    return ((await r.json()) as { key: string }).key;
  }

  /** Returns the issue's fields, or undefined when Jira does not return it. */
  async getIssue(key: string): Promise<Record<string, any> | undefined> {
    const r = await this.api.get(`issue/${key}`);
    if (r.status() !== 200) return undefined;
    return ((await r.json()) as { fields: Record<string, any> }).fields;
  }

  /** Keys of issues matching a JQL query. */
  async search(jql: string): Promise<string[]> {
    const r = await this.api.post('search/jql', { data: { jql, fields: ['summary'], maxResults: 100 } });
    if (r.status() !== 200) throw new Error(`Jira search failed ${r.status()}: ${await r.text()}`);
    return ((await r.json()) as { issues?: { key: string }[] }).issues?.map((i) => i.key) ?? [];
  }

  /** Deletes an issue. 404 (already gone) counts as deleted. Returns the HTTP status. */
  async deleteIssue(key: string): Promise<number> {
    const r = await this.api.delete(`issue/${key}`, { params: { deleteSubtasks: 'true' } });
    return r.status();
  }
}

/** Plain text of an Atlassian Document Format node, for comparing descriptions. */
export function adfText(node: any): string {
  if (!node) return '';
  if (node.type === 'text') return node.text ?? '';
  return (node.content ?? []).map(adfText).join(' ').trim();
}
