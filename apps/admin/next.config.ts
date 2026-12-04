import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@catercube/core'],
  images: {
    unoptimized: true
  }
};

export default nextConfig;
