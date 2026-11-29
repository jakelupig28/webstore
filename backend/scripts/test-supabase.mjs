import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

function loadEnv() {
  const envPaths = ['.env.local', '.env'];
  for (const p of envPaths) {
    const full = path.join(process.cwd(), p);
    if (fs.existsSync(full)) {
      const content = fs.readFileSync(full, 'utf8');
      for (const line of content.split(/\r?\n/)) {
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

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

console.log('\n======================================================');
console.log('🔐 LARO SPORTS™ — SUPABASE AUTHENTICATION TEST');
console.log('======================================================\n');

if (!url || !anonKey || url.includes('your-project-ref') || anonKey.includes('your_supabase')) {
  console.log('ℹ️  Supabase Auth keys are not yet configured in .env.local.');
  console.log('👉 Go to https://supabase.com/dashboard -> Project Settings -> API');
  console.log('\nThen add these to your .env.local:');
  console.log('NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co');
  console.log('NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_public_key\n');
  process.exit(0);
}

console.log(`Project URL: ${url}`);
console.log(`Anon Key:    ${anonKey.slice(0, 18)}...`);

try {
  const startTime = Date.now();
  const supabase = createClient(url, anonKey);
  const { error } = await supabase.auth.getSession();
  const elapsed = Date.now() - startTime;

  if (error) {
    console.error('\n❌ Supabase Auth error:', error.message);
    process.exit(1);
  }

  // Also ping auth health endpoint directly
  const healthRes = await fetch(`${url.replace(/\/$/, '')}/auth/v1/settings`, {
    headers: { apikey: anonKey }
  });

  if (healthRes.ok) {
    const settings = await healthRes.json();
    console.log('\n✅ Supabase Auth Connection SUCCESSFUL!');
    console.log(`⏱️  Latency: ${elapsed}ms`);
    console.log(`📧 Email Auth Enabled: ${settings?.external?.email !== false ? 'Yes' : 'No'}`);
    console.log('🎉 Supabase Authentication is ready for LARO SPORTS™!\n');
  } else {
    console.error(`\n❌ Supabase Auth endpoint returned status ${healthRes.status}. Check your URL and Anon Key.`);
    process.exit(1);
  }
} catch (err) {
  console.error('\n❌ Failed to connect to Supabase:', err.message);
  process.exit(1);
}
