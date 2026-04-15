import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  FileText,
  ArrowLeftRight,
  ShieldCheck,
  FileSignature,
  DollarSign,
  Bot,
  Settings,
  HardHat,
  Bell,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/projects', icon: FolderKanban, label: 'Projects' },
  { to: '/pay-applications', icon: FileText, label: 'Pay Applications' },
  { to: '/change-orders', icon: ArrowLeftRight, label: 'Change Orders' },
  { to: '/compliance', icon: ShieldCheck, label: 'Compliance' },
  { to: '/lien-waivers', icon: FileSignature, label: 'Lien Waivers' },
  { to: '/receivables', icon: DollarSign, label: 'Receivables' },
  { to: '/agent', icon: Bot, label: 'AI Agent' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function Layout() {
  const { user, company, logout } = useAuth();

  const initials = user
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : '??';

  const companyInitials = company
    ? company.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : '??';

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <HardHat size={28} />
          <div>
            <span className="brand-name">Bobby</span>
            <span className="brand-tagline">Back-Office AI</span>
          </div>
        </div>

        <div className="sidebar-company">
          <div className="company-avatar">{companyInitials}</div>
          <div>
            <span className="company-name">{company?.name || 'Loading...'}</span>
            <span className="company-detail">{user?.email || ''}</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'nav-item--active' : ''}`
              }
            >
              <item.icon size={18} />
              <span>{item.label}</span>
              <ChevronRight size={14} className="nav-chevron" />
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="agent-status">
            <div className="status-dot status-dot--online" />
            <span>Bobby is monitoring</span>
          </div>
          <button className="nav-item" onClick={logout} style={{ border: 'none', cursor: 'pointer', width: '100%' }}>
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="top-bar">
          <div className="top-bar-left">
            <div className="breadcrumb">
              <span className="breadcrumb-item">{company?.name || 'Bobby'}</span>
            </div>
          </div>
          <div className="top-bar-right">
            <button className="notification-btn">
              <Bell size={18} />
            </button>
            <div className="user-avatar" title={user ? `${user.firstName} ${user.lastName}` : ''}>{initials}</div>
          </div>
        </header>
        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
