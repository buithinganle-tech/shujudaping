import { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import RouteFallback from './components/RouteFallback';

const AdminPage = lazy(() => import('./pages/AdminPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const OperationConsole = lazy(() => import('./pages/OperationConsole'));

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
    <Suspense fallback={<RouteFallback label="Loading page..." variant="overlay" />}>
      <Routes>
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/console" element={<OperationConsole />} />
        <Route path="/" element={<Dashboard />} />
      </Routes>
    </Suspense>
  );
}

export default App;

