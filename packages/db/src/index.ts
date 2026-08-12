import { createClient } from "@libsql/client"; import { drizzle } from "drizzle-orm/libsql"; import * as schema from "./schema";
let cached: ReturnType<typeof drizzle<typeof schema>> | undefined;
export function getDb() { if (!cached) { const url = process.env.TURSO_DATABASE_URL; if (!url) throw new Error("TURSO_DATABASE_URL is required"); cached = drizzle(createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN }), { schema }); } return cached; }
export * from "./schema";
