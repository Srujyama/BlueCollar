import { useState } from 'react';
import {
  DollarSign,
  AlertTriangle,
  Send,
  Clock,
  CheckCircle2,
  Search,
  Filter,
  Building2,
  TrendingDown,
  TrendingUp,
  Mail,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { receivables } from '../utils/api';
import { useApi } from '../hooks/useApi';
import { LoadingSpinner, ErrorState } from '../components/LoadingSpinner';
import { formatCurrency, formatDate } from '../utils/format';
import type { PaymentRisk } from '../types';

const riskConfig: Record<PaymentRisk, { label: string; class: string }> = {
  low: { label: 'Low', class: 'risk--low' },
  medium: { label: 'Medium', class: 'risk--medium' },
  high: { label: 'High', class: 'risk--high' },
  critical: { label: 'Critical', class: 'risk--critical' },
};

export default function Receivables() {
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<PaymentRisk | 'all'>('all');

  const { data: rcvData, loading, error, refetch } = useApi(() => receivables.list());
  const { data: gcData } = useApi(() => receivables.gcProfiles());

  const allReceivables = (rcvData as any)?.data || [];
  const gcProfilesList = (gcData as any)?.data || [];

  const openReceivables = allReceivables.filter((r: any) => r.balance > 0);
  const filtered = openReceivables.filter((r: any) => {
    const matchSearch = r.projectName.toLowerCase().includes(search.toLowerCase()) ||
      r.gcName.toLowerCase().includes(search.toLowerCase());
    const matchRisk = riskFilter === 'all' || r.paymentRisk === riskFilter;
    return matchSearch && matchRisk;
  });

  const totalOutstanding = openReceivables.reduce((s: number, r: any) => s + r.balance, 0);
  const criticalAmount = openReceivables
    .filter((r: any) => r.paymentRisk === 'critical' || r.paymentRisk === 'high')
    .reduce((s: number, r: any) => s + r.balance, 0);

  const agingBars = [
    { bucket: 'Current', amount: allReceivables.filter((r: any) => r.agingBucket === 'current').reduce((s: number, r: any) => s + r.balance, 0), fill: '#22c55e' },
    { bucket: '1-30', amount: allReceivables.filter((r: any) => r.agingBucket === '1-30').reduce((s: number, r: any) => s + r.balance, 0), fill: '#eab308' },
    { bucket: '31-60', amount: allReceivables.filter((r: any) => r.agingBucket === '31-60').reduce((s: number, r: any) => s + r.balance, 0), fill: '#f97316' },
    { bucket: '61-90', amount: allReceivables.filter((r: any) => r.agingBucket === '61-90').reduce((s: number, r: any) => s + r.balance, 0), fill: '#ef4444' },
    { bucket: '90+', amount: allReceivables.filter((r: any) => r.agingBucket === '90+').reduce((s: number, r: any) => s + r.balance, 0), fill: '#991b1b' },
  ];

  if (loading) return <LoadingSpinner message="Loading receivables..." />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Receivables & Cash Flow</h1>
          <p className="page-subtitle">
            {formatCurrency(totalOutstanding)} outstanding | {formatCurrency(criticalAmount)} at risk
          </p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-primary"
            onClick={() => receivables.chaseBatch().then(() => refetch())}
          >
            <Mail size={16} />
            Send Chase Batch
          </button>
        </div>
      </div>

      {criticalAmount > 0 && (
        <div className="alert-banner alert-banner--critical">
          <AlertTriangle size={18} />
          <div className="alert-content">
            <strong>{formatCurrency(criticalAmount)} at high/critical risk.</strong>
            <span>McCarthy Building Companies owes $320K overdue 100+ days. Consider legal escalation.</span>
          </div>
        </div>
      )}

      {/* Summary Row */}
      <div className="rcv-summary-row">
        <div className="rcv-summary-card">
          <DollarSign size={20} />
          <div>
            <span className="rcv-summary-label">Total Outstanding</span>
            <span className="rcv-summary-value">{formatCurrency(totalOutstanding)}</span>
          </div>
        </div>
        <div className="rcv-summary-card">
          <Clock size={20} />
          <div>
            <span className="rcv-summary-label">Avg Days to Pay</span>
            <span className="rcv-summary-value">35 days</span>
          </div>
        </div>
        <div className="rcv-summary-card">
          <TrendingDown size={20} />
          <div>
            <span className="rcv-summary-label">Overdue 30+</span>
            <span className="rcv-summary-value text-red">{formatCurrency(388_000)}</span>
          </div>
        </div>
        <div className="rcv-summary-card">
          <TrendingUp size={20} />
          <div>
            <span className="rcv-summary-label">30-Day Projection</span>
            <span className="rcv-summary-value text-green">{formatCurrency(428_000)}</span>
          </div>
        </div>
      </div>

      {/* Aging Chart */}
      <div className="chart-card">
        <div className="chart-header">
          <h3>A/R Aging Breakdown</h3>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={agingBars} layout="vertical" barSize={24}>
            <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} tickFormatter={(v) => `$${v / 1000}K`} />
            <YAxis type="category" dataKey="bucket" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} width={60} />
            <Tooltip formatter={(value) => formatCurrency(Number(value))} contentStyle={{ background: '#1f2937', border: 'none', borderRadius: '8px', color: '#f3f4f6' }} />
            <Bar dataKey="amount" radius={[0, 6, 6, 0]} fill="#6366f1">
              {agingBars.map((entry, index) => (
                <Bar key={index} dataKey="amount" fill={entry.fill} radius={[0, 6, 6, 0]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={16} />
          <input type="text" placeholder="Search receivables..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="filter-pills">
          <Filter size={14} />
          <button className={`pill ${riskFilter === 'all' ? 'pill--active' : ''}`} onClick={() => setRiskFilter('all')}>All</button>
          {Object.entries(riskConfig).map(([key, val]) => (
            <button key={key} className={`pill ${riskFilter === key ? 'pill--active' : ''}`} onClick={() => setRiskFilter(key as PaymentRisk)}>
              {val.label} Risk
            </button>
          ))}
        </div>
      </div>

      {/* Receivables Table */}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Project</th>
              <th>GC</th>
              <th>Invoice</th>
              <th>Invoice Date</th>
              <th>Due Date</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Balance</th>
              <th>Days Past Due</th>
              <th>Risk</th>
              <th>Chase</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((rcv: any) => (
              <tr key={rcv.id} className={rcv.paymentRisk === 'critical' ? 'row--critical' : rcv.paymentRisk === 'high' ? 'row--alert' : ''}>
                <td><div className="cell-primary">{rcv.projectName}</div></td>
                <td><div className="cell-with-icon"><Building2 size={14} />{rcv.gcName}</div></td>
                <td>{rcv.invoiceNumber}</td>
                <td>{formatDate(rcv.invoiceDate)}</td>
                <td>{formatDate(rcv.dueDate)}</td>
                <td className="text-right">{formatCurrency(rcv.amount)}</td>
                <td className="text-right font-medium">{formatCurrency(rcv.balance)}</td>
                <td>
                  <span className={`days-badge ${rcv.daysPastDue > 60 ? 'days-badge--critical' : rcv.daysPastDue > 30 ? 'days-badge--warning' : rcv.daysPastDue > 0 ? 'days-badge--caution' : ''}`}>
                    {rcv.daysPastDue > 0 ? `${rcv.daysPastDue}d` : 'Current'}
                  </span>
                </td>
                <td>
                  <span className={`risk-badge risk-badge--${rcv.paymentRisk}`}>{riskConfig[rcv.paymentRisk as PaymentRisk].label}</span>
                </td>
                <td>
                  <div className="chase-info">
                    <span>{rcv.chaseCount}x sent</span>
                    {rcv.lastChaseDate && <span className="cell-secondary">{formatDate(rcv.lastChaseDate)}</span>}
                  </div>
                </td>
                <td>
                  <div className="table-actions">
                    {rcv.balance > 0 && (
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => receivables.chase(rcv.id).then(() => refetch())}
                      >
                        <Send size={12} /> Chase
                      </button>
                    )}
                    {rcv.balance === 0 && (
                      <span className="paid-badge"><CheckCircle2 size={12} /> Paid</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* GC Payment Profiles */}
      <div className="gc-section">
        <h3>GC Payment Profiles</h3>
        <div className="gc-profiles-grid">
          {gcProfilesList.map((gc: any) => (
            <div key={gc.gcName} className={`gc-profile-card gc-profile-card--${gc.riskScore}`}>
              <div className="gc-profile-header">
                <Building2 size={18} />
                <h4>{gc.gcName}</h4>
                <span className={`risk-badge risk-badge--${gc.riskScore}`}>{gc.riskScore}</span>
              </div>
              <div className="gc-profile-stats">
                <div className="gc-stat">
                  <span className="gc-stat-label">Avg Pay Days</span>
                  <span className={`gc-stat-value ${gc.avgPayDays > 45 ? 'text-red' : gc.avgPayDays > 30 ? 'text-yellow' : 'text-green'}`}>
                    {gc.avgPayDays}
                  </span>
                </div>
                <div className="gc-stat">
                  <span className="gc-stat-label">Outstanding</span>
                  <span className="gc-stat-value">{formatCurrency(gc.totalOutstanding)}</span>
                </div>
                <div className="gc-stat">
                  <span className="gc-stat-label">Paid (12mo)</span>
                  <span className="gc-stat-value">{formatCurrency(gc.totalPaidLast12Mo)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
