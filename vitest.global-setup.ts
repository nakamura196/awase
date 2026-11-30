import { execFileSync } from 'node:child_process';

// The Cookbook's static DTS files are gitignored and normally built by the pre* npm hooks.
// Running `npx vitest` directly skips those hooks, so generate them here too.
export default function setup() {
  execFileSync(process.execPath, ['scripts/build-cookbook.mjs'], { stdio: 'inherit' });
}
