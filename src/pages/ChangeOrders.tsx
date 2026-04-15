import { useState } from 'react';
import {

  Mic,
  MessageSquare,
  Mail,
  Pencil,
  Sparkles,
  CheckCircle2,
  Clock,
  Send,
  XCircle,
  FileCheck,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  DollarSign,
} from 'lucide-react';
import { changeOrders } from '../utils/api';
import { useApi } from '../hooks/useApi';
import { LoadingSpinner, ErrorState } from '../components/LoadingSpinner';
import { formatCurrency, formatCurrencyFull, formatDate } from '../utils/format';
import type { ChangeOrderStatus } from '../types';

const statusConfig: Record<ChangeOrderStatus, { label: string; class: string; icon: React.ReactNode }> = {
  'field-captured': { label: 'Field Captured', class: 'status--field', icon: <Mic size={14} /> },
  draft: { label: 'Draft', class: 'status--draft', icon: <Pencil size={14} /> },
  'pending-approval': { label: 'Pending Approval', class: 'status--pending', icon: <Clock size={14} /> },
  approved: { label: 'Approved', class: 'status--approved', icon: <CheckCircle2 size={14} /> },
  rejected: { label: 'Rejected', class: 'status--rejected', icon: <XCircle size={14} /> },
  incorporated: { label: 'Incorporated', class: 'status--incorporated', icon: <FileCheck size={14} /> },
};

const sourceIcons: Record<string, React.ReactNode> = {
  'voice-memo': <Mic size={14} />,
  text: <MessageSquare size={14} />,
  email: <Mail size={14} />,
  manual: <Pencil size={14} />,
};

export default function ChangeOrders() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ChangeOrderStatus | 'all'>('all');

  const { data: rawData, loading, error, refetch } = useApi(() => changeOrders.list());
  const items = (rawData as any)?.data || [];

  if (loading) return <LoadingSpinner message="Loading change orders..." />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const filtered = items.filter((co: any) => {
    const matchSearch = co.title.toLowerCase().includes(search.toLowerCase()) ||
      co.projectName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || co.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const pendingTotal = items
    .filter((co: any) => !['approved', 'incorporated', 'rejected'].includes(co.status))
    .reduce((s: number, co: any) => s + co.amount, 0);
  const approvedTotal = items
    .filter((co: any) => ['approved', 'incorporated'].includes(co.status))
    .reduce((s: number, co: any) => s + co.amount, 0);

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await changeOrders.updateStatus(id, status);
      refetch();
    } catch (err) {
      console.error('Failed to update change order status:', err);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Change Orders</h1>
          <p className="page-subtitle">
            {items.length} total | {formatCurrency(pendingTotal)} pending | {formatCurrency(approvedTotal)} approved
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary">
            <Mic size={16} />
            Capture from Field
          </button>
        </div>
      </div>

      {/* Pipeline Summary */}
      <div className="co-pipeline">
        {(['field-captured', 'draft', 'pending-approval', 'approved', 'incorporated'] as ChangeOrderStatus[]).map((status) => {
          const stageItems = items.filter((co: any) => co.status === status);
          const total = stageItems.reduce((s: number, co: any) => s + co.amount, 0);
          return (
            <div key={status} className={`co-pipeline-stage ${statusConfig[status].class}`}>
              <div className="co-pipeline-header">
                {statusConfig[status].icon}
                <span>{statusConfig[status].label}</span>
              </div>
              <div className="co-pipeline-count">{stageItems.length}</div>
              <div className="co-pipeline-value">{formatCurrency(total)}</div>
            </div>
          );
        })}
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search change orders..."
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
              onClick={() => setStatusFilter(key as ChangeOrderStatus)}
            >
              {val.label}
            </button>
          ))}
        </div>
      </div>

      <div className="co-list">
        {filtered.map((co: any) => {
          const isExpanded = expandedId === co.id;
          return (
            <div key={co.id} className={`co-card ${isExpanded ? 'co-card--expanded' : ''}`}>
              <div className="co-card-header" onClick={() => setExpandedId(isExpanded ? null : co.id)}>
                <div className="co-card-left">
                  <div className="co-number">
                    <span>CO #{co.coNumber}</span>
                    {co.aiDrafted && (
                      <span className="ai-badge"><Sparkles size={12} /> AI Drafted</span>
                    )}
                    <span className="co-source-badge">
                      {sourceIcons[co.source]}
                      {co.source.replace('-', ' ')}
                    </span>
                  </div>
                  <div className="co-title">{co.title}</div>
                  <div className="co-project">{co.projectName}</div>
                </div>
                <div className="co-card-right">
                  <span className="co-amount">{formatCurrency(co.amount)}</span>
                  <span className={`status-badge ${statusConfig[co.status as ChangeOrderStatus].class}`}>
                    {statusConfig[co.status as ChangeOrderStatus].icon}
                    {statusConfig[co.status as ChangeOrderStatus].label}
                  </span>
                  {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
              </div>

              {isExpanded && (
                <div className="co-card-detail">
                  {co.fieldNote && (
                    <div className="co-field-note">
                      <div className="co-field-note-header">
                        {sourceIcons[co.source]}
                        <span>Original Field Note — {co.requestedBy}</span>
                      </div>
                      <blockquote>"{co.fieldNote}"</blockquote>
                    </div>
                  )}

                  <div className="co-detail-grid">
                    <div className="co-detail-item">
                      <span className="co-detail-label">Description</span>
                      <span className="co-detail-value">{co.description}</span>
                    </div>
                    <div className="co-detail-item">
                      <span className="co-detail-label">Requested By</span>
                      <span className="co-detail-value">{co.requestedBy}</span>
                    </div>
                    <div className="co-detail-item">
                      <span className="co-detail-label">Date Created</span>
                      <span className="co-detail-value">{formatDate(co.dateCreated)}</span>
                    </div>
                    {co.dateApproved && (
                      <div className="co-detail-item">
                        <span className="co-detail-label">Date Approved</span>
                        <span className="co-detail-value">{formatDate(co.dateApproved)}</span>
                      </div>
                    )}
                    {co.unitRate && (
                      <div className="co-detail-item">
                        <span className="co-detail-label">Pricing</span>
                        <span className="co-detail-value">
                          {co.quantity} {co.unit} x {formatCurrencyFull(co.unitRate)}/{co.unit} = {formatCurrencyFull(co.amount)}
                        </span>
                      </div>
                    )}
                    {co.aiPricedAmount && (
                      <div className="co-detail-item">
                        <span className="co-detail-label">AI-Calculated Price</span>
                        <span className="co-detail-value">
                          <Sparkles size={14} /> {formatCurrencyFull(co.aiPricedAmount)} (based on contract unit rates)
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="co-card-actions">
                    {co.status === 'field-captured' && (
                      <>
                        <button className="btn btn-primary" onClick={() => handleUpdateStatus(co.id, 'draft')}><Pencil size={14} /> Review & Formalize</button>
                        <button className="btn btn-outline"><DollarSign size={14} /> Verify Pricing</button>
                      </>
                    )}
                    {co.status === 'draft' && (
                      <button className="btn btn-primary" onClick={() => handleUpdateStatus(co.id, 'pending-approval')}><Send size={14} /> Submit to GC</button>
                    )}
                    {co.status === 'pending-approval' && (
                      <button className="btn btn-outline"><Clock size={14} /> Follow Up</button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
