import axios from 'axios';
import { useAuthStore } from '../store';

const api = axios.create({ baseURL: '/api/admin', timeout: 15000 });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(err.response?.data || err);
  }
);

export const getMe = () => api.get('/auth/me');

// Devices
export const getDevices = (params) => api.get('/devices', { params });

// Cases
export const getCases = (params) => api.get('/cases', { params });
export const getCaseDeployments = (params) => api.get('/case-deployments', { params });

// Mall recommendations
export const getMallRecommendations = (params) => api.get('/mall-recommendations', { params });

// Media assets
export const getMediaAssets = (params) => api.get('/media-assets', { params });

// OTA
export const getFirmwareReleases = (params) => api.get('/ota/releases', { params });

// Audit
export const getAuditLogs = (params) => api.get('/audit/logs', { params });

export default api;
