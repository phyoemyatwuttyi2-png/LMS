/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  webpack(config, { isServer }) {
    if (isServer) {
      config.output.chunkFilename = '[name].js';
    }
    return config;
  },
};

export default nextConfig;
