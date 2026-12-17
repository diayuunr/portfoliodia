import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // three ships modern ESM; transpiling keeps examples/jsm imports happy in every bundler mode.
  transpilePackages: ["three"],
};

export default nextConfig;
