import { Prisma } from "@prisma/client";

export async function nextBusinessNumber(tx: Prisma.TransactionClient, prefix: "LD" | "OP" | "QT" | "VS") {
  const year = new Date().getFullYear();
  const key = `${prefix}-${year}`;
  const sequence = await tx.businessSequence.upsert({
    where: { key },
    update: { value: { increment: 1 } },
    create: { key, value: 1 },
  });
  return `${prefix}-${year}-${String(sequence.value).padStart(6, "0")}`;
}

export function decimalOrNull(value: FormDataEntryValue | null) {
  const text = String(value ?? "").replace(/,/g, "").trim();
  if (!text) return null;
  return new Prisma.Decimal(text);
}
