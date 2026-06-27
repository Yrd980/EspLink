import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuthStore } from './store';
import AppLayout from './components/Layout';
import LoginPage from './pages/Login';
import DashboardPage from './pages/Dashboard';
import DevicesPage from './pages/Devices';
import UsersPage from './pages/Users';
import CasesPage from './pages/Cases';
import CaseDeploymentsPage from './pages/CaseDeployments';
import MallRecommendationsPage from './pages/MallRecommendations';
import MediaAssetsPage from './pages/MediaAssets';
import OtaReleasesPage from './pages/OtaReleases';
import AuditLogsPage from './pages/AuditLogs';

function RequireAuth({ children }: { children: ReactNode }) {
  const token = useAuthStore((state) => state.token);
  return token ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="devices" element={<DevicesPage />} />
          <Route path="cases" element={<CasesPage />} />
          <Route path="case-deployments" element={<CaseDeploymentsPage />} />
          <Route path="mall-recommendations" element={<MallRecommendationsPage />} />
          <Route path="media-assets" element={<MediaAssetsPage />} />
          <Route path="ota" element={<OtaReleasesPage />} />
          <Route path="audit" element={<AuditLogsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
