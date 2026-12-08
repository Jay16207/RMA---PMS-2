import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load server/.env first, fallback to root .env if present
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

function normalizeOriginEntry(rawEntry: string): string | null {
  const trimmed = rawEntry.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return null;
  }
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  // Reject non-http schemes like javascript: or data: (allow host:port)
  if (!hasScheme && trimmed.includes(':') && !/^[^/:]+:\d+$/.test(trimmed)) {
    return null;
  }
  const candidate = hasScheme
    ? trimmed
    : /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(trimmed)
      ? `http://${trimmed}`
      : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      parsed.username ||
      parsed.password
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CLIENT_ORIGIN: z.string().min(1, 'CLIENT_ORIGIN is required'),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).optional().default('lax'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters long'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const rawEntries = parsed.data.CLIENT_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

if (rawEntries.length === 0) {
  console.error('Invalid environment configuration: CLIENT_ORIGIN must contain at least one URL');
  process.exit(1);
}

const rawOrigins: string[] = [];
for (const entry of rawEntries) {
  const normalized = normalizeOriginEntry(entry);
  if (!normalized) {
    console.error(`Invalid CLIENT_ORIGIN entry "${entry}": Each CLIENT_ORIGIN entry must be a valid http/https URL or hostname`);
    process.exit(1);
  }
  if (!rawOrigins.includes(normalized)) {
    rawOrigins.push(normalized);
  }
}

const isProduction = parsed.data.NODE_ENV === 'production';
const cookieSecure =
  parsed.data.COOKIE_SECURE !== undefined
    ? parsed.data.COOKIE_SECURE === 'true'
    : isProduction;

export const env = {
  ...parsed.data,
  CLIENT_ORIGIN: rawOrigins[0]!,
  CLIENT_ORIGINS: rawOrigins,
  isProduction,
  cookieSecure,
  cookieSameSite: parsed.data.COOKIE_SAMESITE,
};
