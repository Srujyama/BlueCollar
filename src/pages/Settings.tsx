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
import { settings } from '../utils/api';
import { useApi } from '../hooks/useApi';
import { LoadingSpinner, ErrorState } from '../components/LoadingSpinner';

const integrationIconMap: Record<string, React.ReactNode> = {
  'QuickBooks Desktop': <CreditCard size={20} />,
  'Email (Microsoft 365)': <Mail size={20} />,
  'Phone / SMS (Twilio)': <Phone size={20} />,
  'Procore': <Building2 size={20} />,
  'Dropbox / SharePoint': <Link2 size={20} />,
};

function getIntegrationIcon(name: string): React.ReactNode {
  return integrationIconMap[name] || <Link2 size={20} />;
}

export default function Settings() {
  const { data: companyData, loading: companyLoading, error: companyError, refetch: refetchCompany } = useApi(() => settings.getCompany());
  const { data: integData, loading: integLoading, error: integError, refetch: refetchInteg } = useApi(() => settings.getIntegrations());
  const { data: teamData, loading: teamLoading, error: teamError, refetch: refetchTeam } = useApi(() => settings.getTeam());

  const company = (companyData as any)?.data || {};
  const integrations = (integData as any)?.data || [];
  const team = (teamData as any)?.data || [];

  const loading = companyLoading || integLoading || teamLoading;
  const error = companyError || integError || teamError;

  if (loading) return <LoadingSpinner message="Loading settings..." />;
  if (error) return <ErrorState message={error} onRetry={() => { refetchCompany(); refetchInteg(); refetchTeam(); }} />;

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
              <input type="text" defaultValue={company.name || ''} readOnly />
            </div>
            <div className="settings-field">
              <label>Address</label>
              <input type="text" defaultValue={company.address || ''} readOnly />
            </div>
            <div className="settings-field">
              <label>Primary Trade</label>
              <input type="text" defaultValue={company.primaryTrade || ''} readOnly />
            </div>
            <div className="settings-field">
              <label>Employee Count</label>
              <input type="text" defaultValue={company.employeeCount || ''} readOnly />
            </div>
            <div className="settings-field">
              <label>Primary Contact</label>
              <input type="text" defaultValue={company.primaryContact || ''} readOnly />
            </div>
            <div className="settings-field">
              <label>Email</label>
              <input type="text" defaultValue={company.email || ''} readOnly />
            </div>
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section className="settings-section">
        <h2><Link2 size={18} /> Integrations</h2>
        <div className="integrations-grid">
          {integrations.map((integ: any) => (
            <div key={integ.name || integ.id} className={`integration-card ${integ.connected ? 'integration-card--connected' : ''}`}>
              <div className="integration-header">
                <div className="integration-icon">{getIntegrationIcon(integ.name)}</div>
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
            {team.map((member: any) => (
              <TeamMember
                key={member.id || member.email}
                name={member.name || `${member.firstName || ''} ${member.lastName || ''}`.trim()}
                role={member.role || ''}
                email={member.email || ''}
                initials={
                  member.initials ||
                  (member.name || `${member.firstName || ''} ${member.lastName || ''}`)
                    .split(' ')
                    .map((n: string) => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)
                }
              />
            ))}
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
