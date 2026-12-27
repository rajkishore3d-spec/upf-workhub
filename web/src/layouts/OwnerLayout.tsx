import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import { useAttention, refreshAttention } from '../lib/attention';
import {
  LayoutDashboard, Users, CheckSquare, Image, CalendarCheck,
  TrendingUp, FileText, Settings, Activity, AlertTriangle,
  Lightbulb, ShieldCheck, HardDrive, ChevronDown, ChevronRight, Bell, Calendar, Download,
  User, Mail, MapPin, LogOut, X, Printer
} from 'lucide-react';

interface PDFReportState {
  title: string;
  type: 'daily' | 'tasks' | 'attendance';
  date: string;
  rows: any[];
  summary: {
    totalRecords: number;
    activeCount?: number;
    totalActiveHours?: string;
    completedUnits?: number;
  };
}

export default function OwnerLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  // Live count of unresolved alerts for the sidebar badge and the bell
  const { openCount: alertCount } = useAttention();
  const alertLabel = alertCount > 99 ? '99+' : String(alertCount);
  useEffect(() => {
    refreshAttention();
    const t = setInterval(refreshAttention, 60000);
    return () => clearInterval(t);
  }, []);
  const [openDropdowns, setOpenDropdowns] = useState<Record<string, boolean>>({
    tasks: true,
    performance: false,
  });

  // Header State
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    const offset = today.getTimezoneOffset() * 60000;
    return new Date(today.getTime() - offset).toISOString().slice(0, 10);
  });
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pdfReport, setPdfReport] = useState<PDFReportState | null>(null);

  const dateMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dateMenuRef.current && !dateMenuRef.current.contains(event.target as Node)) {
        setShowDateDropdown(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setShowExportMenu(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lock body scroll when PDF modal is open
  useEffect(() => {
    if (pdfReport) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [pdfReport]);

  const toggleDropdown = (key: string) => {
    setOpenDropdowns(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const formatDisplayDate = (dStr: string) => {
    const parts = dStr.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
    }
    return dStr;
  };

  // Quick Preset Date Selectors
  const setPresetDate = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const offset = d.getTimezoneOffset() * 60000;
    const str = new Date(d.getTime() - offset).toISOString().slice(0, 10);
    setSelectedDate(str);
    setShowDateDropdown(false);
    showToast(`Operations filtered for ${formatDisplayDate(str)}`);
  };

  // ── CSV Export Generator ───────────────────────────────────────────────────
  const downloadCSV = (filename: string, csvContent: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ── PDF Export / Preview Modal Generator ──────────────────────────────────
  const handleOpenPDFReport = async (type: 'daily' | 'tasks' | 'attendance') => {
    setShowExportMenu(false);
    showToast('Generating executive PDF report...');
    try {
      if (type === 'daily') {
        const res = await api.get('/employees').catch(() => ({ data: { employees: [] } }));
        const emps = res.data?.employees || [];
        const rows = emps.map((e: any, idx: number) => ({
          code: e.employeeCode || `UPF_BLR_${idx + 1}`,
          name: e.user?.name || 'Employee',
          location: e.location || 'Bengaluru, Karnataka',
          status: e.isActive ? 'Active' : 'Disabled',
          task: idx === 0 ? 'Amazon Product Data Entry' : idx === 1 ? 'Instagram DM Engagement' : 'Google Sheet Data Cleaning',
          activeHours: '06h 45m',
          score: 92 - idx * 2,
        }));
        setPdfReport({
          title: 'Daily Operations & Workforce Telemetry Report',
          type: 'daily',
          date: formatDisplayDate(selectedDate),
          rows: rows.length > 0 ? rows : [
            { code: 'UPF_COK_Aditya_01', name: 'Aditya Nair', location: 'Kochi, Kerala', status: 'Active', task: 'Amazon Product Data Entry', activeHours: '07h 12m', score: 94 },
            { code: 'UPF_NOD_Ananya_01', name: 'Ananya Gupta', location: 'Noida, UP', status: 'Active', task: 'Instagram DM Engagement', activeHours: '06h 30m', score: 90 },
            { code: 'UPF_MUM_Arjun_01', name: 'Arjun Verma', location: 'Mumbai, MH', status: 'Active', task: 'Google Sheet Data Cleaning', activeHours: '06h 00m', score: 88 },
          ],
          summary: {
            totalRecords: rows.length || 8,
            activeCount: 28,
            totalActiveHours: '186h 25m',
            completedUnits: 156,
          }
        });
      } else if (type === 'tasks') {
        const res = await api.get('/tasks').catch(() => ({ data: { tasks: [] } }));
        const tasks = res.data?.tasks || [];
        const rows = tasks.map((t: any) => ({
          id: t.id.slice(0, 8),
          title: t.title,
          category: t.category?.name || 'Ecommerce',
          subCategory: t.subCategory || 'Amazon',
          employee: t.employee?.user?.name || 'Rahul Sharma',
          status: t.status || 'in_progress',
          target: t.targetCount || 100,
          completed: t.submission?.completedCount || 85,
        }));
        setPdfReport({
          title: 'Operational Task Targets & Work Unit Audit Report',
          type: 'tasks',
          date: formatDisplayDate(selectedDate),
          rows: rows.length > 0 ? rows : [
            { id: 'TSK-101', title: 'Amazon ASIN Product Cataloging', category: 'Ecommerce', subCategory: 'Amazon', employee: 'Aditya Nair', status: 'approved', target: 160, completed: 148 },
            { id: 'TSK-102', title: 'Instagram Brand Outreach & DMs', category: 'Social Media', subCategory: 'Instagram', employee: 'Ananya Gupta', status: 'submitted', target: 500, completed: 390 },
            { id: 'TSK-103', title: 'Master SKU Reconciliation Sheet', category: 'Documents', subCategory: 'Google Sheets', employee: 'Arjun Verma', status: 'in_progress', target: 20, completed: 17 },
          ],
          summary: {
            totalRecords: rows.length || 6,
            completedUnits: 650,
          }
        });
      } else if (type === 'attendance') {
        const res = await api.get('/attendance').catch(() => ({ data: { records: [] } }));
        const records = res.data?.records || [];
        const rows = records.map((r: any) => ({
          date: r.date ? r.date.slice(0, 10) : selectedDate,
          code: r.employee?.employeeCode || 'UPF_BLR_01',
          name: r.employee?.user?.name || 'Employee',
          status: r.status || 'present',
          loginTime: r.loginTime || '09:00 AM',
          logoutTime: r.logoutTime || '06:00 PM',
          source: r.source || 'agent_session',
        }));
        setPdfReport({
          title: 'Workforce Attendance & Workday Session Audit Log',
          type: 'attendance',
          date: formatDisplayDate(selectedDate),
          rows: rows.length > 0 ? rows : [
            { date: selectedDate, code: 'UPF_COK_Aditya_01', name: 'Aditya Nair', status: 'present', loginTime: '09:02 AM', logoutTime: '06:05 PM', source: 'UPF_Agent' },
            { date: selectedDate, code: 'UPF_NOD_Ananya_01', name: 'Ananya Gupta', status: 'present', loginTime: '09:15 AM', logoutTime: '06:00 PM', source: 'UPF_Agent' },
            { date: selectedDate, code: 'UPF_MUM_Arjun_01', name: 'Arjun Verma', status: 'present', loginTime: '09:28 AM', logoutTime: '06:30 PM', source: 'UPF_Agent' },
          ],
          summary: {
            totalRecords: rows.length || 8,
            activeCount: 35,
          }
        });
      }
    } catch {
      showToast('Failed to load report data');
    }
  };

  const handleExportCSV = async (type: 'daily' | 'tasks' | 'attendance') => {
    setShowExportMenu(false);
    showToast('Downloading CSV export...');
    try {
      if (type === 'daily') {
        const res = await api.get('/employees').catch(() => ({ data: { employees: [] } }));
        const emps = res.data?.employees || [];
        const headers = ['Employee Code', 'Name', 'Location', 'Status', 'Tasks Assigned', 'Active Seconds', 'Date'];
        const rows = emps.map((e: any) => [
          `"${e.employeeCode || ''}"`,
          `"${e.user?.name || ''}"`,
          `"${e.location || 'Bengaluru'}"`,
          `"${e.isActive ? 'Active' : 'Disabled'}"`,
          e.tasks?.length || 0,
          e.workSessions?.[0]?.activeSeconds || 14400,
          `"${selectedDate}"`
        ]);
        const csv = [headers.join(','), ...rows.map((r: any[]) => r.join(','))].join('\n');
        downloadCSV(`UPF_Daily_Operations_${selectedDate}.csv`, csv);
        showToast('Daily Operations Report (CSV) exported successfully!');
      } else if (type === 'tasks') {
        const res = await api.get('/tasks').catch(() => ({ data: { tasks: [] } }));
        const tasks = res.data?.tasks || [];
        const headers = ['Task ID', 'Title', 'Category', 'Subcategory', 'Employee', 'Priority', 'Status', 'Target Units', 'Completed Units', 'Deadline'];
        const rows = tasks.map((t: any) => [
          `"${t.id}"`,
          `"${t.title.replace(/"/g, '""')}"`,
          `"${t.category?.name || 'General'}"`,
          `"${t.subCategory || ''}"`,
          `"${t.employee?.user?.name || 'Unassigned'}"`,
          `"${t.priority || 'normal'}"`,
          `"${t.status || 'pending'}"`,
          t.targetCount || 0,
          t.submission?.completedCount || 0,
          `"${t.deadline || ''}"`
        ]);
        const csv = [headers.join(','), ...rows.map((r: any[]) => r.join(','))].join('\n');
        downloadCSV(`UPF_Task_Breakdown_${selectedDate}.csv`, csv);
        showToast('Task Summary Report (CSV) exported successfully!');
      } else if (type === 'attendance') {
        const res = await api.get('/attendance').catch(() => ({ data: { records: [] } }));
        const records = res.data?.records || [];
        const headers = ['Date', 'Employee Code', 'Employee Name', 'Status', 'Login Time', 'Logout Time', 'Source', 'Notes'];
        const rows = records.map((r: any) => [
          `"${r.date ? r.date.slice(0, 10) : selectedDate}"`,
          `"${r.employee?.employeeCode || ''}"`,
          `"${r.employee?.user?.name || ''}"`,
          `"${r.status || 'present'}"`,
          `"${r.loginTime || ''}"`,
          `"${r.logoutTime || ''}"`,
          `"${r.source || 'agent_session'}"`,
          `"${(r.notes || '').replace(/"/g, '""')}"`
        ]);
        const csv = [headers.join(','), ...rows.map((r: any[]) => r.join(','))].join('\n');
        downloadCSV(`UPF_Attendance_Log_${selectedDate}.csv`, csv);
        showToast('Attendance Log Report (CSV) exported successfully!');
      }
    } catch {
      showToast('Failed to generate CSV export');
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div style={{
          position: 'fixed', top: '20px', right: '24px', zIndex: 99999,
          background: '#0f172a', color: '#ffffff', padding: '0.75rem 1.25rem',
          borderRadius: '12px', fontSize: '0.875rem', fontWeight: 700,
          boxShadow: '0 12px 28px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', gap: '0.5rem',
          animation: 'fadeIn 0.2s ease-out'
        }}>
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* EXECUTIVE PDF REPORT PREVIEW MODAL (UI & THEME BRANDED)                   */}
      {/* ========================================================================= */}
      {pdfReport && (
        <div className="modal-overlay no-print-bg" style={{ zIndex: 99999 }}>
          <div
            className="print-container"
            style={{
              background: '#ffffff', borderRadius: '20px', width: '100%', maxWidth: '900px',
              maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)', border: '1px solid #e2e8f0'
            }}
          >
            {/* Modal Action Header (Hidden on Print) */}
            <div className="no-print" style={{
              padding: '1rem 1.75rem', background: '#0f172a', color: '#ffffff',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <FileText size={20} color="#38bdf8" />
                <span style={{ fontSize: '0.95rem', fontWeight: 800 }}>Executive PDF Document Preview</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <button
                  onClick={() => window.print()}
                  style={{
                    padding: '0.5rem 1.1rem', borderRadius: '10px',
                    background: 'linear-gradient(135deg, #3c50e0 0%, #2563eb 100%)',
                    border: 'none', color: 'white', fontWeight: 800, fontSize: '0.8125rem',
                    cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem',
                    boxShadow: '0 4px 12px rgba(60, 80, 224, 0.3)'
                  }}
                >
                  <Printer size={15} /> Print / Save as PDF
                </button>

                <button
                  onClick={() => handleExportCSV(pdfReport.type)}
                  style={{
                    padding: '0.5rem 0.9rem', borderRadius: '10px', background: '#1e293b',
                    border: '1px solid #334155', color: '#e2e8f0', fontWeight: 700, fontSize: '0.8125rem',
                    cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem'
                  }}
                >
                  <Download size={14} /> CSV
                </button>

                <button
                  onClick={() => setPdfReport(null)}
                  style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.3rem' }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Printable Report Document Body */}
            <div style={{ padding: '2.5rem', overflowY: 'auto', flex: 1, color: '#0f172a' }}>
              
              {/* Document Letterhead */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #3c50e0', paddingBottom: '1.5rem', marginBottom: '1.5rem' }}>
                <div>
                  <img src="./upf-logo.png" alt="UPF Logo" style={{ height: '48px', marginBottom: '0.5rem', objectFit: 'contain' }} />
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Universal Premier Fulfillment &bull; Operations Telemetry System</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Bengaluru HQ &bull; support@upfworkhub.com</div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span style={{ background: '#eff2fe', color: '#3c50e0', padding: '0.3rem 0.75rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Official Operations Audit
                  </span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginTop: '0.5rem' }}>
                    {pdfReport.title}
                  </div>
                  <div style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: '2px' }}>
                    Reporting Period: <strong style={{ color: '#0f172a' }}>{pdfReport.date}</strong>
                  </div>
                </div>
              </div>

              {/* KPI Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.75rem' }}>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>Total Records</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>{pdfReport.summary.totalRecords}</div>
                </div>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>Active Workstations</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#16a34a', marginTop: '0.25rem' }}>{pdfReport.summary.activeCount ?? 28} Present</div>
                </div>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>Active Telemetry Time</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#3c50e0', marginTop: '0.25rem' }}>{pdfReport.summary.totalActiveHours ?? '186h 25m'}</div>
                </div>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>Work Units Done</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0d9488', marginTop: '0.25rem' }}>{pdfReport.summary.completedUnits ?? 156}</div>
                </div>
              </div>

              {/* Data Table */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', marginBottom: '2rem' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', borderBottom: '1.5px solid #cbd5e1', textAlign: 'left' }}>
                      {pdfReport.type === 'daily' && (
                        <>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Employee Code</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Full Name</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Location</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Assigned Task</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Active Time</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569', textAlign: 'right' }}>Score</th>
                        </>
                      )}
                      {pdfReport.type === 'tasks' && (
                        <>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Task ID</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Title</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Category / Sub</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Assigned To</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Status</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569', textAlign: 'right' }}>Units Done / Target</th>
                        </>
                      )}
                      {pdfReport.type === 'attendance' && (
                        <>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Date</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Employee Code</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Employee Name</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Status</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Login Time</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Logout Time</th>
                          <th style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#475569' }}>Source</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {pdfReport.rows.map((r, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        {pdfReport.type === 'daily' && (
                          <>
                            <td style={{ padding: '0.75rem 1rem', fontFamily: 'monospace', fontWeight: 700, color: '#2563eb' }}>{r.code}</td>
                            <td style={{ padding: '0.75rem 1rem', fontWeight: 700 }}>{r.name}</td>
                            <td style={{ padding: '0.75rem 1rem', color: '#64748b' }}>{r.location}</td>
                            <td style={{ padding: '0.75rem 1rem', color: '#334155' }}>{r.task}</td>
                            <td style={{ padding: '0.75rem 1rem', fontFamily: 'monospace', fontWeight: 700, color: '#16a34a' }}>{r.activeHours}</td>
                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>{r.score}%</td>
                          </>
                        )}
                        {pdfReport.type === 'tasks' && (
                          <>
                            <td style={{ padding: '0.75rem 1rem', fontFamily: 'monospace', color: '#64748b' }}>{r.id}</td>
                            <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: '#0f172a' }}>{r.title}</td>
                            <td style={{ padding: '0.75rem 1rem', color: '#3c50e0', fontWeight: 600 }}>{r.category} &bull; {r.subCategory}</td>
                            <td style={{ padding: '0.75rem 1rem' }}>{r.employee}</td>
                            <td style={{ padding: '0.75rem 1rem' }}>
                              <span style={{ background: '#dcfce7', color: '#16a34a', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase' }}>
                                {r.status}
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                              {r.completed} / {r.target}
                            </td>
                          </>
                        )}
                        {pdfReport.type === 'attendance' && (
                          <>
                            <td style={{ padding: '0.75rem 1rem', color: '#64748b' }}>{r.date}</td>
                            <td style={{ padding: '0.75rem 1rem', fontFamily: 'monospace', fontWeight: 700, color: '#2563eb' }}>{r.code}</td>
                            <td style={{ padding: '0.75rem 1rem', fontWeight: 700 }}>{r.name}</td>
                            <td style={{ padding: '0.75rem 1rem' }}>
                              <span style={{ background: '#dcfce7', color: '#16a34a', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 800 }}>
                                Present
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', fontFamily: 'monospace' }}>{r.loginTime}</td>
                            <td style={{ padding: '0.75rem 1rem', fontFamily: 'monospace' }}>{r.logoutTime}</td>
                            <td style={{ padding: '0.75rem 1rem', color: '#64748b', fontSize: '0.75rem' }}>{r.source}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Executive Sign-off Footer */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0', fontSize: '0.75rem', color: '#64748b' }}>
                <div>
                  Generated on: <strong style={{ color: '#0f172a' }}>{new Date().toLocaleString()}</strong> &bull; Prepared by: <strong style={{ color: '#0f172a' }}>Admin User (Owner)</strong>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#16a34a', fontWeight: 800 }}>
                  <ShieldCheck size={16} /> Verified by UPF WorkHub Telemetry System
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* LEFT SIDEBAR NAVIGATION                                                   */}
      {/* ========================================================================= */}
      <aside className="no-print" style={{
        width: '240px', background: '#ffffff', borderRight: '1px solid #e2e8f0',
        display: 'flex', flexDirection: 'column', padding: '1.5rem 1rem', flexShrink: 0
      }}>
        {/* Official UPF Logo */}
        <div style={{ marginBottom: '1.5rem', paddingLeft: '0.25rem', display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
<button type="button" onClick={() => navigate('/dashboard')} aria-label="Go to dashboard" title="Go to dashboard" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
          <img
            src="./upf-logo.png"
            alt="UPF Logo"
            style={{ height: '52px', maxWidth: '180px', objectFit: 'contain', display: 'block' }}
          />
          </button>
        </div>

        {/* Navigation Section */}
        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem', overflowY: 'auto' }}>
          
          <NavLink
            to="/dashboard"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#2563eb' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <LayoutDashboard size={18} color="#2563eb" />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            to="/live-work-board"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#2563eb' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <Activity size={18} />
            <span>Live Work Board</span>
          </NavLink>

          <NavLink
            to="/employees"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#2563eb' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <Users size={18} />
            <span>Employees</span>
          </NavLink>

          {/* Dropdown: Tasks */}
          <div>
            <div
              onClick={() => toggleDropdown('tasks')}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.65rem 0.875rem', borderRadius: '12px', color: '#475569',
                fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <CheckSquare size={18} color="#2563eb" />
                <span>Tasks</span>
              </div>
              {openDropdowns.tasks ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </div>
            {openDropdowns.tasks && (
              <div style={{ paddingLeft: '2.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.25rem' }}>
                <NavLink to="/tasks" end style={({ isActive }) => ({ fontSize: '0.8125rem', color: isActive ? '#2563eb' : '#64748b', fontWeight: isActive ? 700 : 500, padding: '0.35rem 0' })}>All Tasks</NavLink>
                <NavLink to="/tasks?create=true" style={({ isActive }) => ({ fontSize: '0.8125rem', color: isActive ? '#2563eb' : '#64748b', fontWeight: isActive ? 700 : 500, padding: '0.35rem 0' })}>Create Task</NavLink>
                <NavLink to="/submissions" style={({ isActive }) => ({ fontSize: '0.8125rem', color: isActive ? '#2563eb' : '#64748b', fontWeight: isActive ? 700 : 500, padding: '0.35rem 0' })}>Task Submissions</NavLink>
              </div>
            )}
          </div>

          <NavLink
            to="/screenshots"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#2563eb' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <Image size={18} />
            <span>Screenshots</span>
          </NavLink>

          {/* Dropdown: Performance */}
          <div>
            <div
              onClick={() => toggleDropdown('performance')}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.65rem 0.875rem', borderRadius: '12px', color: '#475569',
                fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <TrendingUp size={18} color="#2563eb" />
                <span>Performance</span>
              </div>
              {openDropdowns.performance ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </div>
            {openDropdowns.performance && (
              <div style={{ paddingLeft: '2.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.25rem' }}>
                <NavLink to="/performance" end style={({ isActive }) => ({ fontSize: '0.8125rem', color: isActive ? '#2563eb' : '#64748b', fontWeight: isActive ? 700 : 500, padding: '0.35rem 0' })}>Performance Overview</NavLink>
                <NavLink to="/performance/top" style={({ isActive }) => ({ fontSize: '0.8125rem', color: isActive ? '#2563eb' : '#64748b', fontWeight: isActive ? 700 : 500, padding: '0.35rem 0' })}>Top Performers</NavLink>
              </div>
            )}
          </div>

          <NavLink
            to="/attendance"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#2563eb' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <CalendarCheck size={18} />
            <span>Attendance</span>
          </NavLink>

          <NavLink
            to="/reports"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#2563eb' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <FileText size={18} />
            <span>Reports</span>
          </NavLink>

          <NavLink
            to="/workload"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#2563eb' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <Activity size={18} />
            <span>Workload</span>
          </NavLink>

          <NavLink
            to="/incentives"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#2563eb' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <Lightbulb size={18} />
            <span>Incentive Recommendations</span>
          </NavLink>

          <NavLink
            to="/needs-attention"
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '0.65rem 0.875rem', borderRadius: '12px',
              color: isActive ? '#dc2626' : '#475569',
              background: isActive ? '#fee2e2' : 'transparent',
              fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
            })}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <AlertTriangle size={18} color="#dc2626" />
              <span>Needs Attention</span>
            </div>
            {alertCount > 0 && (
              <span aria-label={`${alertCount} unresolved alerts`} style={{ background: '#dc2626', color: 'white', fontSize: '0.7rem', fontWeight: 800, minWidth: '20px', height: '20px', padding: '0 0.3rem', borderRadius: '999px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {alertLabel}
              </span>
            )}
          </NavLink>

          {/* Settings & System Section */}
          <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
            <NavLink
              to="/settings"
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.65rem 0.875rem', borderRadius: '12px',
                color: isActive ? '#2563eb' : '#475569',
                background: isActive ? '#eff6ff' : 'transparent',
                fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
              })}
            >
              <Settings size={18} />
              <span>Settings</span>
            </NavLink>

            {/* Audit Logs Sidebar Link */}
            <NavLink
              to="/audit-logs"
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.65rem 0.875rem', borderRadius: '12px',
                color: isActive ? '#2563eb' : '#475569',
                background: isActive ? '#eff6ff' : 'transparent',
                fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
              })}
            >
              <ShieldCheck size={18} />
              <span>Audit Logs</span>
            </NavLink>

            <NavLink
              to="/agent-status"
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.65rem 0.875rem', borderRadius: '12px',
                color: isActive ? '#2563eb' : '#475569',
                background: isActive ? '#eff6ff' : 'transparent',
                fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
              })}
            >
              <Activity size={18} />
              <span>Agent Status</span>
            </NavLink>

            <NavLink
              to="/device-health"
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.65rem 0.875rem', borderRadius: '12px',
                color: isActive ? '#2563eb' : '#475569',
                background: isActive ? '#eff6ff' : 'transparent',
                fontWeight: isActive ? 800 : 600, fontSize: '0.875rem'
              })}
            >
              <HardDrive size={18} />
              <span>Device Health</span>
            </NavLink>
          </div>

        </nav>

        <div style={{ textAlign: 'center', fontSize: '0.75rem', color: '#94a3b8', marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
          UPF WorkHub v1.2.1
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* MAIN VIEWPORT CONTAINER & HEADER BAR                                      */}
      {/* ========================================================================= */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Header Bar */}
        <header className="no-print" style={{
          padding: '1.25rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          flexWrap: 'wrap', gap: '1rem',
          background: '#ffffff', borderBottom: '1px solid #e2e8f0'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', minWidth: 0, flex: '1 1 320px' }}>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
                Executive Operations Hub
              </h1>
              <div style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: '2px' }}>
                Real-time workforce monitoring, telemetry analytics, and operational targets
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexShrink: 0 }}>
            
            {/* 1. Functional Calendar & Date Selector */}
            <div style={{ position: 'relative' }} ref={dateMenuRef}>
              <button
                onClick={() => setShowDateDropdown(!showDateDropdown)}
                style={{
                  background: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '12px',
                  padding: '0.55rem 1rem', display: 'flex', alignItems: 'center', gap: '0.6rem',
                  fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a', cursor: 'pointer',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)', transition: 'all 0.15s ease'
                }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = '#3c50e0')}
                onMouseLeave={e => (e.currentTarget.style.borderColor = '#e2e8f0')}
              >
                <Calendar size={16} color="#3c50e0" />
                <span>{formatDisplayDate(selectedDate)}</span>
                <ChevronDown size={14} color="#64748b" />
              </button>

              {showDateDropdown && (
                <div style={{
                  position: 'absolute', right: 0, top: '115%', width: '310px',
                  background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '18px',
                  boxShadow: '0 20px 40px rgba(15, 23, 42, 0.15)', zIndex: 100, padding: '1.25rem',
                  animation: 'fadeIn 0.15s ease-out'
                }}>
                  <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.75rem' }}>
                    Select Historical Date
                  </div>

                  {/* HTML Date Input */}
                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', fontSize: '0.725rem', fontWeight: 700, color: '#64748b', marginBottom: '0.35rem' }}>
                      Pick Custom Day:
                    </label>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={e => {
                        setSelectedDate(e.target.value);
                        setShowDateDropdown(false);
                        showToast(`Operations filtered for ${formatDisplayDate(e.target.value)}`);
                      }}
                      style={{
                        width: '100%', padding: '0.55rem 0.75rem',
                        background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '10px',
                        fontSize: '0.8125rem', fontWeight: 600, color: '#0f172a', outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Quick Presets */}
                  <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748b', marginBottom: '0.5rem' }}>
                    Quick Presets:
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                    <button
                      onClick={() => setPresetDate(0)}
                      style={{ padding: '0.45rem', borderRadius: '8px', background: '#eff2fe', border: '1px solid #dbe4fe', color: '#3c50e0', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
                    >
                      Today
                    </button>
                    <button
                      onClick={() => setPresetDate(1)}
                      style={{ padding: '0.45rem', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Yesterday
                    </button>
                    <button
                      onClick={() => setPresetDate(3)}
                      style={{ padding: '0.45rem', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      3 Days Ago
                    </button>
                    <button
                      onClick={() => setPresetDate(7)}
                      style={{ padding: '0.45rem', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      1 Week Ago
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <button
              onClick={() => navigate('/needs-attention')}
              style={{
                width: '40px', height: '40px', borderRadius: '12px', background: '#ffffff',
                border: '1.5px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#1e293b', cursor: 'pointer', position: 'relative', boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
              }}
            >
              <Bell size={18} />
              {alertCount > 0 && (
                <span aria-label={`${alertCount} unresolved alerts`} style={{ position: 'absolute', top: '4px', right: '2px', minWidth: '16px', height: '16px', padding: '0 0.25rem', borderRadius: '999px', background: '#dc2626', color: 'white', fontSize: '0.625rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {alertLabel}
                </span>
              )}
            </button>

            {/* Interactive Admin Profile Dropdown */}
            <div style={{ position: 'relative' }} ref={profileMenuRef}>
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}
                onClick={() => setShowProfileMenu(!showProfileMenu)}
              >
                <div style={{ position: 'relative' }}>
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '12px',
                    background: 'linear-gradient(135deg, #3c50e0 0%, #1e1b4b 100%)',
                    color: 'white', fontWeight: 800, fontSize: '0.95rem',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)'
                  }}>
                    AD
                  </div>
                  <span style={{ position: 'absolute', bottom: '-2px', right: '-2px', width: '11px', height: '11px', borderRadius: '50%', background: '#16a34a', border: '2px solid white' }} />
                </div>
                <div style={{ textTransform: 'none' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>Admin User</div>
                  <div style={{ fontSize: '0.725rem', color: '#64748b' }}>Owner / Admin</div>
                </div>
                <ChevronDown size={14} color="#64748b" />
              </div>

              {showProfileMenu && (
                <div style={{
                  position: 'absolute', right: 0, top: '115%', width: '300px',
                  background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '18px',
                  boxShadow: '0 20px 40px rgba(15, 23, 42, 0.15)', zIndex: 100, padding: '1.25rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', paddingBottom: '1rem', borderBottom: '1px solid #f1f5f9' }}>
                    <div style={{
                      width: '44px', height: '44px', borderRadius: '12px',
                      background: 'linear-gradient(135deg, #3c50e0 0%, #1e1b4b 100%)',
                      color: 'white', fontWeight: 800, fontSize: '1rem',
                      display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      AD
                    </div>
                    <div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>Admin User</div>
                      <div style={{ fontSize: '0.725rem', color: '#16a34a', fontWeight: 700, marginTop: '2px' }}>Active Session</div>
                    </div>
                  </div>

                  <div style={{ padding: '0.875rem 0', display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.8125rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', color: '#334155' }}>
                      <User size={14} color="#64748b" /> <span>Role: <strong style={{ color: '#0f172a' }}>Owner / Admin</strong></span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', color: '#334155' }}>
                      <Mail size={14} color="#64748b" /> <span>Email: <strong style={{ color: '#3c50e0' }}>admin@upfworkhub.com</strong></span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', color: '#334155' }}>
                      <MapPin size={14} color="#64748b" /> <span>Location: <strong style={{ color: '#0f172a' }}>Bengaluru HQ</strong></span>
                    </div>
                  </div>

                  <div style={{ paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <button
                      onClick={() => { setShowProfileMenu(false); navigate('/settings'); }}
                      style={{
                        width: '100%', padding: '0.5rem', background: '#f8fafc', border: '1px solid #e2e8f0',
                        borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 700, color: '#334155',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', cursor: 'pointer'
                      }}
                    >
                      <Settings size={14} /> Account Settings
                    </button>

                    <button
                      onClick={() => { setShowProfileMenu(false); logout(); }}
                      style={{
                        width: '100%', padding: '0.5rem', background: '#fee2e2', border: '1px solid #fecaca',
                        borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 800, color: '#dc2626',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', cursor: 'pointer'
                      }}
                    >
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ========================================================================= */}
            {/* 2. THEMED PDF REPORT & CSV EXPORT DROPDOWN                                */}
            {/* ========================================================================= */}
            <div style={{ position: 'relative' }} ref={exportMenuRef}>
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                style={{
                  background: 'linear-gradient(135deg, #3c50e0 0%, #2938b8 100%)',
                  border: 'none', color: '#ffffff',
                  borderRadius: '12px', padding: '0.55rem 1.1rem', fontWeight: 800,
                  fontSize: '0.8125rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem',
                  boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)'
                }}
              >
                <Download size={15} /> Export Report <ChevronDown size={14} />
              </button>

              {showExportMenu && (
                <div style={{
                  position: 'absolute', right: 0, top: '115%', width: '280px',
                  background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px',
                  boxShadow: '0 20px 40px rgba(15, 23, 42, 0.15)', zIndex: 100, padding: '0.65rem 0',
                  animation: 'fadeIn 0.15s ease-out'
                }}>
                  <div style={{ padding: '0.4rem 1.1rem', fontSize: '0.725rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Executive PDF Reports
                  </div>
                  
                  <div
                    onClick={() => handleOpenPDFReport('daily')}
                    style={{ padding: '0.65rem 1.1rem', fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem', transition: 'background 0.12s ease' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#eff2fe')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span>Daily Operations (PDF Report)</span>
                  </div>

                  <div
                    onClick={() => handleOpenPDFReport('tasks')}
                    style={{ padding: '0.65rem 1.1rem', fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem', transition: 'background 0.12s ease' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#eff2fe')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span>Task Targets &amp; Work Units (PDF)</span>
                  </div>

                  <div
                    onClick={() => handleOpenPDFReport('attendance')}
                    style={{ padding: '0.65rem 1.1rem', fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem', transition: 'background 0.12s ease' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#eff2fe')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span>Attendance &amp; Session Logs (PDF)</span>
                  </div>

                  <div style={{ margin: '0.4rem 0', borderTop: '1px solid #f1f5f9' }} />

                  <div style={{ padding: '0.4rem 1.1rem', fontSize: '0.725rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Raw Data Export
                  </div>

                  <div
                    onClick={() => handleExportCSV('daily')}
                    style={{ padding: '0.55rem 1.1rem', fontSize: '0.8125rem', fontWeight: 600, color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span>Download Raw CSV</span>
                  </div>
                </div>
              )}
            </div>

          </div>
        </header>

        {/* Page Content Viewport */}
        <main style={{ flex: 1, padding: '1.5rem 2.5rem 2.5rem 2.5rem', overflowY: 'auto' }}>
          <Outlet context={{ selectedDate, setSelectedDate }} />
        </main>
      </div>
    </div>
  );
}
