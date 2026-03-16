import { Routes, Route } from 'react-router-dom';
import AdminPage from './pages/AdminPage';
import Dashboard from './pages/Dashboard';
import OperationConsole from './pages/OperationConsole';

export interface CompanyMetric {
  id: string;
  branch_name: string;
  daily_revenue: number;
  project_progress: number;
  passenger_flow: number;
  charter_revenue: number;
  social_engagement: number;
  safety_days: number;
  is_active: boolean;
  updated_at: string;
}

export interface LogEntry {
  id: string;
  message: string;
  timestamp: string;
}

function App() {
  return (
    <Routes>
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/console" element={<OperationConsole />} />
      <Route path="/" element={<Dashboard />} />
    </Routes>
  );
}

export default App;
