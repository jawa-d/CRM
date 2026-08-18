import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

function loadDatabaseUrl() {
  const envLocal = fs.readFileSync(".env.local", "utf8");
  const line = envLocal.split(/\r?\n/).find((entry) => /^\s*DATABASE_URL\s*=/.test(entry));
  if (!line) {
    throw new Error("DATABASE_URL is not configured in .env.local");
  }
  process.env.DATABASE_URL = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim().replace(/^"|"$/g, "");
}

function splitSql(sql) {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);
}

loadDatabaseUrl();

const prisma = new PrismaClient();

try {
  const tables = await prisma.$queryRawUnsafe(
    "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name"
  );

  if (tables.length > 0) {
    console.error(`refusing_to_apply_non_empty_database table_count=${tables.length}`);
    process.exit(1);
  }

  const migrationName = "20260818000000_init";
  const migrationPath = `prisma/migrations/${migrationName}/migration.sql`;
  const migrationSql = fs.readFileSync(migrationPath, "utf8");
  const checksum = process.argv[2];
  if (!checksum) {
    throw new Error("Migration checksum argument is required");
  }
  const statements = splitSql(migrationSql);

  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      "id" VARCHAR(36) PRIMARY KEY,
      "checksum" VARCHAR(64) NOT NULL,
      "finished_at" TIMESTAMPTZ,
      "migration_name" VARCHAR(255) NOT NULL,
      "logs" TEXT,
      "rolled_back_at" TIMESTAMPTZ,
      "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
      "applied_steps_count" INTEGER NOT NULL DEFAULT 0
    )
  `);

  await prisma.$executeRawUnsafe(
    `INSERT INTO "_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
     VALUES ($1, $2, now(), $3, NULL, NULL, now(), $4)`,
    `manual-${Date.now()}`,
    checksum,
    migrationName,
    statements.length
  );

  console.log(`migration_applied=${migrationName}`);
  console.log(`statements=${statements.length}`);
} catch (error) {
  console.error("migration_apply_failed");
  console.error(error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
