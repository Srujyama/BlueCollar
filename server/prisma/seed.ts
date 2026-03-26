import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clean existing data
  await prisma.agentAction.deleteMany();
  await prisma.agentMessage.deleteMany();
  await prisma.agentConversation.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.payAppLine.deleteMany();
  await prisma.payApplication.deleteMany();
  await prisma.changeOrder.deleteMany();
  await prisma.complianceDocument.deleteMany();
  await prisma.lienWaiver.deleteMany();
  await prisma.receivable.deleteMany();
  await prisma.scheduleOfValueLine.deleteMany();
  await prisma.integration.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
  await prisma.company.deleteMany();

  // ─── Company ───
  const company = await prisma.company.create({
    data: {
      name: 'Apex Concrete LLC',
      address: '4200 Industrial Blvd',
      city: 'Austin',
      state: 'TX',
      zip: '78745',
      phone: '(512) 555-0142',
      email: 'office@apexconcrete.com',
      primaryTrade: 'concrete',
      employeeCount: 42,
    },
  });

  // ─── Users ───
  const passwordHash = await bcrypt.hash('password123', 12);

  const owner = await prisma.user.create({
    data: {
      email: 'jim@apexconcrete.com',
      passwordHash,
      firstName: 'Jim',
      lastName: 'Rodriguez',
      role: 'OWNER',
      companyId: company.id,
    },
  });

  await prisma.user.createMany({
    data: [
      { email: 'sarah@apexconcrete.com', passwordHash, firstName: 'Sarah', lastName: 'Rodriguez', role: 'ADMIN', companyId: company.id },
      { email: 'mike@apexconcrete.com', passwordHash, firstName: 'Mike', lastName: 'Torres', role: 'FIELD', companyId: company.id },
      { email: 'carlos@apexconcrete.com', passwordHash, firstName: 'Carlos', lastName: 'Vega', role: 'FIELD', companyId: company.id },
    ],
  });

  // ─── Projects ───
  const proj1 = await prisma.project.create({
    data: {
      companyId: company.id,
      name: 'Meridian Office Tower - Structural Concrete',
      gcName: 'Turner Construction',
      gcContact: 'Dave Reynolds',
      trade: 'concrete',
      status: 'ACTIVE',
      contractAmount: 2_450_000,
      billedToDate: 1_715_000,
      retainageHeld: 171_500,
      retainagePercent: 10,
      startDate: new Date('2025-03-15'),
      expectedEnd: new Date('2026-08-30'),
      address: '1400 Meridian Blvd, Austin, TX',
      projectNumber: 'TC-2025-0142',
    },
  });

  const proj2 = await prisma.project.create({
    data: {
      companyId: company.id,
      name: 'Westfield Distribution Center - Slab on Grade',
      gcName: 'Hensel Phelps',
      gcContact: 'Maria Santos',
      trade: 'concrete',
      status: 'ACTIVE',
      contractAmount: 890_000,
      billedToDate: 534_000,
      retainageHeld: 53_400,
      retainagePercent: 10,
      startDate: new Date('2025-06-01'),
      expectedEnd: new Date('2026-04-15'),
      address: '8900 Commerce Dr, San Marcos, TX',
      projectNumber: 'HP-2025-0067',
    },
  });

  const proj3 = await prisma.project.create({
    data: {
      companyId: company.id,
      name: 'Central High School Renovation - Demolition',
      gcName: 'Skanska USA',
      gcContact: 'Tom Franklin',
      trade: 'demolition',
      status: 'ACTIVE',
      contractAmount: 420_000,
      billedToDate: 378_000,
      retainageHeld: 37_800,
      retainagePercent: 10,
      startDate: new Date('2025-09-01'),
      expectedEnd: new Date('2026-02-28'),
      address: '200 School St, Round Rock, TX',
      projectNumber: 'SK-2025-0891',
    },
  });

  const proj4 = await prisma.project.create({
    data: {
      companyId: company.id,
      name: 'Lakeline Medical Plaza - Drywall & Framing',
      gcName: 'DPR Construction',
      gcContact: 'Jennifer Wu',
      trade: 'drywall',
      status: 'ACTIVE',
      contractAmount: 1_180_000,
      billedToDate: 354_000,
      retainageHeld: 35_400,
      retainagePercent: 10,
      startDate: new Date('2025-11-15'),
      expectedEnd: new Date('2026-09-30'),
      address: '5600 Lakeline Blvd, Cedar Park, TX',
      projectNumber: 'DPR-2025-0334',
    },
  });

  const proj5 = await prisma.project.create({
    data: {
      companyId: company.id,
      name: 'Airport Cargo Facility - Paving & Concrete',
      gcName: 'McCarthy Building Companies',
      gcContact: 'Rick Hernandez',
      trade: 'paving',
      status: 'ON_HOLD',
      contractAmount: 3_200_000,
      billedToDate: 640_000,
      retainageHeld: 64_000,
      retainagePercent: 10,
      startDate: new Date('2025-08-01'),
      expectedEnd: new Date('2027-03-31'),
      address: 'ABIA Cargo Zone, Austin, TX',
      projectNumber: 'MC-2025-0215',
    },
  });

  // ─── Schedule of Values (Proj 1) ───
  const sov1 = await prisma.scheduleOfValueLine.createMany({
    data: [
      { projectId: proj1.id, itemNumber: '01', description: 'Mobilization & Site Prep', scheduledValue: 125_000, previouslyBilled: 125_000, percentComplete: 100, retainage: 12_500 },
      { projectId: proj1.id, itemNumber: '02', description: 'Foundation - Mat Slab', scheduledValue: 480_000, previouslyBilled: 480_000, percentComplete: 100, retainage: 48_000 },
      { projectId: proj1.id, itemNumber: '03', description: 'Foundation - Grade Beams', scheduledValue: 320_000, previouslyBilled: 320_000, percentComplete: 100, retainage: 32_000 },
      { projectId: proj1.id, itemNumber: '04', description: 'Elevated Slabs - Floors 1-5', scheduledValue: 650_000, previouslyBilled: 455_000, currentBilled: 97_500, percentComplete: 85, retainage: 55_250 },
      { projectId: proj1.id, itemNumber: '05', description: 'Elevated Slabs - Floors 6-10', scheduledValue: 650_000, previouslyBilled: 195_000, currentBilled: 130_000, storedMaterial: 25_000, percentComplete: 55, retainage: 35_000 },
      { projectId: proj1.id, itemNumber: '06', description: 'Columns & Shear Walls', scheduledValue: 225_000, previouslyBilled: 140_000, currentBilled: 45_000, percentComplete: 82, retainage: 18_500 },
    ],
  });

  // SOV for other projects
  await prisma.scheduleOfValueLine.createMany({
    data: [
      { projectId: proj2.id, itemNumber: '01', description: 'Mobilization', scheduledValue: 45_000, previouslyBilled: 45_000, percentComplete: 100, retainage: 4_500 },
      { projectId: proj2.id, itemNumber: '02', description: 'Subgrade Prep & Vapor Barrier', scheduledValue: 120_000, previouslyBilled: 120_000, percentComplete: 100, retainage: 12_000 },
      { projectId: proj2.id, itemNumber: '03', description: 'Slab on Grade - Phase 1 (50K SF)', scheduledValue: 310_000, previouslyBilled: 310_000, percentComplete: 100, retainage: 31_000 },
      { projectId: proj2.id, itemNumber: '04', description: 'Slab on Grade - Phase 2 (50K SF)', scheduledValue: 310_000, previouslyBilled: 59_000, currentBilled: 155_000, percentComplete: 69, retainage: 21_400 },
      { projectId: proj2.id, itemNumber: '05', description: 'Dock Leveler Pits & Trenches', scheduledValue: 105_000, storedMaterial: 15_000, percentComplete: 14, retainage: 1_500 },
    ],
  });

  await prisma.scheduleOfValueLine.createMany({
    data: [
      { projectId: proj3.id, itemNumber: '01', description: 'Mobilization & Abatement Monitoring', scheduledValue: 35_000, previouslyBilled: 35_000, percentComplete: 100, retainage: 3_500 },
      { projectId: proj3.id, itemNumber: '02', description: 'Interior Selective Demo - Building A', scheduledValue: 145_000, previouslyBilled: 145_000, percentComplete: 100, retainage: 14_500 },
      { projectId: proj3.id, itemNumber: '03', description: 'Interior Selective Demo - Building B', scheduledValue: 145_000, previouslyBilled: 130_500, currentBilled: 14_500, percentComplete: 100, retainage: 14_500 },
      { projectId: proj3.id, itemNumber: '04', description: 'Exterior Demo & Hauling', scheduledValue: 95_000, previouslyBilled: 67_500, currentBilled: 19_000, percentComplete: 91, retainage: 8_650 },
    ],
  });

  // ─── Change Orders ───
  await prisma.changeOrder.createMany({
    data: [
      { projectId: proj1.id, coNumber: 4, title: 'Additional shear wall on 8th floor', description: 'Structural engineer revised drawings to add a shear wall on the 8th floor east wing.', source: 'VOICE_MEMO', fieldNote: 'Foreman Mike called from site - engineer wants another shear wall on 8, east side. About 200 square feet.', requestedBy: 'Mike Torres (Foreman)', amount: 47_500, unitRate: 237.5, quantity: 200, unit: 'SF', status: 'PENDING_APPROVAL', dateCreated: new Date('2026-03-18'), aiDrafted: true, aiPricedAmount: 47_500 },
      { projectId: proj1.id, coNumber: 5, title: 'Extended cure time - cold weather protocol', description: 'Unexpected cold front requires heated blankets and extended cure time for 7th floor slab.', source: 'TEXT', fieldNote: 'Cold snap coming Wed-Fri. Need heated blankets on the 7th floor pour.', requestedBy: 'Mike Torres (Foreman)', amount: 12_800, status: 'FIELD_CAPTURED', dateCreated: new Date('2026-03-22'), aiDrafted: true, aiPricedAmount: 12_800 },
      { projectId: proj2.id, coNumber: 1, title: 'Additional trench drain - loading dock', description: 'Owner requested an additional 80 LF trench drain at the south loading dock area.', source: 'EMAIL', requestedBy: 'Maria Santos (GC PM)', amount: 18_400, unitRate: 230, quantity: 80, unit: 'LF', status: 'APPROVED', dateCreated: new Date('2026-02-10'), dateApproved: new Date('2026-02-18'), aiDrafted: false },
      { projectId: proj4.id, coNumber: 2, title: 'Extra 200 LF framing - 3rd floor corridor', description: 'GC verbally requested additional 200 linear feet of metal framing in the 3rd floor east corridor.', source: 'VOICE_MEMO', fieldNote: 'Hey Bobby, just got told by Jennifer we need an extra 200 linear feet of framing on the 3rd floor.', requestedBy: 'Carlos Vega (Foreman)', amount: 15_800, unitRate: 79, quantity: 200, unit: 'LF', status: 'DRAFT', dateCreated: new Date('2026-03-20'), aiDrafted: true, aiPricedAmount: 15_800 },
      { projectId: proj3.id, coNumber: 3, title: 'Unforeseen asbestos abatement - Gym B', description: 'Discovered additional ACM in Gym B ceiling tiles not identified in original survey.', source: 'MANUAL', requestedBy: 'Tom Franklin (GC PM)', amount: 18_500, status: 'INCORPORATED', dateCreated: new Date('2026-01-08'), dateApproved: new Date('2026-01-15'), aiDrafted: false },
    ],
  });

  // ─── Compliance Documents ───
  await prisma.complianceDocument.createMany({
    data: [
      { companyId: company.id, type: 'COI', label: 'General Liability Insurance - Certificate of Insurance', expirationDate: new Date('2026-04-15'), status: 'EXPIRING_SOON', lastUpdated: new Date('2025-04-15'), lastSubmitted: new Date('2025-04-16'), fileName: 'GL_COI_2025-2026.pdf', autoRenew: true, requiredBy: ['Turner Construction', 'Hensel Phelps', 'Skanska USA', 'DPR Construction', 'McCarthy Building Companies'] },
      { companyId: company.id, type: 'COI', label: "Workers' Compensation Insurance - COI", expirationDate: new Date('2026-07-01'), status: 'CURRENT', lastUpdated: new Date('2025-07-01'), fileName: 'WC_COI_2025-2026.pdf', autoRenew: true, requiredBy: ['Turner Construction', 'Hensel Phelps', 'Skanska USA', 'DPR Construction', 'McCarthy Building Companies'] },
      { companyId: company.id, type: 'EMR_LETTER', label: 'Experience Modification Rate (EMR) Letter', expirationDate: new Date('2026-07-01'), status: 'CURRENT', lastUpdated: new Date('2025-07-15'), fileName: 'EMR_Letter_2025.pdf', autoRenew: false, requiredBy: ['Turner Construction', 'Skanska USA', 'McCarthy Building Companies'] },
      { companyId: company.id, type: 'OSHA_300', label: 'OSHA 300 Log - Annual Summary', expirationDate: new Date('2027-02-01'), status: 'CURRENT', lastUpdated: new Date('2026-02-01'), fileName: 'OSHA_300_2025.pdf', autoRenew: false, requiredBy: ['Turner Construction', 'Hensel Phelps', 'Skanska USA'] },
      { companyId: company.id, type: 'W9', label: 'W-9 Form', status: 'CURRENT', lastUpdated: new Date('2025-01-10'), fileName: 'W9_2025.pdf', autoRenew: false, requiredBy: ['Turner Construction', 'Hensel Phelps', 'Skanska USA', 'DPR Construction', 'McCarthy Building Companies'] },
      { companyId: company.id, type: 'LICENSE', label: 'Texas Contractor License', expirationDate: new Date('2026-03-31'), status: 'EXPIRING_SOON', lastUpdated: new Date('2024-04-01'), fileName: 'TX_License_2024.pdf', autoRenew: false, requiredBy: ['Turner Construction', 'Hensel Phelps', 'Skanska USA', 'DPR Construction', 'McCarthy Building Companies'] },
      { companyId: company.id, type: 'BOND', label: 'Performance & Payment Bond - Meridian Office Tower', projectId: proj1.id, expirationDate: new Date('2026-08-30'), status: 'CURRENT', lastUpdated: new Date('2025-03-15'), fileName: 'Bond_Meridian_2025.pdf', autoRenew: false, requiredBy: ['Turner Construction'] },
    ],
  });

  // ─── Lien Waivers ───
  await prisma.lienWaiver.createMany({
    data: [
      { projectId: proj1.id, gcName: 'Turner Construction', type: 'CONDITIONAL_PROGRESS', status: 'PENDING', paymentAmount: 272_500, throughDate: new Date('2026-02-28'), requestedDate: new Date('2026-03-05'), payAppNumber: 7, tier: 'SUB', entityName: 'Apex Concrete LLC' },
      { projectId: proj1.id, gcName: 'Turner Construction', type: 'UNCONDITIONAL_PROGRESS', status: 'EXECUTED', paymentAmount: 245_000, throughDate: new Date('2026-01-31'), requestedDate: new Date('2026-02-05'), receivedDate: new Date('2026-02-12'), payAppNumber: 6, tier: 'SUB', entityName: 'Apex Concrete LLC' },
      { projectId: proj2.id, gcName: 'Hensel Phelps', type: 'CONDITIONAL_PROGRESS', status: 'SENT', paymentAmount: 155_000, throughDate: new Date('2026-02-28'), requestedDate: new Date('2026-03-03'), payAppNumber: 4, tier: 'SUB', entityName: 'Apex Concrete LLC' },
      { projectId: proj3.id, gcName: 'Skanska USA', type: 'CONDITIONAL_PROGRESS', status: 'OVERDUE', paymentAmount: 33_500, throughDate: new Date('2026-02-28'), requestedDate: new Date('2026-03-02'), payAppNumber: 5, tier: 'SUB', entityName: 'Apex Concrete LLC' },
      { projectId: proj1.id, gcName: 'Turner Construction', type: 'CONDITIONAL_PROGRESS', status: 'OVERDUE', paymentAmount: 8_200, throughDate: new Date('2026-02-28'), requestedDate: new Date('2026-03-05'), payAppNumber: 7, tier: 'SUPPLIER', entityName: 'Vulcan Materials Co.' },
    ],
  });

  // ─── Receivables ───
  await prisma.receivable.createMany({
    data: [
      { projectId: proj1.id, gcName: 'Turner Construction', invoiceNumber: 'INV-2026-0042', invoiceDate: new Date('2026-02-05'), dueDate: new Date('2026-03-07'), amount: 245_000, paidAmount: 0, balance: 245_000, daysPastDue: 18, paymentRisk: 'MEDIUM', lastChaseDate: new Date('2026-03-15'), chaseCount: 1, notes: 'Turner PM says check is in processing.' },
      { projectId: proj3.id, gcName: 'Skanska USA', invoiceNumber: 'INV-2026-0038', invoiceDate: new Date('2026-01-15'), dueDate: new Date('2026-02-14'), amount: 68_000, paidAmount: 0, balance: 68_000, daysPastDue: 39, paymentRisk: 'HIGH', lastChaseDate: new Date('2026-03-10'), chaseCount: 3, notes: 'Skanska claims lien waiver from Vulcan is missing.' },
      { projectId: proj4.id, gcName: 'DPR Construction', invoiceNumber: 'INV-2026-0045', invoiceDate: new Date('2026-03-01'), dueDate: new Date('2026-03-31'), amount: 155_500, paidAmount: 155_500, balance: 0, daysPastDue: 0, paymentRisk: 'LOW', chaseCount: 0 },
      { projectId: proj5.id, gcName: 'McCarthy Building Companies', invoiceNumber: 'INV-2025-0091', invoiceDate: new Date('2025-11-15'), dueDate: new Date('2025-12-15'), amount: 320_000, paidAmount: 0, balance: 320_000, daysPastDue: 100, paymentRisk: 'CRITICAL', lastChaseDate: new Date('2026-03-20'), chaseCount: 7, notes: 'Project on hold. McCarthy disputes partial scope.' },
      { projectId: proj2.id, gcName: 'Hensel Phelps', invoiceNumber: 'INV-2026-0039', invoiceDate: new Date('2026-02-01'), dueDate: new Date('2026-03-03'), amount: 120_000, paidAmount: 120_000, balance: 0, daysPastDue: 0, paymentRisk: 'LOW', chaseCount: 0 },
    ],
  });

  // ─── Activities ───
  await prisma.activity.createMany({
    data: [
      { companyId: company.id, type: 'AI_ACTION', title: 'Pay App #7 auto-generated', description: 'Bobby drafted Pay Application #7 for Meridian Office Tower. $272,500 current payment due.', projectId: proj1.id, urgent: false },
      { companyId: company.id, type: 'COMPLIANCE', title: 'TX Contractor License expires in 6 days', description: 'Your Texas Contractor License expires 3/31/2026. All 5 active GC relationships require this.', urgent: true },
      { companyId: company.id, type: 'CHANGE_ORDER', title: 'Voice memo converted to Change Order', description: 'Mike Torres voice memo about additional shear wall on 8th floor converted to CO #4 for $47,500.', projectId: proj1.id, urgent: false },
      { companyId: company.id, type: 'RECEIVABLE', title: 'CRITICAL: McCarthy $320K overdue 100 days', description: 'Airport Cargo Facility payment is now 100 days past due. 7 chase attempts.', projectId: proj5.id, urgent: true },
      { companyId: company.id, type: 'LIEN_WAIVER', title: '2 lien waivers overdue', description: 'Vulcan Materials supplier waiver and Central High School sub waiver are both overdue.', urgent: true },
      { companyId: company.id, type: 'PAY_APP', title: 'DPR Construction paid $155,500', description: 'Lakeline Medical Plaza Pay App #3 payment received. DPR continues to be fastest-paying GC.', projectId: proj4.id, urgent: false },
    ],
  });

  // ─── Integrations ───
  await prisma.integration.createMany({
    data: [
      { companyId: company.id, name: 'QuickBooks Desktop', type: 'QUICKBOOKS', connected: true, lastSyncAt: new Date('2026-03-25T06:00:00Z') },
      { companyId: company.id, name: 'Email (Microsoft 365)', type: 'EMAIL_MICROSOFT', connected: true, lastSyncAt: new Date('2026-03-25T08:15:00Z') },
      { companyId: company.id, name: 'Phone / SMS (Twilio)', type: 'PHONE_TWILIO', connected: true, lastSyncAt: new Date() },
      { companyId: company.id, name: 'Procore', type: 'PROCORE', connected: false },
      { companyId: company.id, name: 'Dropbox', type: 'DROPBOX', connected: true, lastSyncAt: new Date('2026-03-24T23:30:00Z') },
    ],
  });

  console.log('Seed complete!');
  console.log(`  Company: ${company.name} (${company.id})`);
  console.log(`  Owner: ${owner.email} / password123`);
  console.log(`  Projects: 5`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
