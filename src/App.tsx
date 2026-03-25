import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import PayApplications from './pages/PayApplications';
import ChangeOrders from './pages/ChangeOrders';
import Compliance from './pages/Compliance';
import LienWaivers from './pages/LienWaivers';
import Receivables from './pages/Receivables';
import Agent from './pages/Agent';
import Settings from './pages/Settings';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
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
    </BrowserRouter>
  );
}

export default App;
