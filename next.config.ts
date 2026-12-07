import type { NextConfig } from 'next';

const basePath = '/Nativ';

const nextConfig: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  basePath,
  // Public files are served under the base path too; ad destinations need the
  // same prefix so a native new-tab link resolves outside Next's router.
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
