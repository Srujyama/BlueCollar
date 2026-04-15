import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { HardHat, LogIn, UserPlus } from 'lucide-react';

export default function Login() {
  const { login, register, error, clearError, isLoading } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('jim@apexconcrete.com');
  const [password, setPassword] = useState('password123');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [companyName, setCompanyName] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ email, password, firstName, lastName, companyName });
      }
    } catch {
      // error is set in context
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <HardHat size={36} />
          <div>
            <h1>Bobby</h1>
            <p>AI Back-Office for Subcontractors</p>
          </div>
        </div>

        <div className="login-tabs">
          <button
            className={`login-tab ${mode === 'login' ? 'login-tab--active' : ''}`}
            onClick={() => { setMode('login'); clearError(); }}
          >
            <LogIn size={14} /> Sign In
          </button>
          <button
            className={`login-tab ${mode === 'register' ? 'login-tab--active' : ''}`}
            onClick={() => { setMode('register'); clearError(); }}
          >
            <UserPlus size={14} /> Register
          </button>
        </div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          {mode === 'register' && (
            <>
              <div className="login-field">
                <label>Company Name</label>
                <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Apex Concrete LLC" required />
              </div>
              <div className="login-row">
                <div className="login-field">
                  <label>First Name</label>
                  <input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Jim" required />
                </div>
                <div className="login-field">
                  <label>Last Name</label>
                  <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Rodriguez" required />
                </div>
              </div>
            </>
          )}
          <div className="login-field">
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jim@apexconcrete.com" required />
          </div>
          <div className="login-field">
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password123" required />
          </div>
          <button type="submit" className="btn btn-primary login-submit" disabled={isLoading}>
            {isLoading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {mode === 'login' && (
          <p className="login-hint">
            Demo: <code>jim@apexconcrete.com</code> / <code>password123</code>
          </p>
        )}
      </div>
    </div>
  );
}
