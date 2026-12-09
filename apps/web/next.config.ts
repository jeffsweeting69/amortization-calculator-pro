import type { NextConfig } from 'next';

const config: NextConfig = {
  // Static export: the host serves files only. Every calculation runs in the browser.
  output: 'export',
  trailingSlash: true,
  reactStrictMode: true,
  transpilePackages: ['@acp/engine', '@acp/reports'],
  images: { unoptimized: true },
  poweredByHeader: false,
};

export default config;
