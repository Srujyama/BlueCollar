import { useState } from 'react';
import {
  Clock,
  Send,
  CheckCircle2,
  AlertTriangle,
  Download,
  Search,
  Filter,
  Building2,
  FileText,
} from 'lucide-react';
import { lienWaivers } from '../utils/api';
import { useApi } from '../hooks/useApi';
import { LoadingSpinner, ErrorState } from '../components/LoadingSpinner';
import { formatCurrency, formatDate } from '../utils/format';
import type { LienWaiverType, LienWaiverStatus } from '../types';

const statusConfig: Record<LienWaiverStatus, { label: string; class: string; icon: React.ReactNode }> = {
  pending: { label: 'Pending', class: 'status--pending', icon: <Clock size={14} /> },
  sent: { label: 'Sent', class: 'status--submitted', icon: <Send size={14} /> },
  received: { label: 'Received', class: 'status--approved', icon: <Download size={14} /> },
  executed: { label: 'Executed', class: 'status--paid', icon: <CheckCircle2 size={14} /> },
  overdue: { label: 'Overdue', class: 'status--expired', icon: <AlertTriangle size={14} /> },
};

const typeLabels: Record<LienWaiverType, { label: string; short: string }> = {
  'conditional-progress': { label: 'Conditional Progress', short: 'Cond. Progress' },
  'unconditional-progress': { label: 'Unconditional Progress', short: 'Uncond. Progress' },
  'conditional-final': { label: 'Conditional Final', short: 'Cond. Final' },
  'unconditional-final': { label: 'Unconditional Final', short: 'Uncond. Final' },
};

const tierLabels: Record<string, string> = {
  sub: 'Subcontractor',
  'sub-sub': 'Sub-Subcontractor',
  supplier: 'Supplier',
};

export default function LienWaivers() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LienWaiverStatus | 'all'>('all');

  const { data: rawData, loading, error, refetch } = useApi(() => lienWaivers.list());
  const items = (rawData as any)?.data || [];

  if (loading) return <LoadingSpinner message="Loading lien waivers..." />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const filtered = items.filter((lw: any) => {
    const matchSearch =
      lw.projectName.toLowerCase().includes(search.toLowerCase()) ||
      lw.gcName.toLowerCase().includes(search.toLowerCase()) ||
      lw.entityName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || lw.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const overdueCount = items.filter((w: any) => w.status === 'overdue').length;
  const pendingCount = items.filter((w: any) => w.status === 'pending' || w.status === 'sent').length;
  const totalTracked = items.reduce((s: number, w: any) => s + w.paymentAmount, 0);

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await lienWaivers.updateStatus(id, status);
      refetch();
    } catch (err) {
      console.error('Failed to update lien waiver status:', err);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Lien Waivers</h1>
          <p className="page-subtitle">
            {items.length} waivers tracked | {formatCurrency(totalTracked)} total | {overdueCount} overdue | {pendingCount} pending
          </p>
        </div>
      </div>

      {overdueCount > 0 && (
        <div className="alert-banner alert-banner--critical">
          <AlertTriangle size={18} />
          <div className="alert-content">
            <strong>{overdueCount} overdue lien waivers blocking payment.</strong>
            <span>These must be resolved before next pay app submissions.</span>
          </div>
        </div>
      )}

      <div className="filters-bar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search by project, GC, or entity..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-pills">
          <Filter size={14} />
          <button className={`pill ${statusFilter === 'all' ? 'pill--active' : ''}`} onClick={() => setStatusFilter('all')}>All</button>
          {Object.entries(statusConfig).map(([key, val]) => (
            <button
              key={key}
              className={`pill ${statusFilter === key ? 'pill--active' : ''}`}
              onClick={() => setStatusFilter(key as LienWaiverStatus)}
            >
              {val.label}
            </button>
          ))}
        </div>
      </div>

      {/* Waiver Table */}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Project</th>
              <th>GC</th>
              <th>Type</th>
              <th>Entity / Tier</th>
              <th>Pay App #</th>
              <th>Through Date</th>
              <th className="text-right">Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((lw: any) => (
              <tr key={lw.id} className={lw.status === 'overdue' ? 'row--alert' : ''}>
                <td>
                  <div className="cell-primary">{lw.projectName}</div>
                </td>
                <td>
                  <div className="cell-with-icon">
                    <Building2 size={14} />
                    {lw.gcName}
                  </div>
                </td>
                <td>
                  <span className="type-badge">{typeLabels[lw.type as LienWaiverType].short}</span>
                </td>
                <td>
                  <div className="cell-primary">{lw.entityName}</div>
                  <div className="cell-secondary">{tierLabels[lw.tier]}</div>
                </td>
                <td>#{lw.payAppNumber}</td>
                <td>{formatDate(lw.throughDate)}</td>
                <td className="text-right font-medium">{formatCurrency(lw.paymentAmount)}</td>
                <td>
                  <span className={`status-badge ${statusConfig[lw.status as LienWaiverStatus].class}`}>
                    {statusConfig[lw.status as LienWaiverStatus].icon}
                    {statusConfig[lw.status as LienWaiverStatus].label}
                  </span>
                </td>
                <td>
                  <div className="table-actions">
                    {lw.status === 'pending' && (
                      <button className="btn btn-sm btn-primary" onClick={() => handleUpdateStatus(lw.id, 'sent')}><Send size={12} /> Send</button>
                    )}
                    {lw.status === 'overdue' && (
                      <button className="btn btn-sm btn-danger" onClick={() => handleUpdateStatus(lw.id, 'sent')}><AlertTriangle size={12} /> Chase</button>
                    )}
                    {lw.status === 'received' && (
                      <button className="btn btn-sm btn-outline" onClick={() => handleUpdateStatus(lw.id, 'executed')}><CheckCircle2 size={12} /> Execute</button>
                    )}
                    {lw.status === 'sent' && (
                      <button className="btn btn-sm btn-outline"><Clock size={12} /> Follow Up</button>
                    )}
                    <button className="btn btn-sm btn-ghost"><FileText size={12} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
