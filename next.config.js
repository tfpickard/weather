/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  // Enable WebAssembly if needed in future
  webpack: (config, { isServer }) => {
    // Prevent worker files from being processed by Next.js
    config.module.rules.push({
      test: /\.worker\.(js|ts)$/,
      use: { loader: 'worker-loader' },
    });

    // Support WGSL shader imports
    config.module.rules.push({
      test: /\.(wgsl|glsl|vert|frag)$/,
      type: 'asset/source',
    });

    return config;
  },
};

module.exports = nextConfig;
