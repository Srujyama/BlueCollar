import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  FileText,
  ArrowLeftRight,
  ShieldCheck,
  FileSignature,
  Clock,
  Bot,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Banknote,
  HardHat,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Link } from 'react-router-dom';
import { dashboard, activities as activitiesApi, receivables } from '../utils/api';
import { useApi } from '../hooks/useApi';
import { LoadingSpinner, ErrorState } from '../components/LoadingSpinner';
import { formatCurrency, formatRelativeTime } from '../utils/format';

const cashFlowData = [
  { month: 'Oct', billed: 380_000, received: 350_000 },
  { month: 'Nov', billed: 420_000, received: 310_000 },
  { month: 'Dec', billed: 290_000, received: 400_000 },
  { month: 'Jan', billed: 510_000, received: 480_000 },
  { month: 'Feb', billed: 616_500, received: 395_000 },
  { month: 'Mar', billed: 272_500, received: 155_500 },
];

const agingData = [
  { name: 'Current', value: 155_500, color: '#22c55e' },
  { name: '1-30', value: 245_000, color: '#eab308' },
  { name: '31-60', value: 68_000, color: '#f97316' },
  { name: '61-90', value: 0, color: '#ef4444' },
  { name: '90+', value: 320_000, color: '#991b1b' },
];

