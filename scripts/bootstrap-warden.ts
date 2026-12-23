import dotenv from 'dotenv';
dotenv.config({ path: '.env.local', quiet: true });
import { db } from '../src/database/connection';
import { bootstrapInitialWarden, ensureBootstrapTokenFile, hasRealWarden } from '../src/services/auth';

const args = process.argv.slice(2);
const arg = (k: string) => {
  const idx = args.indexOf('--' + k);
  return idx >= 0 ? args[idx + 1] : '';
};

if (hasRealWarden()) {
  console.log('Real Chief Warden already exists.');
  process.exit(0);
}

const email = arg('email');
const password = arg('password');
const name = arg('name') || 'Chief Warden';
const mobile = arg('mobile') || '9999990000';

if (!email || !password) {
  const file = ensureBootstrapTokenFile();
  console.log(`Setup token ready in ${file}. Pass --email <email> --password <password> [--name <name>] or use /login?mode=real setup.`);
  process.exit(0);
}

const tokenPath = ensureBootstrapTokenFile()!;
const fs = await import('node:fs');
const setupToken = process.env.WARDEN_BOOTSTRAP_TOKEN || fs.readFileSync(tokenPath, 'utf8').trim();
const res = bootstrapInitialWarden({ setupToken, name, email, mobile, password, confirmPassword: password });
console.log('Created real Chief Warden:', res.email);
db.close();
