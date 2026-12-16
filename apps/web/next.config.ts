import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

function loadEnvFile(file: string) {
  if (!existsSync(file)) return;
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    if (!key || process.env[key] !== undefined) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

for (const dir of [process.cwd(), resolve(process.cwd(), ".."), resolve(process.cwd(), "../..")]) {
  loadEnvFile(resolve(dir, ".env.local"));
  loadEnvFile(resolve(dir, ".env"));
}

if (
  process.env.NODE_ENV === "production" &&
  /localhost|127\.0\.0\.1/i.test(process.env.NEXT_PUBLIC_API_URL ?? "")
) {
  process.env.NEXT_PUBLIC_API_URL = "same";
}

function apiProxy() {
  const explicit = process.env.API_PROXY_URL?.trim();
  if (explicit && explicit !== "same") return explicit.replace(/\/$/, "");
  const port = process.env.API_PORT?.trim();
  if (port) return `http://127.0.0.1:${port}`;
  return "http://127.0.0.1:4000";
}

const backend = apiProxy();

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
