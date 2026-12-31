import bcrypt from 'bcrypt';

export function normalizeLaravelHash(hash: string): string {
  return hash.startsWith('$2y$') ? `$2b$${hash.slice(4)}` : hash;
}

export async function verifyLaravelPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, normalizeLaravelHash(hash));
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}
