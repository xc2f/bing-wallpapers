import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { resolve } from "node:path";

const url = new URL(process.env.BASE_URL || "https://www.bing.com")

const nextConfig: NextConfig = {
  experimental: { globalNotFound: true },
  webpack(config, { dev, webpack }) {
    config.module.rules.push({
      test: /[\\/]lib[\\/]dictionaries\.ts$/,
      sideEffects: false,
    });
    if (!dev) {
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(
        /^@\/lib\/archive-data$/,
        resolve("lib/archive-data.runtime.ts"),
      ));
    }
    return config;
  },
  images: {
    unoptimized: true,
    qualities: [50, 62, 68, 75],
    remotePatterns: [
      {
        protocol: url.protocol.slice(0, -1) as "http" | "https",
        hostname: url.hostname,
      },
    ],
  },
}

export default function config(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    void import("@opennextjs/cloudflare").then((m) => m.initOpenNextCloudflareForDev());
    // Keep production prerenders out of the local development server.
    return { ...nextConfig, distDir: ".next-dev" };
  }
  return nextConfig;
}
