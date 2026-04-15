import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import PayApplications from './pages/PayApplications';
import ChangeOrders from './pages/ChangeOrders';
import Compliance from './pages/Compliance';
import LienWaivers from './pages/LienWaivers';
import Receivables from './pages/Receivables';
import Agent from './pages/Agent';
import Settings from './pages/Settings';
import { LoadingSpinner } from './components/LoadingSpinner';
import './App.css';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <div className="app-loading"><LoadingSpinner message="Starting Bobby..." /></div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <div className="app-loading"><LoadingSpinner message="Starting Bobby..." /></div>;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route index element={<Dashboard />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:id" element={<Projects />} />
            <Route path="pay-applications" element={<PayApplications />} />
            <Route path="change-orders" element={<ChangeOrders />} />
            <Route path="compliance" element={<Compliance />} />
            <Route path="lien-waivers" element={<LienWaivers />} />
            <Route path="receivables" element={<Receivables />} />
            <Route path="agent" element={<Agent />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
