import { useState } from 'react';
import {
  FileText,

  CheckCircle2,
  Clock,
  Send,
  DollarSign,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Eye,
} from 'lucide-react';
import { payApplications } from '../utils/api';
import { useApi } from '../hooks/useApi';
import { LoadingSpinner, ErrorState } from '../components/LoadingSpinner';
import { formatCurrency, formatCurrencyFull, formatPercent, formatDate } from '../utils/format';
import type { PayAppStatus } from '../types';

const statusConfig: Record<PayAppStatus, { label: string; class: string; icon: React.ReactNode }> = {
  draft: { label: 'Draft', class: 'status--draft', icon: <FileText size={14} /> },
  submitted: { label: 'Submitted', class: 'status--submitted', icon: <Send size={14} /> },
  approved: { label: 'Approved', class: 'status--approved', icon: <CheckCircle2 size={14} /> },
  paid: { label: 'Paid', class: 'status--paid', icon: <DollarSign size={14} /> },
  rejected: { label: 'Rejected', class: 'status--rejected', icon: <AlertCircle size={14} /> },
  'revision-requested': { label: 'Revision Requested', class: 'status--revision', icon: <Clock size={14} /> },
};

export default function PayApplications() {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: rawData, loading, error, refetch } = useApi(() => payApplications.list());
  const items = (rawData as any)?.data || [];

  if (loading) return <LoadingSpinner message="Loading pay applications..." />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const totalCurrentDue = items.reduce((s: number, pa: any) => s + pa.currentPaymentDue, 0);
  const totalRetainage = items.reduce((s: number, pa: any) => s + pa.retainageAmount, 0);

  const handleSubmitToGC = async (id: string) => {
    try {
      await payApplications.updateStatus(id, 'submitted');
      refetch();
    } catch (err) {
      console.error('Failed to submit pay application:', err);
    }
  };

  const handleMarkAsPaid = async (id: string) => {
    try {
      await payApplications.updateStatus(id, 'paid');
      refetch();
    } catch (err) {
      console.error('Failed to mark as paid:', err);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Pay Applications</h1>
          <p className="page-subtitle">
            AIA G702/G703 | {items.length} applications | {formatCurrency(totalCurrentDue)} current period
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline">
            <FileText size={16} />
            Generate New
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="pa-summary">
        <div className="pa-summary-card">
          <span className="pa-summary-label">Current Period Billing</span>
          <span className="pa-summary-value">{formatCurrency(totalCurrentDue)}</span>
        </div>
        <div className="pa-summary-card">
          <span className="pa-summary-label">Total Retainage Held</span>
          <span className="pa-summary-value">{formatCurrency(totalRetainage)}</span>
        </div>
        <div className="pa-summary-card">
          <span className="pa-summary-label">Drafts Ready</span>
          <span className="pa-summary-value">{items.filter((p: any) => p.status === 'draft').length}</span>
        </div>
        <div className="pa-summary-card">
          <span className="pa-summary-label">Awaiting Payment</span>
          <span className="pa-summary-value">{items.filter((p: any) => p.status === 'approved').length}</span>
        </div>
      </div>

      {/* Pay App List */}
      <div className="pa-list">
        {items.map((pa: any) => {
          const isExpanded = expandedId === pa.id;
          const pctComplete = (pa.completedToDate / pa.adjustedContractSum) * 100;

          return (
            <div key={pa.id} className={`pa-card ${isExpanded ? 'pa-card--expanded' : ''}`}>
              <div className="pa-card-header" onClick={() => setExpandedId(isExpanded ? null : pa.id)}>
                <div className="pa-card-left">
                  <div className="pa-number">
                    <span className="pa-app-num">#{pa.applicationNumber}</span>
                    {pa.aiGenerated && (
                      <span className="ai-badge" title={`AI confidence: ${pa.aiConfidence}%`}>
                        <Sparkles size={12} /> AI Generated
                      </span>
                    )}
                  </div>
                  <div className="pa-project-info">
                    <span className="pa-project-name">{pa.projectName}</span>
                    <span className="pa-gc">{pa.gcName}</span>
                  </div>
                </div>

                <div className="pa-card-center">
                  <div className="pa-period">
                    {formatDate(pa.periodFrom)} - {formatDate(pa.periodTo)}
                  </div>
                </div>

                <div className="pa-card-right">
                  <span className="pa-amount">{formatCurrency(pa.currentPaymentDue)}</span>
                  <span className={`status-badge ${statusConfig[pa.status as PayAppStatus].class}`}>
                    {statusConfig[pa.status as PayAppStatus].icon}
                    {statusConfig[pa.status as PayAppStatus].label}
                  </span>
                  {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
              </div>

              {isExpanded && (
                <div className="pa-card-detail">
                  {/* G702 Summary */}
                  <div className="g702-summary">
                    <h4>AIA G702 - Application Summary</h4>
                    <div className="g702-grid">
                      <div className="g702-row">
                        <span>1. Original Contract Sum</span>
                        <span>{formatCurrencyFull(pa.contractSum)}</span>
                      </div>
                      <div className="g702-row">
                        <span>2. Net Change by Change Orders</span>
                        <span>{formatCurrencyFull(pa.changeOrderTotal)}</span>
                      </div>
                      <div className="g702-row g702-row--bold">
                        <span>3. Contract Sum to Date</span>
                        <span>{formatCurrencyFull(pa.adjustedContractSum)}</span>
                      </div>
                      <div className="g702-row">
                        <span>4. Total Completed & Stored to Date</span>
                        <span>{formatCurrencyFull(pa.completedToDate)}</span>
                      </div>
                      <div className="g702-row">
                        <span>5. Retainage ({pa.retainagePercent}%)</span>
                        <span>{formatCurrencyFull(pa.retainageAmount)}</span>
                      </div>
                      <div className="g702-row">
                        <span>6. Total Earned Less Retainage</span>
                        <span>{formatCurrencyFull(pa.completedToDate - pa.retainageAmount)}</span>
                      </div>
                      <div className="g702-row">
                        <span>7. Less Previous Certificates for Payment</span>
                        <span>{formatCurrencyFull(pa.previousPayments)}</span>
                      </div>
                      <div className="g702-row g702-row--highlight">
                        <span>8. Current Payment Due</span>
                        <span>{formatCurrencyFull(pa.currentPaymentDue)}</span>
                      </div>
                      <div className="g702-row">
                        <span>9. Balance to Finish</span>
                        <span>{formatCurrencyFull(pa.balanceToFinish)}</span>
                      </div>
                    </div>
                    <div className="g702-progress">
                      <span>{formatPercent(pctComplete)} complete</span>
                      <div className="progress-bar-bg">
                        <div className="progress-bar-fill" style={{ width: `${pctComplete}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* G703 Schedule of Values */}
                  <div className="g703-table-wrap">
                    <h4>AIA G703 - Continuation Sheet (Schedule of Values)</h4>
                    <table className="g703-table">
                      <thead>
                        <tr>
                          <th>Item #</th>
                          <th>Description of Work</th>
                          <th className="text-right">Scheduled Value</th>
                          <th className="text-right">Previous</th>
                          <th className="text-right">This Period</th>
                          <th className="text-right">Materials Stored</th>
                          <th className="text-right">% Complete</th>
                          <th className="text-right">Retainage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pa.lines.map((line: any) => (
                          <tr key={line.id}>
                            <td>{line.itemNumber}</td>
                            <td>{line.description}</td>
                            <td className="text-right">{formatCurrency(line.scheduledValue)}</td>
                            <td className="text-right">{formatCurrency(line.previouslyBilled)}</td>
                            <td className="text-right font-medium">{formatCurrency(line.currentBilled)}</td>
                            <td className="text-right">{formatCurrency(line.storedMaterial)}</td>
                            <td className="text-right">{formatPercent(line.percentComplete)}</td>
                            <td className="text-right">{formatCurrency(line.retainage)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pa-card-actions">
                    {pa.status === 'draft' && (
                      <>
                        <button className="btn btn-primary" onClick={() => handleSubmitToGC(pa.id)}><Send size={14} /> Submit to GC</button>
                        <button className="btn btn-outline"><Eye size={14} /> Preview PDF</button>
                      </>
                    )}
                    {pa.status === 'submitted' && (
                      <button className="btn btn-outline"><Clock size={14} /> Awaiting Approval</button>
                    )}
                    {pa.status === 'approved' && (
                      <button className="btn btn-outline" onClick={() => handleMarkAsPaid(pa.id)}><DollarSign size={14} /> Mark as Paid</button>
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
