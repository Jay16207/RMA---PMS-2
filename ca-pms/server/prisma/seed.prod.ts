import bcrypt from 'bcryptjs';
import { PrismaClient, TaskPriority, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

function deriveInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  return (parts[0] ?? 'PR').slice(0, 2).toUpperCase();
}

const STANDARD_PREDEFINED_WORKS = [
  {
    code: 'PW-01',
    title: 'GSTR-1 Monthly Return Filing',
    category: 'GST',
    defaultPriority: TaskPriority.CRITICAL,
    estDays: 2,
  },
  {
    code: 'PW-02',
    title: 'GSTR-3B Monthly Summary & Tax Payment',
    category: 'GST',
    defaultPriority: TaskPriority.CRITICAL,
    estDays: 3,
  },
  {
    code: 'PW-03',
    title: 'GSTR-2B ITC Reconciliation',
    category: 'GST',
    defaultPriority: TaskPriority.HIGH,
    estDays: 3,
  },
  {
    code: 'PW-04',
    title: 'TDS Return Form 26Q (Quarterly)',
    category: 'TDS',
    defaultPriority: TaskPriority.HIGH,
    estDays: 4,
  },
  {
    code: 'PW-05',
    title: 'TDS Return Form 24Q (Salary)',
    category: 'TDS',
    defaultPriority: TaskPriority.HIGH,
    estDays: 4,
  },
  {
    code: 'PW-06',
    title: 'Income Tax Return (ITR-6 Corporate)',
    category: 'Income Tax',
    defaultPriority: TaskPriority.HIGH,
    estDays: 7,
  },
  {
    code: 'PW-07',
    title: 'Tax Audit Report Form 3CA/3CD',
    category: 'Audit',
    defaultPriority: TaskPriority.CRITICAL,
    estDays: 10,
  },
  {
    code: 'PW-08',
    title: 'Statutory Financial Audit Vouching',
    category: 'Audit',
    defaultPriority: TaskPriority.REGULAR,
    estDays: 14,
  },
  {
    code: 'PW-09',
    title: 'ROC Annual Filing (AOC-4 & MGT-7)',
    category: 'ROC',
    defaultPriority: TaskPriority.REGULAR,
    estDays: 5,
  },
  {
    code: 'PW-10',
    title: 'Monthly Books Finalization & Bank Recon',
    category: 'Accounting',
    defaultPriority: TaskPriority.REGULAR,
    estDays: 5,
  },
];

async function main() {
  const rawCode = process.env.INIT_PRINCIPAL_CODE?.trim();
  const rawName = process.env.INIT_PRINCIPAL_NAME?.trim();
  const rawPassword = process.env.INIT_PRINCIPAL_PASSWORD;

  if (!rawCode || !rawName || !rawPassword) {
    console.error(
      'ERROR: INIT_PRINCIPAL_CODE, INIT_PRINCIPAL_NAME, and INIT_PRINCIPAL_PASSWORD environment variables are required.',
    );
    process.exit(1);
  }

  if (rawPassword.length < 10) {
    console.error(
      'ERROR: INIT_PRINCIPAL_PASSWORD must be at least 10 characters long for production.',
    );
    process.exit(1);
  }

  const userCode = rawCode.toUpperCase();
  const initials = deriveInitials(rawName);
  const passwordHash = await bcrypt.hash(rawPassword, 12);

  await prisma.user.upsert({
    where: { userCode },
    update: {
      fullName: rawName,
      initials,
      passwordHash,
      role: UserRole.PRINCIPAL,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
    },
    create: {
      userCode,
      fullName: rawName,
      initials,
      passwordHash,
      role: UserRole.PRINCIPAL,
      isActive: true,
    },
  });

  for (const w of STANDARD_PREDEFINED_WORKS) {
    await prisma.predefinedWork.upsert({
      where: { code: w.code },
      update: {
        title: w.title,
        category: w.category,
        defaultPriority: w.defaultPriority,
        estDays: w.estDays,
        isActive: true,
      },
      create: w,
    });
  }

  console.log(`Production seed complete: Principal "${userCode}" (${rawName}) + ${STANDARD_PREDEFINED_WORKS.length} Predefined Works.`);
}

main()
  .catch((err) => {
    console.error('Production seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
