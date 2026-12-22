import type { NextConfig } from "next";

// Set NEXT_PUBLIC_BASE_PATH only while the site lives in a subfolder,
// for example "/it-solutions-portfolio" on sharinaadem.github.io.
// Leave it empty once the site has its own domain.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  poweredByHeader: false,
};

export default nextConfig;
