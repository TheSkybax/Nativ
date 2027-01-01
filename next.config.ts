import type { NextConfig } from 'next';

// GitHub Pages serves a static export under /Nativ (see .github/workflows/deploy.yml).
// Other targets, such as the Freebuff Sites Worker build, run the server build at the site root.
const isStaticExport = process.env.NATIV_STATIC_EXPORT === '1';
const basePath = isStaticExport ? '/Nativ' : '';

const nextConfig: NextConfig = {
  ...(isStaticExport
    ? { output: 'export' as const, images: { unoptimized: true } }
    : {}),
  basePath,
  // Public files are served under the base path too; ad destinations need the
  // same prefix so a native new-tab link resolves outside Next's router.
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
