import bcrypt from "bcryptjs";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/constants";

const BCRYPT_ROUNDS = 12;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export function validatePasswordPolicy(password: string) {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { valid: false, error: "Password must be at least 12 characters." };
  }

  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  if (!hasLetter || !hasNumber) {
    return { valid: false, error: "Password must include letters and numbers." };
  }

  return { valid: true };
}
