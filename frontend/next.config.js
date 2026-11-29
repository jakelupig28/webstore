const fs = require('fs');
const path = require('path');

// Load root .env.local and .env automatically so credentials stay in one place
function loadRootEnv() {
  const rootDir = path.resolve(__dirname, '..');
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(rootDir, filename);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  }
}

loadRootEnv();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    externalDir: true,
  },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.shopify.com' },
      { protocol: 'https', hostname: 'tmptempcloudstorage.io' }
    ]
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        stream: false
      };
    }
    return config;
  },
  async rewrites() {
    return [
      { source: '/collections', destination: '/Collections' },
      { source: '/collections/:handle', destination: '/Collections/:handle' },
      { source: '/lookbook', destination: '/Lookbook' },
      { source: '/studio', destination: '/Studio' },
      { source: '/thrdwrldprblmz', destination: '/Studio' },
      { source: '/Thrdwrldprblmz', destination: '/Studio' },
      { source: '/cart', destination: '/Cart' },
      { source: '/checkout', destination: '/Checkout' },
      { source: '/login', destination: '/Login' },
      { source: '/register', destination: '/Register' },
      { source: '/reset-password', destination: '/ResetPassword' },
      { source: '/resetpassword', destination: '/ResetPassword' },
      { source: '/admin', destination: '/Admin' },
      { source: '/orders', destination: '/Orders' }
    ];
  }
};

module.exports = nextConfig;
