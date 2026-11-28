/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";
import { createRequire } from "module";
import path from "path";

const require = createRequire(import.meta.url);

// OnchainKit, thirdweb, wagmi and tRPC must share ONE react-query instance,
// otherwise OnchainKit hooks throw "No QueryClient set" once a wallet connects.
// Force every import to the top-level copy regardless of install layout.
const reactQueryDir = path.dirname(require.resolve("@tanstack/react-query/package.json"));
const queryCoreDir = path.dirname(
  require.resolve("@tanstack/query-core/package.json", { paths: [reactQueryDir] }),
);

/** @type {import("next").NextConfig} */
const config = {
  reactStrictMode: true,

  /**
   * If you are using `appDir` then you must comment the below `i18n` config out.
   *
   * @see https://github.com/vercel/next.js/issues/41980
   */
  i18n: {
    locales: ["en"],
    defaultLocale: "en",
  },
  transpilePackages: ["geist"],
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@tanstack/react-query$": reactQueryDir,
      "@tanstack/query-core$": queryCoreDir,
    };
    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

export default config;
