// ─── Core Domain Types for Bobby ───

export type ProjectStatus = 'active' | 'completed' | 'on-hold' | 'bidding';
export type TradeType =
  | 'concrete'
  | 'drywall'
  | 'steel-erection'
  | 'demolition'
  | 'painting'
  | 'insulation'
  | 'fire-sprinkler'
  | 'fencing'
  | 'paving'
  | 'roofing'
  | 'masonry'
  | 'framing';

export interface Project {
  id: string;
  name: string;
  gcName: string;
  gcContact: string;
  trade: TradeType;
  status: ProjectStatus;
  contractAmount: number;
  billedToDate: number;
  retainageHeld: number;
  retainagePercent: number;
  startDate: string;
  expectedEnd: string;
  address: string;
  projectNumber: string;
  scheduleOfValues: ScheduleOfValueLine[];
}

export interface ScheduleOfValueLine {
  id: string;
  itemNumber: string;
  description: string;
  scheduledValue: number;
  previouslyBilled: number;
  currentBilled: number;
  storedMaterial: number;
  percentComplete: number;
  retainage: number;
}

// ─── Pay Applications (AIA G702/G703) ───

export type PayAppStatus = 'draft' | 'submitted' | 'approved' | 'paid' | 'rejected' | 'revision-requested';

export interface PayApplication {
  id: string;
  projectId: string;
  projectName: string;
  gcName: string;
  applicationNumber: number;
  periodFrom: string;
  periodTo: string;
  status: PayAppStatus;
  contractSum: number;
  changeOrderTotal: number;
  adjustedContractSum: number;
  completedToDate: number;
  retainagePercent: number;
  retainageAmount: number;
  previousPayments: number;
  currentPaymentDue: number;
  balanceToFinish: number;
  submittedDate?: string;
  approvedDate?: string;
  paidDate?: string;
  lines: ScheduleOfValueLine[];
  aiGenerated: boolean;
  aiConfidence?: number;
}

// ─── Change Orders ───

export type ChangeOrderStatus = 'field-captured' | 'draft' | 'pending-approval' | 'approved' | 'rejected' | 'incorporated';

export interface ChangeOrder {
  id: string;
  projectId: string;
  projectName: string;
  coNumber: number;
  title: string;
  description: string;
  source: 'voice-memo' | 'text' | 'email' | 'manual';
  fieldNote?: string;
  requestedBy: string;
  amount: number;
  unitRate?: number;
  quantity?: number;
  unit?: string;
  status: ChangeOrderStatus;
  dateCreated: string;
  dateApproved?: string;
  aiDrafted: boolean;
  aiPricedAmount?: number;
}

// ─── Compliance Documents ───

export type ComplianceDocType = 'coi' | 'w9' | 'osha-300' | 'emr-letter' | 'safety-cert' | 'prequalification' | 'license' | 'bond';
export type ComplianceStatus = 'current' | 'expiring-soon' | 'expired' | 'missing' | 'submitted' | 'pending-review';

export interface ComplianceDocument {
  id: string;
  type: ComplianceDocType;
  label: string;
  gcName?: string;
  projectId?: string;
  expirationDate?: string;
  status: ComplianceStatus;
  lastUpdated: string;
  lastSubmitted?: string;
  fileName?: string;
  autoRenew: boolean;
  daysUntilExpiry?: number;
  requiredBy: string[];
}

// ─── Lien Waivers ───

export type LienWaiverType = 'conditional-progress' | 'unconditional-progress' | 'conditional-final' | 'unconditional-final';
export type LienWaiverStatus = 'pending' | 'sent' | 'received' | 'executed' | 'overdue';

export interface LienWaiver {
  id: string;
  projectId: string;
  projectName: string;
  gcName: string;
  type: LienWaiverType;
  status: LienWaiverStatus;
  paymentAmount: number;
  throughDate: string;
  requestedDate: string;
  receivedDate?: string;
  payAppNumber: number;
  tier: 'sub' | 'sub-sub' | 'supplier';
  entityName: string;
}

// ─── Receivables & Cash Flow ───

export type AgingBucket = 'current' | '1-30' | '31-60' | '61-90' | '90+';
export type PaymentRisk = 'low' | 'medium' | 'high' | 'critical';

export interface Receivable {
  id: string;
  projectId: string;
  projectName: string;
  gcName: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  balance: number;
  agingBucket: AgingBucket;
  daysPastDue: number;
  paymentRisk: PaymentRisk;
  lastChaseDate?: string;
  chaseCount: number;
  notes?: string;
}

export interface GCPaymentProfile {
  gcName: string;
  avgPayDays: number;
  totalOutstanding: number;
  totalPaidLast12Mo: number;
  riskScore: PaymentRisk;
  projectCount: number;
}

// ─── AI Agent ───

export type AgentMessageRole = 'user' | 'agent' | 'system';

export interface AgentMessage {
  id: string;
  role: AgentMessageRole;
  content: string;
  timestamp: string;
  actions?: AgentAction[];
}

export interface AgentAction {
  id: string;
  type: 'pay-app-generated' | 'change-order-drafted' | 'compliance-alert' | 'chase-sent' | 'lien-waiver-tracked' | 'document-submitted';
  label: string;
  entityId?: string;
  status: 'completed' | 'pending' | 'failed';
}

// ─── Activity Feed ───

export type ActivityType = 'pay-app' | 'change-order' | 'compliance' | 'lien-waiver' | 'receivable' | 'ai-action';

export interface Activity {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  projectId?: string;
  entityId?: string;
  urgent: boolean;
}

// ─── Dashboard KPIs ───

export interface DashboardKPIs {
  totalActiveProjects: number;
  totalContractValue: number;
  totalBilledToDate: number;
  totalRetainageHeld: number;
  totalOutstandingAR: number;
  avgDaysToPayment: number;
  pendingChangeOrders: number;
  pendingChangeOrderValue: number;
  expiringComplianceDocs: number;
  overdueWaivers: number;
  unbilledWork: number;
  cashFlowProjection30Day: number;
}
