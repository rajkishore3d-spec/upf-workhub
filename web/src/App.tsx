import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import OwnerLayout from './layouts/OwnerLayout';
import EmployeeLayout from './layouts/EmployeeLayout';
import OwnerDashboard from './pages/owner/OwnerDashboard';
import OwnerEmployees from './pages/owner/OwnerEmployees';
import OwnerEmployeeDetail from './pages/owner/OwnerEmployeeDetail';
import OwnerTasks from './pages/owner/OwnerTasks';
import OwnerScreenshots from './pages/owner/OwnerScreenshots';
import OwnerPerformance from './pages/owner/OwnerPerformance';
import OwnerReports from './pages/owner/OwnerReports';
import OwnerSettings from './pages/owner/OwnerSettings';
import OwnerAttendance from './pages/owner/OwnerAttendance';
import OwnerSubmissions from './pages/owner/OwnerSubmissions';

// Unique Dedicated PRD Component Views
import OwnerLiveWorkBoard from './pages/owner/OwnerLiveWorkBoard';
import OwnerTopPerformers from './pages/owner/OwnerTopPerformers';
import OwnerWorkload from './pages/owner/OwnerWorkload';
import OwnerIncentives from './pages/owner/OwnerIncentives';
import OwnerNeedsAttention from './pages/owner/OwnerNeedsAttention';
import OwnerAuditLogs from './pages/owner/OwnerAuditLogs';
import OwnerAgentStatus from './pages/owner/OwnerAgentStatus';
import OwnerDeviceHealth from './pages/owner/OwnerDeviceHealth';

import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import EmployeeTasks from './pages/employee/EmployeeTasks';
import EmployeeActivity from './pages/employee/EmployeeActivity';
import EmployeeScreenshots from './pages/employee/EmployeeScreenshots';
import EmployeePerformance from './pages/employee/EmployeePerformance';
import EmployeeProfile from './pages/employee/EmployeeProfile';
import EmployeeNotifications from './pages/employee/EmployeeNotifications';
import EmployeeGoals from './pages/employee/EmployeeGoals';
import EmployeeAgentApp from './pages/agent/EmployeeAgentApp';
import ServerStatusGate from './components/ServerStatusGate';

function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#0f172a', color: '#94a3b8', fontSize: '1rem' }}>Loading HRC WorkHub...</div>;

  return (
    <Routes>
      {/* Standalone Desktop Agent Interface Route */}
      <Route path="/agent-app" element={<EmployeeAgentApp />} />

      {!user ? (
        <Route path="*" element={<LoginPage />} />
      ) : user.role === 'owner' ? (
        <>
          <Route path="/" element={<OwnerLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<OwnerDashboard />} />
            <Route path="live-work-board" element={<OwnerLiveWorkBoard />} />
            <Route path="employees" element={<OwnerEmployees />} />
            <Route path="employees/:id" element={<OwnerEmployeeDetail />} />
            <Route path="tasks" element={<OwnerTasks />} />
            <Route path="submissions" element={<OwnerSubmissions />} />
            <Route path="screenshots" element={<OwnerScreenshots />} />
            <Route path="attendance" element={<OwnerAttendance />} />
            <Route path="performance" element={<OwnerPerformance />} />
            <Route path="performance/top" element={<OwnerTopPerformers />} />
            <Route path="reports" element={<OwnerReports />} />
            <Route path="workload" element={<OwnerWorkload />} />
            <Route path="incentives" element={<OwnerIncentives />} />
            <Route path="needs-attention" element={<OwnerNeedsAttention />} />
            <Route path="audit-logs" element={<OwnerAuditLogs />} />
            <Route path="agent-status" element={<OwnerAgentStatus />} />
            <Route path="device-health" element={<OwnerDeviceHealth />} />
            <Route path="settings" element={<OwnerSettings />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </>
      ) : (
        <>
          <Route path="/" element={<EmployeeLayout />}>
            <Route index element={<Navigate to="/my-dashboard" replace />} />
            <Route path="my-dashboard" element={<EmployeeDashboard />} />
            <Route path="my-tasks" element={<EmployeeTasks />} />
            <Route path="my-activity" element={<EmployeeActivity />} />
            <Route path="my-screenshots" element={<EmployeeScreenshots />} />
            <Route path="my-performance" element={<EmployeePerformance />} />
            <Route path="my-goals" element={<EmployeeGoals />} />
            <Route path="notifications" element={<EmployeeNotifications />} />
            <Route path="profile" element={<EmployeeProfile />} />
          </Route>
          <Route path="*" element={<Navigate to="/my-dashboard" replace />} />
        </>
      )}
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
        <ServerStatusGate />
      </AuthProvider>
    </Router>
  );
}
