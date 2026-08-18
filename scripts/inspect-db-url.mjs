import fs from "node:fs";

const line = fs.readFileSync(".env.local", "utf8").split(/\r?\n/).find((entry) => /^\s*DATABASE_URL\s*=/.test(entry));

if (!line) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const raw = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim().replace(/^"|"$/g, "");
const url = new URL(raw);

console.log(`protocol=${url.protocol}`);
console.log(`host=${url.hostname}`);
console.log(`database=${url.pathname.replace(/^\//, "")}`);
console.log(`params=${[...url.searchParams.keys()].join(",")}`);
console.log(`pooled=${url.hostname.includes("-pooler.")}`);
