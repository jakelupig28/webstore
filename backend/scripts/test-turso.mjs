import { createClient } from '@libsql/client';
import fs from 'fs';
import path from 'path';

// Load .env.local or .env if present
function loadEnv() {
  const envPaths = ['.env.local', '.env'];
  for (const p of envPaths) {
    const full = path.join(process.cwd(), p);
    if (fs.existsSync(full)) {
      const content = fs.readFileSync(full, 'utf8');
      for (const line of content.split('\n')) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
          const eqIdx = trimmed.indexOf('=');
          if (eqIdx !== -1) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
      }
    }
  }
}

loadEnv();

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

console.log('\n======================================================');
console.log('⚡ LARO SPORTS™ — TURSO DATABASE CONNECTION TEST');
console.log('======================================================\n');

if (!url || !authToken || url.includes('your-db-name')) {
  console.error('❌ Missing or placeholder Turso credentials.');
  console.log('👉 Make sure you have set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your .env.local file.\n');
  console.log('Example:');
  console.log('TURSO_DATABASE_URL=libsql://laro-sports-db-username.turso.io');
  console.log('TURSO_AUTH_TOKEN=your_token_here\n');
  process.exit(1);
}

console.log(`Connecting to: ${url}`);
const startTime = Date.now();

try {
  const client = createClient({ url, authToken });
  const res = await client.execute("SELECT 1 as connected, datetime('now') as server_time");
  const elapsed = Date.now() - startTime;

  console.log('✅ Connection SUCCESSFUL!');
  console.log(`⏱️ Latency: ${elapsed}ms`);
  console.log(`🕒 Edge Server Time: ${res.rows[0].server_time}`);

  // Check tables
  const tablesRes = await client.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
  );
  const tables = tablesRes.rows.map((r) => r.name);
  console.log('\nExisting Tables in Turso:', tables.length > 0 ? tables.join(', ') : 'None yet (will auto-bootstrap on app startup)');
  console.log('\n🎉 Your Turso database is ready to power LARO SPORTS™!\n');
} catch (err) {
  console.error('❌ Turso connection failed:');
  console.error(err.message);
  process.exit(1);
}

