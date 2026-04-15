import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  MapPin,
  Calendar,
  ChevronRight,
  Search,
  Filter,
  Building2,

} from 'lucide-react';
import { projects } from '../utils/api';
import { useApi } from '../hooks/useApi';
import { LoadingSpinner, ErrorState } from '../components/LoadingSpinner';
import { formatCurrency, formatPercent, formatDate } from '../utils/format';
import type { ProjectStatus } from '../types';

const statusConfig: Record<ProjectStatus, { label: string; class: string }> = {
  active: { label: 'Active', class: 'status--active' },
  completed: { label: 'Completed', class: 'status--completed' },
  'on-hold': { label: 'On Hold', class: 'status--on-hold' },
  bidding: { label: 'Bidding', class: 'status--bidding' },
};

export default function Projects() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');

  const { data: rawData, loading, error, refetch } = useApi(() => projects.list());
  const items = (rawData as any)?.data || [];

  if (loading) return <LoadingSpinner message="Loading projects..." />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const filtered = items.filter((p: any) => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.gcName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalContract = items.reduce((s: number, p: any) => s + p.contractAmount, 0);
  const totalBilled = items.reduce((s: number, p: any) => s + p.billedToDate, 0);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p className="page-subtitle">
            {items.length} projects | {formatCurrency(totalContract)} total contract value | {formatPercent((totalBilled / totalContract) * 100)} billed
          </p>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search projects or GCs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-pills">
          <Filter size={14} />
          {(['all', 'active', 'on-hold', 'completed', 'bidding'] as const).map((s) => (
            <button
              key={s}
              className={`pill ${statusFilter === s ? 'pill--active' : ''}`}
              onClick={() => setStatusFilter(s)}
            >
              {s === 'all' ? 'All' : statusConfig[s].label}
            </button>
          ))}
        </div>
      </div>

      <div className="projects-grid">
        {filtered.map((project: any) => {
          const pctBilled = (project.billedToDate / project.contractAmount) * 100;
          return (
            <div key={project.id} className="project-card">
              <div className="project-card-header">
                <div className="project-card-title-row">
                  <FolderKanban size={18} />
                  <h3>{project.name}</h3>
                </div>
                <span className={`status-badge ${statusConfig[project.status as ProjectStatus].class}`}>
                  {statusConfig[project.status as ProjectStatus].label}
                </span>
              </div>

              <div className="project-card-meta">
                <span><Building2 size={14} /> {project.gcName}</span>
                <span><MapPin size={14} /> {project.address}</span>
                <span><Calendar size={14} /> {formatDate(project.startDate)} - {formatDate(project.expectedEnd)}</span>
              </div>

              <div className="project-card-financials">
                <div className="financial-row">
                  <span className="fin-label">Contract</span>
                  <span className="fin-value">{formatCurrency(project.contractAmount)}</span>
                </div>
                <div className="financial-row">
                  <span className="fin-label">Billed</span>
                  <span className="fin-value">{formatCurrency(project.billedToDate)}</span>
                </div>
                <div className="financial-row">
                  <span className="fin-label">Retainage</span>
                  <span className="fin-value">{formatCurrency(project.retainageHeld)}</span>
                </div>
              </div>

              <div className="progress-bar-container">
                <div className="progress-bar-bg">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${Math.min(pctBilled, 100)}%` }}
                  />
                </div>
                <div className="progress-bar-labels">
                  <span>{formatPercent(pctBilled)} billed</span>
                  <span>{formatCurrency(project.contractAmount - project.billedToDate)} remaining</span>
                </div>
              </div>

              <div className="project-card-footer">
                <div className="trade-tag">{project.trade.replace('-', ' ')}</div>
                <span className="project-number">{project.projectNumber}</span>
                <Link to={`/projects/${project.id}`} className="card-link">
                  Details <ChevronRight size={14} />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
