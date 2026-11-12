import type { NextConfig } from "next";

/**
 * Static export for GitLab Pages. A project site is served under a sub-path
 * (https://<user>.gitlab.io/<project>/), or at the root of its own domain when "unique domain"
 * is on. GitLab CI gives the real address in CI_PAGES_URL, so the base path follows it;
 * NEXT_PUBLIC_BASE_PATH overrides it (for example "" for a custom domain).
 */
function basePath(): string {
  if (process.env.NEXT_PUBLIC_BASE_PATH !== undefined) return process.env.NEXT_PUBLIC_BASE_PATH.replace(/\/$/, "");
  const pages = process.env.CI_PAGES_URL;
  return pages ? new URL(pages).pathname.replace(/\/$/, "") : "";
}

const base = basePath();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  // GitLab Pages serves /parada/index.html for /parada/: one folder per page.
  trailingSlash: true,
  basePath: base || undefined,
  env: { NEXT_PUBLIC_BASE_PATH: base },
  images: { unoptimized: true },
};

export default nextConfig;
