import axios from 'axios';
import { classifyError, reportServerIssue, reportServerOk } from './serverStatus';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export const api = axios.create({
  baseURL: `${BASE}/api`,
  timeout: 15000, // after this the server-status screen is shown
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('hrc_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => { reportServerOk(); return res; },
  err => {
    const issue = classifyError(err);
    if (issue) reportServerIssue(issue); else reportServerOk(); // any real HTTP answer means the server is alive
    if (err.response?.status === 401) {
      localStorage.removeItem('hrc_token');
      localStorage.removeItem('hrc_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);
