import path from "node:path";
import type { NextConfig } from "next";
const config: NextConfig = { outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."), transpilePackages: ["@cloudboard/shared", "@cloudboard/db", "@cloudboard/crypto"], experimental: { serverActions: { bodySizeLimit: "3mb" } } };
export default config;
