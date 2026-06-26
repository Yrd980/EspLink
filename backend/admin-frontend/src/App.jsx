import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store';
import AppLayout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AdminPlaceholder from './pages/AdminPlaceholder';

function RequireAuth({ children }) {
  const token = useAuthStore((s) => s.token);
  return token ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="cases" element={<AdminPlaceholder title="Cases" />} />
          <Route path="case-deployments" element={<AdminPlaceholder title="Case Deployments" />} />
          <Route path="mall-recommendations" element={<AdminPlaceholder title="Mall Recommendations" />} />
          <Route path="media-assets" element={<AdminPlaceholder title="Media Assets" />} />
          <Route path="devices" element={<AdminPlaceholder title="Devices" />} />
          <Route path="ota" element={<AdminPlaceholder title="OTA" />} />
          <Route path="audit" element={<AdminPlaceholder title="Audit Log" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