export default function Dashboard() {
  const { data: kpiData, loading: kpiLoading, error: kpiError } = useApi(() => dashboard.kpis());
  const { data: actData } = useApi(() => activitiesApi.list({ limit: '10' }));
  const { data: gcData } = useApi(() => receivables.gcProfiles());

  const kpi = (kpiData as any)?.data || {};
  const activityList = (actData as any)?.data || [];
  const gcProfiles = (gcData as any)?.data || [];

  if (kpiLoading) return <LoadingSpinner />;
  if (kpiError) return <ErrorState message={kpiError} />;

  return (
    <div className="dashboard">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="page-subtitle">Tuesday, March 25, 2026 — Good morning</p>
        </div>
        <div className="page-actions">
          <Link to="/agent" className="btn btn-primary">
            <Bot size={16} />
            Talk to Bobby
          </Link>
        </div>
      </div>

      {/* Urgent Alerts */}
      <div className="alert-banner alert-banner--critical">
        <AlertTriangle size={18} />
        <div className="alert-content">
          <strong>3 items need your attention:</strong>
          <span>TX License expires in 6 days</span>
          <span className="alert-sep">|</span>
          <span>McCarthy $320K overdue 100 days</span>
          <span className="alert-sep">|</span>
          <span>2 lien waivers overdue</span>
        </div>
        <Link to="/compliance" className="alert-action">Review</Link>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <KPICard
          icon={<FolderIcon />}
          label="Active Projects"
          value={(kpi.totalActiveProjects ?? 0).toString()}
          sub={`${formatCurrency(kpi.totalContractValue ?? 0)} total contract value`}
        />
        <KPICard
          icon={<DollarSign size={20} />}
          label="Billed to Date"
          value={formatCurrency(kpi.totalBilledToDate ?? 0)}
          sub={`${formatCurrency(kpi.unbilledWork ?? 0)} unbilled work`}
          trend="up"
        />
        <KPICard
          icon={<Banknote size={20} />}
          label="Outstanding A/R"
          value={formatCurrency(kpi.totalOutstandingAR ?? 0)}
          sub={`Avg ${kpi.avgDaysToPayment ?? 0} days to payment`}
          alert={(kpi.totalOutstandingAR ?? 0) > 500_000}
        />
        <KPICard
          icon={<TrendingUp size={20} />}
          label="30-Day Cash Projection"
          value={formatCurrency(kpi.cashFlowProjection30Day ?? 0)}
          sub={`${formatCurrency(kpi.totalRetainageHeld ?? 0)} retainage held`}
        />
        <KPICard
          icon={<ArrowLeftRight size={20} />}
          label="Pending Change Orders"
          value={(kpi.pendingChangeOrders ?? 0).toString()}
          sub={formatCurrency(kpi.pendingChangeOrderValue ?? 0) + ' at risk'}
          alert={(kpi.pendingChangeOrders ?? 0) > 0}
        />
        <KPICard
          icon={<ShieldCheck size={20} />}
          label="Expiring Compliance"
          value={(kpi.expiringComplianceDocs ?? 0).toString()}
          sub="docs expiring within 30 days"
          alert={(kpi.expiringComplianceDocs ?? 0) > 0}
        />
      </div>

      {/* Charts Row */}
      <div className="charts-row">
        <div className="chart-card">
          <div className="chart-header">
            <h3>Cash Flow — Billed vs. Received</h3>
            <span className="chart-period">Last 6 months</span>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={cashFlowData} barGap={4}>
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} tickFormatter={(v) => `$${v / 1000}K`} />
              <Tooltip
                formatter={(value) => formatCurrency(Number(value))}
                contentStyle={{ background: '#1f2937', border: 'none', borderRadius: '8px', color: '#f3f4f6' }}
              />
              <Bar dataKey="billed" fill="#6366f1" radius={[4, 4, 0, 0]} name="Billed" />
              <Bar dataKey="received" fill="#22c55e" radius={[4, 4, 0, 0]} name="Received" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <h3>A/R Aging</h3>
            <Link to="/receivables" className="chart-link">View details <ChevronRight size={14} /></Link>
          </div>
          <div className="aging-chart-container">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={agingData.filter(d => d.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  dataKey="value"
                  stroke="none"
                >
                  {agingData.filter(d => d.value > 0).map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
              </PieChart>
            </ResponsiveContainer>
            <div className="aging-legend">
              {agingData.map((item) => (
                <div key={item.name} className="aging-legend-item">
                  <span className="aging-dot" style={{ background: item.color }} />
                  <span className="aging-label">{item.name}</span>
                  <span className="aging-value">{formatCurrency(item.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Activity + GC Profiles */}
      <div className="bottom-row">
        <div className="activity-card">
          <div className="card-header">
            <h3>Recent Activity</h3>
            <span className="card-badge">{activityList.length} items</span>
          </div>
          <div className="activity-list">
            {activityList.slice(0, 8).map((activity: any) => (
              <div key={activity.id} className={`activity-item ${activity.urgent ? 'activity-item--urgent' : ''}`}>
                <div className="activity-icon-wrap">
                  <ActivityIcon type={activity.type} />
                </div>
                <div className="activity-body">
                  <div className="activity-title">{activity.title}</div>
                  <div className="activity-desc">{activity.description}</div>
                  <div className="activity-time">{formatRelativeTime(activity.timestamp)}</div>
                </div>
                {activity.urgent && <span className="urgent-badge">Urgent</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="gc-profiles-card">
          <div className="card-header">
            <h3>GC Payment Profiles</h3>
            <Link to="/receivables" className="chart-link">View all <ChevronRight size={14} /></Link>
          </div>
          <div className="gc-profiles-list">
            {gcProfiles.map((gc: any) => (
              <div key={gc.gcName} className="gc-profile-row">
                <div className="gc-profile-info">
                  <span className="gc-name">{gc.gcName}</span>
                  <span className="gc-projects">{gc.projectCount} project{gc.projectCount > 1 ? 's' : ''}</span>
                </div>
                <div className="gc-profile-metrics">
                  <div className="gc-metric">
                    <span className="gc-metric-label">Avg Pay</span>
                    <span className={`gc-metric-value ${gc.avgPayDays > 45 ? 'text-red' : gc.avgPayDays > 30 ? 'text-yellow' : 'text-green'}`}>
                      {gc.avgPayDays}d
                    </span>
                  </div>
                  <div className="gc-metric">
                    <span className="gc-metric-label">Outstanding</span>
                    <span className="gc-metric-value">{formatCurrency(gc.totalOutstanding)}</span>
                  </div>
                  <span className={`risk-badge risk-badge--${gc.riskScore}`}>
                    {gc.riskScore}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function KPICard({ icon, label, value, sub, trend, alert }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  trend?: 'up' | 'down';
  alert?: boolean;
}) {
  return (
    <div className={`kpi-card ${alert ? 'kpi-card--alert' : ''}`}>
      <div className="kpi-icon">{icon}</div>
      <div className="kpi-body">
        <span className="kpi-label">{label}</span>
        <div className="kpi-value-row">
          <span className="kpi-value">{value}</span>
          {trend === 'up' && <ArrowUpRight size={16} className="text-green" />}
          {trend === 'down' && <ArrowDownRight size={16} className="text-red" />}
        </div>
        <span className="kpi-sub">{sub}</span>
      </div>
    </div>
  );
}

function FolderIcon() {
  return <HardHat size={20} />;
}

function ActivityIcon({ type }: { type: string }) {
  switch (type) {
    case 'pay-app': return <FileText size={16} />;
    case 'change-order': return <ArrowLeftRight size={16} />;
    case 'compliance': return <ShieldCheck size={16} />;
    case 'lien-waiver': return <FileSignature size={16} />;
    case 'receivable': return <DollarSign size={16} />;
    case 'ai-action': return <Bot size={16} />;
    default: return <Clock size={16} />;
  }
}
