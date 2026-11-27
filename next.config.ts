import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.vercel.run"],
  serverExternalPackages: ["postgres"],
};

export default nextConfig;
