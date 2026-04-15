import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  Upload,
  RefreshCw,
  Send,
  Search,
  Filter,
  FileText,
  Calendar,
  Building2,
} from 'lucide-react';
import { compliance } from '../utils/api';
import { useApi } from '../hooks/useApi';
import { LoadingSpinner, ErrorState } from '../components/LoadingSpinner';
import { formatDate } from '../utils/format';
import type { ComplianceStatus, ComplianceDocType } from '../types';

const statusConfig: Record<ComplianceStatus, { label: string; class: string; icon: React.ReactNode }> = {
  current: { label: 'Current', class: 'status--current', icon: <CheckCircle2 size={14} /> },
  'expiring-soon': { label: 'Expiring Soon', class: 'status--expiring', icon: <Clock size={14} /> },
  expired: { label: 'Expired', class: 'status--expired', icon: <XCircle size={14} /> },
  missing: { label: 'Missing', class: 'status--missing', icon: <AlertTriangle size={14} /> },
  submitted: { label: 'Submitted', class: 'status--submitted', icon: <Send size={14} /> },
  'pending-review': { label: 'Pending Review', class: 'status--pending', icon: <Clock size={14} /> },
};

const typeLabels: Record<ComplianceDocType, string> = {
  coi: 'Certificate of Insurance',
  w9: 'W-9',
  'osha-300': 'OSHA 300 Log',
  'emr-letter': 'EMR Letter',
  'safety-cert': 'Safety Certification',
  prequalification: 'Prequalification',
  license: 'License',
  bond: 'Bond',
};

function computeDaysUntilExpiry(expirationDate: string | undefined): number | undefined {
  if (!expirationDate) return undefined;
  const now = new Date();
  const expiry = new Date(expirationDate);
  const diffMs = expiry.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export default function Compliance() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ComplianceStatus | 'all'>('all');

  const { data: rawData, loading, error, refetch } = useApi(() => compliance.list());
  const items = ((rawData as any)?.data || []).map((doc: any) => ({
    ...doc,
    daysUntilExpiry: doc.daysUntilExpiry ?? computeDaysUntilExpiry(doc.expirationDate),
  }));

  if (loading) return <LoadingSpinner message="Loading compliance documents..." />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const filtered = items.filter((doc: any) => {
    const matchSearch = doc.label.toLowerCase().includes(search.toLowerCase()) ||
      (doc.gcName?.toLowerCase().includes(search.toLowerCase()) ?? false);
    const matchStatus = statusFilter === 'all' || doc.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const expiringCount = items.filter((d: any) => d.status === 'expiring-soon').length;
  const expiredCount = items.filter((d: any) => d.status === 'expired').length;
  const currentCount = items.filter((d: any) => d.status === 'current').length;

  const handleSendToGC = async (id: string) => {
    try {
      await compliance.submit(id);
      refetch();
    } catch (err) {
      console.error('Failed to send compliance document:', err);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Compliance Tracker</h1>
          <p className="page-subtitle">
            {items.length} documents tracked | {currentCount} current | {expiringCount} expiring soon | {expiredCount} expired
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline">
            <Upload size={16} />
            Upload Document
          </button>
        </div>
      </div>

      {/* Status Summary */}
      {(expiringCount > 0 || expiredCount > 0) && (
        <div className="alert-banner alert-banner--warning">
          <AlertTriangle size={18} />
          <div className="alert-content">
            <strong>{expiringCount + expiredCount} documents need attention:</strong>
            {items
              .filter((d: any) => d.status === 'expiring-soon' || d.status === 'expired')
              .map((d: any) => (
                <span key={d.id}>
                  {d.label} {d.daysUntilExpiry !== undefined ? `(${d.daysUntilExpiry} days)` : ''}
                </span>
              ))
              .reduce((acc: React.ReactNode[], el: React.ReactNode, i: number) => {
                if (i > 0) acc.push(<span key={`sep-${i}`} className="alert-sep">|</span>);
                acc.push(el);
                return acc;
              }, [])
            }
          </div>
        </div>
      )}

      <div className="filters-bar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search documents or GCs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-pills">
          <Filter size={14} />
          <button className={`pill ${statusFilter === 'all' ? 'pill--active' : ''}`} onClick={() => setStatusFilter('all')}>All</button>
          {(['current', 'expiring-soon', 'expired', 'missing'] as ComplianceStatus[]).map((s) => (
            <button
              key={s}
              className={`pill ${statusFilter === s ? 'pill--active' : ''}`}
              onClick={() => setStatusFilter(s)}
            >
              {statusConfig[s].label}
            </button>
          ))}
        </div>
      </div>

      {/* Compliance Grid */}
      <div className="compliance-grid">
        {filtered.map((doc: any) => (
          <div key={doc.id} className={`compliance-card ${doc.status === 'expiring-soon' || doc.status === 'expired' ? 'compliance-card--alert' : ''}`}>
            <div className="compliance-card-header">
              <div className="compliance-type-badge">{typeLabels[doc.type as ComplianceDocType]}</div>
              <span className={`status-badge ${statusConfig[doc.status as ComplianceStatus].class}`}>
                {statusConfig[doc.status as ComplianceStatus].icon}
                {statusConfig[doc.status as ComplianceStatus].label}
              </span>
            </div>

            <h3 className="compliance-title">{doc.label}</h3>

            <div className="compliance-details">
              {doc.expirationDate && (
                <div className="compliance-detail-row">
                  <Calendar size={14} />
                  <span>Expires: {formatDate(doc.expirationDate)}</span>
                  {doc.daysUntilExpiry !== undefined && (
                    <span className={`days-badge ${doc.daysUntilExpiry <= 7 ? 'days-badge--critical' : doc.daysUntilExpiry <= 30 ? 'days-badge--warning' : ''}`}>
                      {doc.daysUntilExpiry}d
                    </span>
                  )}
                </div>
              )}
              {doc.gcName && (
                <div className="compliance-detail-row">
                  <Building2 size={14} />
                  <span>{doc.gcName}</span>
                </div>
              )}
              {doc.fileName && (
                <div className="compliance-detail-row">
                  <FileText size={14} />
                  <span>{doc.fileName}</span>
                </div>
              )}
              <div className="compliance-detail-row">
                <RefreshCw size={14} />
                <span>Updated: {formatDate(doc.lastUpdated)}</span>
                {doc.autoRenew && <span className="auto-renew-badge">Auto-Renew</span>}
              </div>
            </div>

            <div className="compliance-required-by">
              <span className="compliance-req-label">Required by:</span>
              <div className="compliance-gc-tags">
                {doc.requiredBy.map((gc: string) => (
                  <span key={gc} className="gc-tag">{gc}</span>
                ))}
              </div>
            </div>

            <div className="compliance-card-actions">
              {doc.status === 'expiring-soon' && (
                <button className="btn btn-sm btn-warning"><RefreshCw size={12} /> Renew</button>
              )}
              {doc.status === 'expired' && (
                <button className="btn btn-sm btn-danger"><Upload size={12} /> Upload Updated</button>
              )}
              <button className="btn btn-sm btn-outline" onClick={() => handleSendToGC(doc.id)}><Send size={12} /> Send to GC</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
