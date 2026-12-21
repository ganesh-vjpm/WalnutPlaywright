import dotenv from 'dotenv';
import path from 'path';

export type EnvName = 'qa' | 'staging' | 'prod';
const SUPPORTED: EnvName[] = ['qa', 'staging', 'prod'];

const envName = (process.env.TEST_ENV ?? 'prod') as EnvName;
if (!SUPPORTED.includes(envName)) {
  throw new Error(`Unknown TEST_ENV "${envName}". Use one of: ${SUPPORTED.join(', ')}`);
}

// Non-secret URLs come from <env>.env. Values already set in the shell or
// Azure pipeline (including credentials and the project name) take precedence.
dotenv.config({ path: path.resolve(__dirname, `${envName}.env`) });
dotenv.config(); // optional local .env at project root

export const environment = {
  name: envName,
  baseUrl: process.env.BASE_URL ?? '',
  apiBaseUrl: process.env.API_BASE_URL ?? '',
  username: process.env.APP_USERNAME ?? '',
  password: process.env.APP_PASSWORD ?? '',
  project: process.env.APP_PROJECT ?? '',
  isProduction: envName === 'prod',
};

/**
 * Fails fast with the names of any missing settings. Call from the WalnutAI specs,
 * so a run on another environment or account explains what to set instead of failing deep in a test.
 */
export function assertWalnutConfigured(): void {
  const required: Record<string, string> = {
    BASE_URL: environment.baseUrl,
    APP_USERNAME: environment.username,
    APP_PASSWORD: environment.password,
    APP_PROJECT: environment.project,
  };
  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length) {
    throw new Error(`Set these before running WalnutAI tests: ${missing.join(', ')}`);
  }
}
