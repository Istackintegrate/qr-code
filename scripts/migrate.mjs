import { execSync } from "node:child_process";

if (!process.env.DATABASE_URL) {
  console.log("DATABASE_URL is not set: skipping database migrations.");
} else if (process.env.VERCEL_ENV === "preview" && process.env.MIGRATE_PREVIEW !== "1") {
  console.log("Preview build: skipping migrations so a branch cannot change a shared database.");
} else {
  execSync("prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL },
  });
}
