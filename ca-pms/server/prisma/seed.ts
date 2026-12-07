import bcrypt from 'bcryptjs';
import {
  ApprovalStatus,
  PrismaClient,
  RemarkEventType,
  TaskPriority,
  TaskWorkflowStatus,
  UserRole,
  WorkStage,
} from '@prisma/client';

const prisma = new PrismaClient();

function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function addHours(base: Date, hours: number): Date {
  const d = new Date(base);
  d.setHours(d.getHours() + hours);
  return d;
}

function currentMonthDate(dayOffset: number): Date {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), Math.max(1, Math.min(now.getDate(), 28)));
  d.setDate(Math.max(1, d.getDate() - Math.abs(dayOffset)));
  return d;
}

function previousMonthDate(day: number): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() - 1, day, 15, 30, 0);
}

async function main() {
  const now = new Date();
  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'Demo@1234';
  const passwordHash = await bcrypt.hash(demoPassword, 12);

  // 1. Seed all 7 Firm Staff Users (PRN-01, MGR-01, SA-01, AA-01, AA-02, ACC-01, ACC-02)
  const usersData = [
    {
      userCode: 'PRN-01',
      fullName: 'CA Vikram Mehta',
      initials: 'VM',
      email: 'vikram.mehta@capractice.local',
      role: UserRole.PRINCIPAL,
    },
    {
      userCode: 'MGR-01',
      fullName: 'Rohan Kulkarni',
      initials: 'RK',
      email: 'rohan.kulkarni@capractice.local',
      role: UserRole.MANAGER,
    },
    {
      userCode: 'SA-01',
      fullName: 'Siddharth Joshi',
      initials: 'SJ',
      email: 'siddharth.joshi@capractice.local',
      role: UserRole.ARTICLE_ASSISTANT,
    },
    {
      userCode: 'AA-01',
      fullName: 'Aarav Sharma',
      initials: 'AS',
      email: 'aarav.sharma@capractice.local',
      role: UserRole.ARTICLE_ASSISTANT,
    },
    {
      userCode: 'AA-02',
      fullName: 'Neha Deshmukh',
      initials: 'ND',
      email: 'neha.deshmukh@capractice.local',
      role: UserRole.ARTICLE_ASSISTANT,
    },
    {
      userCode: 'ACC-01',
      fullName: 'Priya Nair',
      initials: 'PN',
      email: 'priya.nair@capractice.local',
      role: UserRole.ACCOUNTANT,
    },
    {
      userCode: 'ACC-02',
      fullName: 'Karan Verma',
      initials: 'KV',
      email: 'karan.verma@capractice.local',
      role: UserRole.ACCOUNTANT,
    },
  ];

  const usersByCode: Record<string, { id: string; userCode: string; fullName: string }> = {};
  for (const u of usersData) {
    const saved = await prisma.user.upsert({
      where: { userCode: u.userCode },
      update: {
        fullName: u.fullName,
        initials: u.initials,
        email: u.email,
        role: u.role,
        isActive: true,
      },
      create: {
        userCode: u.userCode,
        fullName: u.fullName,
        initials: u.initials,
        email: u.email,
        passwordHash,
        role: u.role,
        isActive: true,
      },
    });
    usersByCode[u.userCode] = saved;
  }

  const aa01 = usersByCode['AA-01']!;
  const aa02 = usersByCode['AA-02']!;
  const sa01 = usersByCode['SA-01']!;
  const acc01 = usersByCode['ACC-01']!;
  const acc02 = usersByCode['ACC-02']!;
  const mgr01 = usersByCode['MGR-01']!;
  const prn01 = usersByCode['PRN-01']!;

  // 2. Seed 8 Clients
  const clientsData = [
    {
      clientCode: 'CL-101',
      name: 'Apex Precision Components Pvt. Ltd.',
      entityType: 'Pvt. Ltd.',
      gstin: '27AABCA1234F1Z5',
      pan: 'AABCA1234F',
    },
    {
      clientCode: 'CL-102',
      name: 'Surya Agro & Cold Chain LLP',
      entityType: 'LLP',
      gstin: '27ABHFS4421K1Z2',
      pan: 'ABHFS4421K',
    },
    {
      clientCode: 'CL-103',
      name: 'Mehta Brothers Textiles',
      entityType: 'Partnership',
      gstin: '27AAEFM7890C1Z8',
      pan: 'AAEFM7890C',
    },
    {
      clientCode: 'CL-104',
      name: 'Verma MedTech Solutions Pvt. Ltd.',
      entityType: 'Pvt. Ltd.',
      gstin: '27AAACV5512D1Z9',
      pan: 'AAACV5512D',
    },
    {
      clientCode: 'CL-105',
      name: 'Kiran Electricals & Infra',
      entityType: 'Proprietorship',
      gstin: '27ALDPK3301M1Z4',
      pan: 'ALDPK3301M',
    },
    {
      clientCode: 'CL-106',
      name: 'BlueWave Logistics India Pvt. Ltd.',
      entityType: 'Pvt. Ltd.',
      gstin: '27AADCB9087N1Z1',
      pan: 'AADCB9087N',
    },
    {
      clientCode: 'CL-107',
      name: 'GreenLeaf Organics LLP',
      entityType: 'LLP',
      gstin: '27AAMFG2219P1Z6',
      pan: 'AAMFG2219P',
    },
    {
      clientCode: 'CL-108',
      name: 'Nirmal Jewelers & Bullion',
      entityType: 'Partnership',
      gstin: '27AABFN6634Q1Z3',
      pan: 'AABFN6634Q',
    },
  ];

  const clientsByCode: Record<string, { id: string; clientCode: string; name: string }> = {};
  for (const c of clientsData) {
    const saved = await prisma.client.upsert({
      where: { clientCode: c.clientCode },
      update: {
        name: c.name,
        entityType: c.entityType,
        gstin: c.gstin,
        pan: c.pan,
        isActive: true,
      },
      create: c,
    });
    clientsByCode[c.clientCode] = saved;
  }

  // 3. Seed 10 Predefined Works
  const predefinedWorksData = [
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

  const worksByCode: Record<string, { id: string; title: string; category: string }> = {};
  for (const w of predefinedWorksData) {
    const saved = await prisma.predefinedWork.upsert({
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
    worksByCode[w.code] = saved;
  }

  // Seed sample tasks idempotently by taskCode across all 7 firm team members
  const seedTasks = [
      // --- AA-01 PENDING CRITICAL ---
      {
        taskCode: 'TSK-201',
        clientCode: 'CL-101',
        workCode: 'PW-01',
        title: 'GSTR-1 Monthly Return Filing',
        category: 'GST',
        period: 'Nov 2026',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 2),
        assignedToId: aa01.id,
        assignedById: mgr01.id,
        latestRemark: 'B2B invoices verified against sales register; awaiting 2 credit notes from client.',
        remarks: [
          {
            authorId: mgr01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Allotted for November GSTR-1 statutory deadline. Prioritize export invoices.',
            createdAt: addDays(now, -3),
          },
          {
            authorId: aa01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Moved task stage to In Progress.',
            createdAt: addDays(now, -2),
          },
          {
            authorId: aa01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.REMARK,
            body: 'B2B invoices verified against sales register; awaiting 2 credit notes from client.',
            createdAt: addHours(now, -16),
          },
        ],
      },
      {
        taskCode: 'TSK-202',
        clientCode: 'CL-104',
        workCode: 'PW-02',
        title: 'GSTR-3B Monthly Summary & Tax Payment',
        category: 'GST',
        period: 'Nov 2026',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.STARTED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 4),
        assignedToId: aa01.id,
        assignedById: prn01.id,
        latestRemark: 'Received Tally backup; beginning outward liability computation.',
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Cross-check ineligible ITC under Sec 17(5) before generating challan.',
            createdAt: addDays(now, -2),
          },
          {
            authorId: aa01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Received Tally backup; beginning outward liability computation.',
            createdAt: addHours(now, -8),
          },
        ],
      },
      {
        taskCode: 'TSK-203',
        clientCode: 'CL-106',
        workCode: 'PW-07',
        title: 'Tax Audit Report Form 3CA/3CD',
        category: 'Audit',
        period: 'FY 2025-26',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 1),
        assignedToId: aa01.id,
        assignedById: prn01.id,
        latestRemark: 'Clause 34 & Clause 44 schedules finalized and ready for Principal submission.',
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Verify MSME 43B(h) disclosures thoroughly.',
            createdAt: addDays(now, -6),
          },
          {
            authorId: aa01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Started MSME ageing reconciliation and TDS disallowance working.',
            createdAt: addDays(now, -3),
          },
          {
            authorId: aa01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Clause 34 & Clause 44 schedules finalized and ready for Principal submission.',
            createdAt: addHours(now, -5),
          },
        ],
      },

      // --- AA-01 PENDING HIGH ---
      {
        taskCode: 'TSK-204',
        clientCode: 'CL-102',
        workCode: 'PW-03',
        title: 'GSTR-2B ITC Reconciliation',
        category: 'GST',
        period: 'Nov 2026',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 5),
        assignedToId: aa01.id,
        assignedById: mgr01.id,
        latestRemark: '3 supplier invoices missing in GSTR-2B; follow-up mail sent to Surya Agro accounts.',
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Downloaded JSON from GST portal and imported into recon sheet.',
            createdAt: addDays(now, -2),
          },
          {
            authorId: aa01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: '3 supplier invoices missing in GSTR-2B; follow-up mail sent to Surya Agro accounts.',
            createdAt: addHours(now, -12),
          },
        ],
      },
      {
        taskCode: 'TSK-205',
        clientCode: 'CL-103',
        workCode: 'PW-04',
        title: 'TDS Return Form 26Q (Quarterly)',
        category: 'TDS',
        period: 'Q3 FY26-27',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.STARTED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 7),
        assignedToId: aa01.id,
        assignedById: mgr01.id,
        latestRemark: 'Collected OLTAS challan CIN details for Oct & Nov deductions.',
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Collected OLTAS challan CIN details for Oct & Nov deductions.',
            createdAt: addDays(now, -1),
          },
        ],
      },
      {
        taskCode: 'TSK-206',
        clientCode: 'CL-107',
        workCode: 'PW-06',
        title: 'Income Tax Return (ITR-6 Corporate)',
        category: 'Income Tax',
        period: 'AY 2026-27',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 9),
        assignedToId: aa01.id,
        assignedById: prn01.id,
        latestRemark: 'Depreciation schedule as per IT Act vs Companies Act completed.',
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Depreciation schedule as per IT Act vs Companies Act completed.',
            createdAt: addDays(now, -1),
          },
        ],
      },

      // --- AA-01 PENDING REGULAR ---
      {
        taskCode: 'TSK-207',
        clientCode: 'CL-108',
        workCode: 'PW-08',
        title: 'Statutory Financial Audit Vouching',
        category: 'Audit',
        period: 'FY 2025-26',
        priority: TaskPriority.REGULAR,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.STARTED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 12),
        assignedToId: aa01.id,
        assignedById: mgr01.id,
        latestRemark: 'Sample selection of 40 purchase vouchers prepared for physical verification.',
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Sample selection of 40 purchase vouchers prepared for physical verification.',
            createdAt: addDays(now, -1),
          },
        ],
      },
      {
        taskCode: 'TSK-208',
        clientCode: 'CL-105',
        workCode: 'PW-10',
        title: 'Monthly Books Finalization & Bank Recon',
        category: 'Accounting',
        period: 'Nov 2026',
        priority: TaskPriority.REGULAR,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 10),
        assignedToId: aa01.id,
        assignedById: acc01.id,
        latestRemark: 'HDFC current account reconciled; awaiting CC statement from proprietor.',
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'HDFC current account reconciled; awaiting CC statement from proprietor.',
            createdAt: addHours(now, -20),
          },
        ],
      },
      {
        taskCode: 'TSK-209',
        clientCode: 'CL-101',
        workCode: 'PW-09',
        title: 'ROC Annual Filing (AOC-4 & MGT-7)',
        category: 'ROC',
        period: 'FY 2025-26',
        priority: TaskPriority.REGULAR,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.STARTED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 15),
        assignedToId: aa01.id,
        assignedById: mgr01.id,
        latestRemark: 'Board resolution draft shared with company secretary for sign-off.',
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Board resolution draft shared with company secretary for sign-off.',
            createdAt: addDays(now, -2),
          },
        ],
      },

      // --- AA-01 SUBMITTED ---
      {
        taskCode: 'TSK-210',
        clientCode: 'CL-102',
        workCode: 'PW-01',
        title: 'GSTR-1 Monthly Return Filing',
        category: 'GST',
        period: 'Nov 2026',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.SUBMITTED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.PENDING_PRINCIPAL,
        dueDate: addDays(now, 2),
        assignedToId: aa01.id,
        assignedById: prn01.id,
        approverId: prn01.id,
        latestRemark: 'Draft GSTR-1 JSON uploaded for final Principal review before OTP verification.',
        submissionNote: 'All 42 B2B & 3 HSN summaries reconciled with Tally books. Ready for OTP filing.',
        submittedAt: addHours(now, -10),
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.SUBMITTED,
            body: 'Submitted to CA Vikram Mehta (Principal): All 42 B2B & 3 HSN summaries reconciled with Tally books. Ready for OTP filing.',
            createdAt: addHours(now, -10),
          },
        ],
      },
      {
        taskCode: 'TSK-211',
        clientCode: 'CL-104',
        workCode: 'PW-05',
        title: 'TDS Return Form 24Q (Salary)',
        category: 'TDS',
        period: 'Q2 FY26-27',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.SUBMITTED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.PENDING_MANAGER,
        dueDate: addDays(now, 3),
        assignedToId: aa01.id,
        assignedById: mgr01.id,
        approverId: mgr01.id,
        latestRemark: 'CSI file validated via FVU 8.7 with zero warnings.',
        submissionNote: 'FVU validation passed cleanly. Form 27A PDF attached in shared folder.',
        submittedAt: addDays(now, -1),
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.SUBMITTED,
            body: 'Submitted to Rohan Kulkarni (Manager): FVU validation passed cleanly. Form 27A PDF attached in shared folder.',
            createdAt: addDays(now, -1),
          },
        ],
      },
      {
        taskCode: 'TSK-212',
        clientCode: 'CL-103',
        workCode: null,
        title: 'CMA Data & Projected Balance Sheet for CC Renewal',
        category: 'One-Time',
        period: 'FY 2026-27',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.SUBMITTED,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.REVISION_REQUESTED,
        dueDate: addDays(now, 4),
        assignedToId: aa01.id,
        assignedById: prn01.id,
        approverId: prn01.id,
        latestRemark: 'Revision requested: Update DSCR ratio sheet with revised term loan interest rate (9.25%).',
        submissionNote: 'Submitted initial 5-year CMA projection workbook.',
        submittedAt: addDays(now, -2),
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.SUBMITTED,
            body: 'Submitted initial 5-year CMA projection workbook.',
            createdAt: addDays(now, -2),
          },
          {
            authorId: prn01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.REVISION_REQUESTED,
            body: 'Update DSCR ratio sheet with revised term loan interest rate (9.25%) and resubmit.',
            createdAt: addDays(now, -1),
          },
        ],
      },

      // --- AA-01 COMPLETED (Current Month + Previous Month) ---
      {
        taskCode: 'TSK-213',
        clientCode: 'CL-101',
        workCode: 'PW-02',
        title: 'GSTR-3B Monthly Summary & Tax Payment',
        category: 'GST',
        period: 'Oct 2026',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: currentMonthDate(3),
        assignedToId: aa01.id,
        assignedById: prn01.id,
        approverId: prn01.id,
        latestRemark: 'Filed ARN AA271126008192B and saved acknowledgement in client vault.',
        submissionNote: 'Challan paid via NEFT and return verified via EVC.',
        submittedAt: currentMonthDate(2),
        completedAt: currentMonthDate(1),
        remarks: [
          {
            authorId: aa01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.SUBMITTED,
            body: 'Challan paid via NEFT and return verified via EVC.',
            createdAt: currentMonthDate(2),
          },
          {
            authorId: prn01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'Approved and filed. ARN archived.',
            createdAt: currentMonthDate(1),
          },
        ],
      },
      {
        taskCode: 'TSK-214',
        clientCode: 'CL-106',
        workCode: 'PW-10',
        title: 'Monthly Books Finalization & Bank Recon',
        category: 'Accounting',
        period: 'Oct 2026',
        priority: TaskPriority.REGULAR,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: currentMonthDate(4),
        assignedToId: aa01.id,
        assignedById: mgr01.id,
        approverId: mgr01.id,
        latestRemark: 'All 4 bank accounts reconciled with zero unadjusted entries.',
        submissionNote: 'Monthly trial balance & MIS pack finalized.',
        submittedAt: currentMonthDate(3),
        completedAt: currentMonthDate(2),
        remarks: [
          {
            authorId: mgr01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'MIS pack reviewed and approved.',
            createdAt: currentMonthDate(2),
          },
        ],
      },
      {
        taskCode: 'TSK-215',
        clientCode: 'CL-105',
        workCode: 'PW-04',
        title: 'TDS Return Form 26Q (Quarterly)',
        category: 'TDS',
        period: 'Q2 FY26-27',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: previousMonthDate(15),
        assignedToId: aa01.id,
        assignedById: mgr01.id,
        approverId: mgr01.id,
        latestRemark: 'Form 16A certificates generated from TRACES.',
        submissionNote: '26Q filed with token no. 88901234.',
        submittedAt: previousMonthDate(14),
        completedAt: previousMonthDate(15),
        remarks: [
          {
            authorId: mgr01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'TRACES acknowledgement verified.',
            createdAt: previousMonthDate(15),
          },
        ],
      },

      // --- ACC-01 SAMPLE TASKS (for Accountant Login Verification) ---
      {
        taskCode: 'TSK-216',
        clientCode: 'CL-104',
        workCode: 'PW-10',
        title: 'Monthly Books Finalization & Bank Recon',
        category: 'Accounting',
        period: 'Nov 2026',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 2),
        assignedToId: acc01.id,
        assignedById: prn01.id,
        latestRemark: 'Payroll journal entries posted; verifying foreign remittance forex gain/loss.',
        remarks: [
          {
            authorId: acc01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Payroll journal entries posted; verifying foreign remittance forex gain/loss.',
            createdAt: addHours(now, -9),
          },
        ],
      },
      {
        taskCode: 'TSK-217',
        clientCode: 'CL-107',
        workCode: 'PW-03',
        title: 'GSTR-2B ITC Reconciliation',
        category: 'GST',
        period: 'Nov 2026',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.STARTED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 6),
        assignedToId: acc01.id,
        assignedById: mgr01.id,
        latestRemark: 'Purchase register exported from Zoho Books.',
        remarks: [
          {
            authorId: acc01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Purchase register exported from Zoho Books.',
            createdAt: addDays(now, -1),
          },
        ],
      },
      {
        taskCode: 'TSK-218',
        clientCode: 'CL-108',
        workCode: 'PW-02',
        title: 'GSTR-3B Monthly Summary & Tax Payment',
        category: 'GST',
        period: 'Oct 2026',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: currentMonthDate(3),
        assignedToId: acc01.id,
        assignedById: prn01.id,
        approverId: prn01.id,
        latestRemark: 'Filed and challan receipt uploaded.',
        submissionNote: 'Verified RCM liability on GTA services.',
        submittedAt: currentMonthDate(3),
        completedAt: currentMonthDate(2),
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'Approved by Principal.',
            createdAt: currentMonthDate(2),
          },
        ],
      },

      // --- PRN-01 (Principal's Personal Tasks) ---
      {
        taskCode: 'TSK-219',
        clientCode: 'CL-101',
        workCode: null,
        title: 'Statutory Audit Sign-off & Management Letter Review',
        category: 'Audit',
        period: 'FY 2025-26',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 2),
        assignedToId: prn01.id,
        assignedById: prn01.id,
        latestRemark: 'Reviewing CARO 2020 inventory variance disclosures prior to board meeting.',
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Audit working paper binder received from Rohan.',
            createdAt: addDays(now, -2),
          },
          {
            authorId: prn01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Reviewing CARO 2020 inventory variance disclosures prior to board meeting.',
            createdAt: addHours(now, -6),
          },
        ],
      },
      {
        taskCode: 'TSK-220',
        clientCode: 'CL-106',
        workCode: null,
        title: 'FEMA ODI Compliance & Valuation Review',
        category: 'One-Time',
        period: 'Q3 FY26-27',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.STARTED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 5),
        assignedToId: prn01.id,
        assignedById: prn01.id,
        latestRemark: 'Awaiting merchant banker valuation report for Singapore subsidiary.',
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Awaiting merchant banker valuation report for Singapore subsidiary.',
            createdAt: addDays(now, -1),
          },
        ],
      },
      {
        taskCode: 'TSK-221',
        clientCode: 'CL-104',
        workCode: 'PW-06',
        title: 'Income Tax Assessment Scrutiny Hearing Prep (Sec 143(3))',
        category: 'Income Tax',
        period: 'AY 2024-25',
        priority: TaskPriority.REGULAR,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 10),
        assignedToId: prn01.id,
        assignedById: prn01.id,
        latestRemark: 'Drafting written submission on R&D expenditure allowability u/s 35.',
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Drafting written submission on R&D expenditure allowability u/s 35.',
            createdAt: addHours(now, -12),
          },
        ],
      },
      {
        taskCode: 'TSK-222',
        clientCode: 'CL-102',
        workCode: null,
        title: 'Partner Capital Restructuring Advisory Memo',
        category: 'One-Time',
        period: 'FY 2026-27',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: currentMonthDate(4),
        assignedToId: prn01.id,
        assignedById: prn01.id,
        approverId: prn01.id,
        latestRemark: 'Final supplementary LLP deed advisory issued to partners.',
        submittedAt: currentMonthDate(2),
        completedAt: currentMonthDate(2),
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'Signed and dispatched to client.',
            createdAt: currentMonthDate(2),
          },
        ],
      },

      // --- MGR-01 (Manager) ---
      {
        taskCode: 'TSK-223',
        clientCode: 'CL-104',
        workCode: 'PW-07',
        title: 'Tax Audit Report Form 3CA/3CD',
        category: 'Audit',
        period: 'FY 2025-26',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 3),
        assignedToId: mgr01.id,
        assignedById: prn01.id,
        latestRemark: 'Final review of Clause 21(b) TDS disallowances in progress.',
        remarks: [
          {
            authorId: mgr01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Final review of Clause 21(b) TDS disallowances in progress.',
            createdAt: addHours(now, -14),
          },
        ],
      },
      {
        taskCode: 'TSK-224',
        clientCode: 'CL-107',
        workCode: 'PW-09',
        title: 'ROC Annual Filing (AOC-4 & MGT-7)',
        category: 'ROC',
        period: 'FY 2025-26',
        priority: TaskPriority.REGULAR,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: currentMonthDate(5),
        assignedToId: mgr01.id,
        assignedById: prn01.id,
        approverId: prn01.id,
        latestRemark: 'Form 11 and Form 8 MCA SRN approved.',
        submittedAt: currentMonthDate(4),
        completedAt: currentMonthDate(3),
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'MCA filing SRN archived.',
            createdAt: currentMonthDate(3),
          },
        ],
      },

      // --- SA-01 (Senior Article) ---
      {
        taskCode: 'TSK-225',
        clientCode: 'CL-101',
        workCode: 'PW-07',
        title: 'Tax Audit Report Form 3CA/3CD',
        category: 'Audit',
        period: 'FY 2025-26',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 1),
        assignedToId: sa01.id,
        assignedById: prn01.id,
        latestRemark: 'Fixed asset register and Clause 18 depreciation schedule checked.',
        remarks: [
          {
            authorId: sa01.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Fixed asset register and Clause 18 depreciation schedule checked.',
            createdAt: addHours(now, -7),
          },
        ],
      },
      {
        taskCode: 'TSK-226',
        clientCode: 'CL-106',
        workCode: 'PW-06',
        title: 'Income Tax Return (ITR-6 Corporate)',
        category: 'Income Tax',
        period: 'AY 2026-27',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.STARTED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 8),
        assignedToId: sa01.id,
        assignedById: mgr01.id,
        latestRemark: 'AIS/TIS reconciliation started for interest & TDS credits.',
        remarks: [
          {
            authorId: sa01.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'AIS/TIS reconciliation started for interest & TDS credits.',
            createdAt: addDays(now, -1),
          },
        ],
      },
      {
        taskCode: 'TSK-227',
        clientCode: 'CL-103',
        workCode: 'PW-01',
        title: 'GSTR-1 Monthly Return Filing',
        category: 'GST',
        period: 'Oct 2026',
        priority: TaskPriority.CRITICAL,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: currentMonthDate(4),
        assignedToId: sa01.id,
        assignedById: mgr01.id,
        approverId: prn01.id,
        latestRemark: 'Filed on GST portal with zero HSN mismatches.',
        submittedAt: currentMonthDate(4),
        completedAt: currentMonthDate(3),
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'Approved after summary check.',
            createdAt: currentMonthDate(3),
          },
        ],
      },

      // --- AA-02 (Article Assistant 2) ---
      {
        taskCode: 'TSK-228',
        clientCode: 'CL-105',
        workCode: 'PW-01',
        title: 'GSTR-1 Monthly Return Filing',
        category: 'GST',
        period: 'Nov 2026',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.STARTED,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 4),
        assignedToId: aa02.id,
        assignedById: mgr01.id,
        latestRemark: 'Collecting B2C state-wise sales summary from proprietor.',
        remarks: [
          {
            authorId: aa02.id,
            stage: WorkStage.STARTED,
            eventType: RemarkEventType.REMARK,
            body: 'Collecting B2C state-wise sales summary from proprietor.',
            createdAt: addHours(now, -10),
          },
        ],
      },
      {
        taskCode: 'TSK-229',
        clientCode: 'CL-107',
        workCode: 'PW-08',
        title: 'Statutory Financial Audit Vouching',
        category: 'Audit',
        period: 'FY 2025-26',
        priority: TaskPriority.REGULAR,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: currentMonthDate(5),
        assignedToId: aa02.id,
        assignedById: mgr01.id,
        approverId: mgr01.id,
        latestRemark: 'Expense vouching & ledger scrutiny sheet signed off.',
        submittedAt: currentMonthDate(4),
        completedAt: currentMonthDate(3),
        remarks: [
          {
            authorId: mgr01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'Vouching working papers approved.',
            createdAt: currentMonthDate(3),
          },
        ],
      },

      // --- ACC-02 (Accountant 2) ---
      {
        taskCode: 'TSK-230',
        clientCode: 'CL-102',
        workCode: 'PW-10',
        title: 'Monthly Books Finalization & Bank Recon',
        category: 'Accounting',
        period: 'Nov 2026',
        priority: TaskPriority.HIGH,
        workflowStatus: TaskWorkflowStatus.PENDING,
        workStage: WorkStage.IN_PROGRESS,
        approvalStatus: ApprovalStatus.NONE,
        dueDate: addDays(now, 5),
        assignedToId: acc02.id,
        assignedById: mgr01.id,
        latestRemark: 'Cold storage electricity accruals and mandi cess entries posted.',
        remarks: [
          {
            authorId: acc02.id,
            stage: WorkStage.IN_PROGRESS,
            eventType: RemarkEventType.STATUS_CHANGE,
            body: 'Cold storage electricity accruals and mandi cess entries posted.',
            createdAt: addHours(now, -11),
          },
        ],
      },
      {
        taskCode: 'TSK-231',
        clientCode: 'CL-108',
        workCode: 'PW-04',
        title: 'TDS Return Form 26Q (Quarterly)',
        category: 'TDS',
        period: 'Q2 FY26-27',
        priority: TaskPriority.REGULAR,
        workflowStatus: TaskWorkflowStatus.COMPLETED,
        workStage: WorkStage.COMPLETED,
        approvalStatus: ApprovalStatus.APPROVED,
        dueDate: currentMonthDate(6),
        assignedToId: acc02.id,
        assignedById: mgr01.id,
        approverId: prn01.id,
        latestRemark: '26Q filed with TRACES token and Form 16A dispatched.',
        submittedAt: currentMonthDate(5),
        completedAt: currentMonthDate(4),
        remarks: [
          {
            authorId: prn01.id,
            stage: WorkStage.COMPLETED,
            eventType: RemarkEventType.APPROVED,
            body: 'TRACES acknowledgement checked.',
            createdAt: currentMonthDate(4),
          },
        ],
      },
    ];

    for (const t of seedTasks) {
      const existingTask = await prisma.task.findUnique({
        where: { taskCode: t.taskCode },
        select: { id: true },
      });
      if (existingTask) continue;

      const client = clientsByCode[t.clientCode]!;
      const predefinedWork = t.workCode ? worksByCode[t.workCode]! : null;
      await prisma.task.create({
        data: {
          taskCode: t.taskCode,
          clientId: client.id,
          predefinedWorkId: predefinedWork ? predefinedWork.id : null,
          title: t.title,
          category: t.category,
          period: t.period,
          priority: t.priority,
          workflowStatus: t.workflowStatus,
          workStage: t.workStage,
          approvalStatus: t.approvalStatus,
          dueDate: t.dueDate,
          assignedToId: t.assignedToId,
          assignedById: t.assignedById,
          approverId: t.approverId ?? null,
          latestRemark: t.latestRemark,
          submissionNote: t.submissionNote ?? null,
          submittedAt: t.submittedAt ?? null,
          completedAt: t.completedAt ?? null,
          remarkTrail: {
            create: t.remarks.map((r) => ({
              authorId: r.authorId,
              workStageSnapshot: r.stage,
              eventType: r.eventType,
              body: r.body,
              createdAt: r.createdAt,
            })),
          },
        },
      });
    }

  // 4. Seed Reminders if empty (plus Principal reminders if missing)
  const existingReminders = await prisma.reminder.count();
  if (existingReminders === 0) {
    await prisma.reminder.createMany({
      data: [
        {
          userId: aa01.id,
          text: 'Follow up with Apex Precision for 2 pending credit notes',
          dueLabel: 'Today, 4:00 PM',
          dueAt: addHours(now, 3),
          isDone: false,
        },
        {
          userId: aa01.id,
          text: 'Download updated Form 26AS & AIS for GreenLeaf Organics',
          dueLabel: 'Tomorrow, 11:00 AM',
          dueAt: addDays(now, 1),
          isDone: false,
        },
        {
          userId: aa01.id,
          text: 'Verify DSC token validity for BlueWave Tax Audit upload',
          dueLabel: 'Completed',
          dueAt: addDays(now, -1),
          isDone: true,
        },
        {
          userId: acc01.id,
          text: 'Send forex variance working to CA Vikram Mehta',
          dueLabel: 'Today, 5:30 PM',
          dueAt: addHours(now, 4),
          isDone: false,
        },
      ],
    });
  }

  if ((await prisma.reminder.count({ where: { userId: prn01.id } })) === 0) {
    await prisma.reminder.createMany({
      data: [
        {
          userId: prn01.id,
          text: 'Sign UDIN for BlueWave Logistics Tax Audit Form 3CA/3CD',
          dueLabel: 'Today, 6:00 PM',
          dueAt: addHours(now, 4),
          isDone: false,
        },
        {
          userId: prn01.id,
          text: 'Review Verma MedTech Sec 143(3) written submission draft',
          dueLabel: 'Tomorrow, 10:30 AM',
          dueAt: addDays(now, 1),
          isDone: false,
        },
      ],
    });
  }

  // 5. Seed Notes if empty (plus Principal notes if missing)
  const existingNotes = await prisma.note.count();
  if (existingNotes === 0) {
    await prisma.note.createMany({
      data: [
        {
          userId: aa01.id,
          title: 'GST ITC Sec 17(5) Checkpoints',
          body: 'Verify motor vehicle repair bills and staff welfare catering invoices before finalizing Verma MedTech GSTR-3B.',
        },
        {
          userId: aa01.id,
          title: 'Mehta Textiles CMA Revision',
          body: 'Bank requested 9.25% interest rate assumption on Term Loan II and updated inventory holding days (45 days).',
        },
        {
          userId: acc01.id,
          title: 'Month-End Closing Checklist',
          body: 'Ensure TDS payable ledgers tie out with Challan 281 receipts across all Pvt. Ltd. retainers.',
        },
      ],
    });
  }

  if ((await prisma.note.count({ where: { userId: prn01.id } })) === 0) {
    await prisma.note.createMany({
      data: [
        {
          userId: prn01.id,
          title: 'Partner Review — December Statutory Calendar',
          body: 'GSTR-1 due 11th, GSTR-3B due 20th, Advance Tax Q3 installment due 15th December. Prioritize Apex & Surya Agro.',
        },
        {
          userId: prn01.id,
          title: 'Peer Review File Checklist',
          body: 'Ensure SA 230 audit documentation sign-offs and engagement letters are filed for all Pvt. Ltd. statutory audits.',
        },
      ],
    });
  }

  // 6. Seed Messages & Replies if empty (plus Principal messages if missing)
  const existingMessages = await prisma.message.count();
  if (existingMessages === 0) {
    const msg1 = await prisma.message.create({
      data: {
        senderId: prn01.id,
        recipientId: aa01.id,
        subject: 'Priority: BlueWave Logistics 3CD Clause 44 Sign-off',
        body: 'Aarav, please double-check the GST-registered vs unregistered supplier breakup under Clause 44 for BlueWave Logistics and submit for review by tomorrow morning.',
        isRead: false,
        createdAt: addHours(now, -4),
        replies: {
          create: [
            {
              senderId: prn01.id,
              body: 'Also attach the MSME vendor confirmation tracker in the working paper folder.',
              createdAt: addHours(now, -3),
            },
          ],
        },
      },
    });

    await prisma.message.create({
      data: {
        senderId: mgr01.id,
        recipientId: aa01.id,
        subject: 'Surya Agro GSTR-2B Mismatch Follow-up',
        body: 'Let me know once Surya Agro shares the missing tax invoices from their transporter vendor so we can clear the ITC hold.',
        isRead: false,
        createdAt: addHours(now, -14),
      },
    });

    await prisma.message.create({
      data: {
        senderId: acc01.id,
        recipientId: aa01.id,
        subject: 'Kiran Electricals HDFC Bank Statement Shared',
        body: 'Uploaded the Q3 PDF statement to the shared drive. Please match the NEFT receipts before closing November books.',
        isRead: true,
        readAt: addDays(now, -1),
        createdAt: addDays(now, -2),
        replies: {
          create: [
            {
              senderId: aa01.id,
              body: 'Received, Priya! HDFC current account entries are reconciled.',
              createdAt: addDays(now, -1),
            },
          ],
        },
      },
    });

    await prisma.message.create({
      data: {
        senderId: prn01.id,
        recipientId: acc01.id,
        subject: 'Verma MedTech Payroll & Forex Entries',
        body: 'Priya, please prioritize the October-November forex revaluation entries before tomorrow evening review.',
        isRead: false,
        createdAt: addHours(now, -5),
      },
    });

    void msg1;
  }

  if ((await prisma.message.count({ where: { recipientId: prn01.id } })) === 0) {
    await prisma.message.create({
      data: {
        senderId: mgr01.id,
        recipientId: prn01.id,
        subject: 'Verma MedTech 3CD Clause 21(b) Ready for Partner View',
        body: 'Sir, we compiled all TDS disallowance calculations for Verma MedTech. Requesting your review before final UDIN generation.',
        isRead: false,
        createdAt: addHours(now, -2),
      },
    });

    await prisma.message.create({
      data: {
        senderId: sa01.id,
        recipientId: prn01.id,
        subject: 'Apex Precision Fixed Asset Register Updated',
        body: 'Completed Clause 18 depreciation schedule reconciliation with Tally ledger balances.',
        isRead: false,
        createdAt: addHours(now, -6),
      },
    });
  }

  console.log('CA Practice Desk database seeded successfully.');
  console.log(`Demo Staff Logins (Password: ${demoPassword}):`);
  console.log('  PRN-01 (Principal)         - CA Vikram Mehta');
  console.log('  MGR-01 (Manager)           - Rohan Kulkarni');
  console.log('  SA-01  (Senior Article)    - Siddharth Joshi');
  console.log('  AA-01  (Article Assistant) - Aarav Sharma');
  console.log('  AA-02  (Article Assistant) - Neha Deshmukh');
  console.log('  ACC-01 (Accountant)        - Priya Nair');
  console.log('  ACC-02 (Accountant)        - Karan Verma');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
