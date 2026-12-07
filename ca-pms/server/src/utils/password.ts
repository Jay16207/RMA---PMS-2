import bcrypt from 'bcryptjs';

const BCRYPT_COST = 12;
const MIN_PASSWORD_LENGTH = 8;

// Precomputed valid bcrypt hash used for constant-time check when user does not exist
const DUMMY_BCRYPT_HASH = '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

export function assertPasswordPolicy(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
  }
}

export async function hashPassword(plainPassword: string): Promise<string> {
  assertPasswordPolicy(plainPassword);
  return bcrypt.hash(plainPassword, BCRYPT_COST);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string | null | undefined,
): Promise<boolean> {
  const targetHash = passwordHash || DUMMY_BCRYPT_HASH;
  const matches = await bcrypt.compare(plainPassword, targetHash);
  return Boolean(passwordHash) && matches;
}
