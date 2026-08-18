import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

const envLocal = fs.readFileSync(".env.local", "utf8");
const line = envLocal.split(/\r?\n/).find((entry) => /^\s*DATABASE_URL\s*=/.test(entry));
if (!line) {
  throw new Error("DATABASE_URL is not configured in .env.local");
}

process.env.DATABASE_URL = line
  .replace(/^\s*DATABASE_URL\s*=\s*/, "")
  .trim()
  .replace(/^"|"$/g, "")
  .replace("-pooler.", ".")
  .replace(/&?channel_binding=[^&]*/g, "")
  .replace("?&", "?");

const prisma = new PrismaClient();

try {
  const tables = await prisma.$queryRawUnsafe(
    "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name"
  );
  console.log(`table_count=${tables.length}`);
  for (const row of tables) {
    console.log(row.table_name);
  }
} catch {
  console.error("connection_failed");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
