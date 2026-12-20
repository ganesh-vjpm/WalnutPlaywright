import { spawnSync } from 'child_process';

// Production runs are non-destructive: only tests tagged @prodsafe are executed.
const args = process.argv.length > 2 ? process.argv.slice(2) : ['--grep', '@prodsafe'];
const result = spawnSync('npx', ['playwright', 'test', ...args], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, TEST_ENV: 'prod' },
});
process.exit(result.status ?? 1);
