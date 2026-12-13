import type { AppType } from "@vesta/api";
import { hc } from "hono/client";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
if (!API_URL) {
	throw new Error("Set EXPO_PUBLIC_API_URL in apps/mobile/.env");
}

// ponytail: no Cloudflare Access headers yet; the local API doesn't need them.
// Phase 8 adds them, from the service token already in .env, for prod.
export const client = hc<AppType>(API_URL);
