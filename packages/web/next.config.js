/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['cdn.discordapp.com'],
  },
  transpilePackages: ['@discord-bot-manager/shared'],
};

module.exports = nextConfig;
