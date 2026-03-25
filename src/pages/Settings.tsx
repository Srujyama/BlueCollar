import {
  Link2,
  Mail,
  Phone,
  Building2,
  CreditCard,
  Shield,
  Bell,
  Users,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from 'lucide-react';

const integrations = [
  {
    name: 'QuickBooks Desktop',
    description: 'Sync invoices, payments, and job costing data',
    icon: <CreditCard size={20} />,
    connected: true,
    lastSync: 'Mar 25, 2026 at 6:00 AM',
  },
  {
    name: 'Email (Microsoft 365)',
    description: 'Monitor incoming GC communications, auto-file documents',
    icon: <Mail size={20} />,
    connected: true,
    lastSync: 'Mar 25, 2026 at 8:15 AM',
  },
  {
    name: 'Phone / SMS (Twilio)',
    description: 'Receive voice memos and texts from field crews',
    icon: <Phone size={20} />,
    connected: true,
    lastSync: 'Active',
  },
  {
    name: 'Procore',
    description: 'Pull project data, submittals, and RFIs',
    icon: <Building2 size={20} />,
    connected: false,
    lastSync: null,
  },
  {
    name: 'Dropbox / SharePoint',
    description: 'Sync contracts, drawings, and compliance documents',
    icon: <Link2 size={20} />,
    connected: true,
    lastSync: 'Mar 24, 2026 at 11:30 PM',
  },
];

export default function Settings() {
  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="page-subtitle">Manage integrations, company profile, and Bobby's behavior</p>
        </div>
      </div>

      {/* Company Profile */}
      <section className="settings-section">
        <h2><Building2 size={18} /> Company Profile</h2>
        <div className="settings-card">
          <div className="settings-grid">
            <div className="settings-field">
              <label>Company Name</label>
              <input type="text" defaultValue="Apex Concrete LLC" readOnly />
            </div>
            <div className="settings-field">
              <label>Address</label>
              <input type="text" defaultValue="4200 Industrial Blvd, Austin, TX 78745" readOnly />
            </div>
            <div className="settings-field">
              <label>Primary Trade</label>
              <input type="text" defaultValue="Concrete / Structural" readOnly />
            </div>
            <div className="settings-field">
              <label>Employee Count</label>
              <input type="text" defaultValue="42" readOnly />
            </div>
            <div className="settings-field">
              <label>Primary Contact</label>
              <input type="text" defaultValue="Jim Rodriguez, Owner" readOnly />
            </div>
            <div className="settings-field">
              <label>Email</label>
              <input type="text" defaultValue="jim@apexconcrete.com" readOnly />
            </div>
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section className="settings-section">
        <h2><Link2 size={18} /> Integrations</h2>
        <div className="integrations-grid">
          {integrations.map((integ) => (
            <div key={integ.name} className={`integration-card ${integ.connected ? 'integration-card--connected' : ''}`}>
              <div className="integration-header">
                <div className="integration-icon">{integ.icon}</div>
                <div className="integration-info">
                  <h4>{integ.name}</h4>
                  <p>{integ.description}</p>
                </div>
                <div className={`integration-status ${integ.connected ? 'integration-status--on' : 'integration-status--off'}`}>
                  {integ.connected ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  {integ.connected ? 'Connected' : 'Not Connected'}
                </div>
              </div>
              {integ.connected && integ.lastSync && (
                <div className="integration-sync">
                  Last sync: {integ.lastSync}
                </div>
              )}
              <div className="integration-actions">
                {integ.connected ? (
                  <>
                    <button className="btn btn-sm btn-outline">Configure</button>
                    <button className="btn btn-sm btn-ghost">Disconnect</button>
                  </>
                ) : (
                  <button className="btn btn-sm btn-primary">
                    <ExternalLink size={12} /> Connect
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bobby Configuration */}
      <section className="settings-section">
        <h2><Shield size={18} /> Bobby AI Configuration</h2>
        <div className="settings-card">
          <div className="settings-toggle-list">
            <ToggleRow
              label="Auto-generate pay applications"
              description="Bobby will draft pay apps based on field completion updates each billing period"
              defaultOn={true}
            />
            <ToggleRow
              label="Auto-send chase emails"
              description="Bobby will automatically send payment reminders at 15, 30, 45, and 60 days overdue"
              defaultOn={false}
            />
            <ToggleRow
              label="Compliance expiry alerts"
              description="Get notified 30, 14, and 7 days before documents expire"
              defaultOn={true}
            />
            <ToggleRow
              label="Voice memo to change order"
              description="Automatically convert incoming voice memos and texts into draft change orders"
              defaultOn={true}
            />
            <ToggleRow
              label="Lien waiver tracking"
              description="Track conditional and unconditional waivers for every payment cycle"
              defaultOn={true}
            />
            <ToggleRow
              label="Daily briefing email"
              description="Receive a morning summary email with action items and cash flow status"
              defaultOn={true}
            />
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="settings-section">
        <h2><Bell size={18} /> Notification Preferences</h2>
        <div className="settings-card">
          <div className="settings-toggle-list">
            <ToggleRow label="Email notifications" description="Receive alerts via email" defaultOn={true} />
            <ToggleRow label="SMS notifications" description="Receive urgent alerts via text message" defaultOn={true} />
            <ToggleRow label="In-app notifications" description="Show notification badges and alerts in Bobby" defaultOn={true} />
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="settings-section">
        <h2><Users size={18} /> Team</h2>
        <div className="settings-card">
          <div className="team-list">
            <TeamMember name="Jim Rodriguez" role="Owner / Admin" email="jim@apexconcrete.com" initials="JR" />
            <TeamMember name="Sarah Rodriguez" role="Office Manager" email="sarah@apexconcrete.com" initials="SR" />
            <TeamMember name="Mike Torres" role="Foreman (Field)" email="mike@apexconcrete.com" initials="MT" />
            <TeamMember name="Carlos Vega" role="Foreman (Field)" email="carlos@apexconcrete.com" initials="CV" />
          </div>
        </div>
      </section>
    </div>
  );
}

function ToggleRow({ label, description, defaultOn }: { label: string; description: string; defaultOn: boolean }) {
  return (
    <div className="toggle-row">
      <div className="toggle-info">
        <span className="toggle-label">{label}</span>
        <span className="toggle-desc">{description}</span>
      </div>
      <label className="toggle-switch">
        <input type="checkbox" defaultChecked={defaultOn} />
        <span className="toggle-slider" />
      </label>
    </div>
  );
}

function TeamMember({ name, role, email, initials }: { name: string; role: string; email: string; initials: string }) {
  return (
    <div className="team-member">
      <div className="team-avatar">{initials}</div>
      <div className="team-info">
        <span className="team-name">{name}</span>
        <span className="team-role">{role}</span>
      </div>
      <span className="team-email">{email}</span>
    </div>
  );
}
