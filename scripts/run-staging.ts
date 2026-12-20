import { spawnSync } from 'child_process';

const result = spawnSync('npx', ['playwright', 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, TEST_ENV: 'staging' },
});
process.exit(result.status ?? 1);
