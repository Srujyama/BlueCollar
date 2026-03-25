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
} from 'lucide-react';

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
          <div className="company-avatar">AC</div>
          <div>
            <span className="company-name">Apex Concrete LLC</span>
            <span className="company-detail">Austin, TX</span>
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
          <div className="sidebar-stats">
            <span>4 active projects</span>
            <span>2 alerts</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="top-bar">
          <div className="top-bar-left">
            <BreadcrumbTrail />
          </div>
          <div className="top-bar-right">
            <button className="notification-btn">
              <Bell size={18} />
              <span className="notification-badge">3</span>
            </button>
            <div className="user-avatar">JR</div>
          </div>
        </header>
        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function BreadcrumbTrail() {
  return (
    <div className="breadcrumb">
      <span className="breadcrumb-item">Apex Concrete LLC</span>
    </div>
  );
}
