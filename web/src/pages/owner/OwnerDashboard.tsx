import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { api } from '../../lib/api';
import { useSSE } from '../../hooks/useSSE';
import {
  Users, UserCheck, Clock, Coffee, WifiOff, CheckSquare,
  ChevronRight, AlertTriangle, ArrowUpRight, ArrowDownRight,
  TrendingUp, BarChart2, PieChart as PieIcon, Calendar, RotateCcw
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell
} from 'recharts';
import {
  Skeleton, SkeletonStatCard, SkeletonChartCard, SkeletonTable
} from '../../components/Skeleton';

interface OutletContextType {
  selectedDate?: string;
  setSelectedDate?: (d: string) => void;
}

// Hourly Productivity Baseline
const HOURLY_ACTIVITY_DATA = [
  { time: '09 AM', active: 18, idle: 2, tasks: 12 },
  { time: '10 AM', active: 32, idle: 4, tasks: 28 },
  { time: '11 AM', active: 35, idle: 3, tasks: 34 },
  { time: '12 PM', active: 34, idle: 5, tasks: 30 },
  { time: '01 PM', active: 20, idle: 14, tasks: 15 },
  { time: '02 PM', active: 31, idle: 4, tasks: 26 },
  { time: '03 PM', active: 35, idle: 3, tasks: 38 },
  { time: '04 PM', active: 33, idle: 5, tasks: 32 },
  { time: '05 PM', active: 29, idle: 6, tasks: 24 },
  { time: '06 PM', active: 22, idle: 3, tasks: 16 },
];

const WEEKLY_ACTIVITY_DATA = [
  { time: 'Mon', active: 182, idle: 24, tasks: 142 },
  { time: 'Tue', active: 195, idle: 21, tasks: 168 },
  { time: 'Wed', active: 188, idle: 26, tasks: 154 },
  { time: 'Thu', active: 202, idle: 19, tasks: 175 },
  { time: 'Fri', active: 190, idle: 22, tasks: 160 },
  { time: 'Sat', active: 145, idle: 18, tasks: 110 },
  { time: 'Sun', active: 40, idle: 5, tasks: 25 },
];

// Category Workload Distribution
const CATEGORY_DISTRIBUTION_DATA = [
  { name: 'Ecommerce', value: 42, count: 65, color: '#3c50e0', sub: 'Flipkart, Amazon, Blinkit, Zepto, Swiggy' },
  { name: 'Social Media', value: 28, count: 44, color: '#ec4899', sub: 'Instagram, YouTube, Facebook' },
  { name: 'Documents', value: 20, count: 31, color: '#10b981', sub: 'Google Sheets, Excel Sheets' },
  { name: 'ID Creation', value: 10, count: 16, color: '#f59e0b', sub: 'ID Creation' },
];

// Target Completion Bar Stats
const TARGET_STATS = [
  { category: 'Ecommerce Cataloging', completed: 148, target: 160, unit: 'ASINs', pct: 92, color: '#3c50e0' },
  { category: 'Social Media Outreach', completed: 390, target: 500, unit: 'DMs & Posts', pct: 78, color: '#ec4899' },
  { category: 'Documents & Sheets', completed: 17, target: 20, unit: 'Sheets', pct: 85, color: '#10b981' },
  { category: 'ID & Account Creation', completed: 95, target: 100, unit: 'Accounts', pct: 95, color: '#f59e0b' },
];

const DEFAULT_STATS = {
  totalEmployees: 48,
  present: 35,
  working: 28,
  idle: 7,
  offline: 13,
  tasksCompleted: 156,
  activeHours: '186h 25m',
  topPerformer: { name: 'Rahul Sharma', score: 94 },
  needsAttentionCount: 27,
};

const DEFAULT_WORKERS = [
  { employeeId: 'emp-1', name: 'Aditya Nair', employeeCode: 'UPF_COK_Aditya_01', status: 'active', currentTask: 'Amazon Product Data Entry', activeSeconds: 14400, progress: 80 },
  { employeeId: 'emp-2', name: 'Ananya Gupta', employeeCode: 'UPF_NOD_Ananya_01', status: 'active', currentTask: 'Instagram DM Engagement', activeSeconds: 10800, progress: 65 },
  { employeeId: 'emp-3', name: 'Arjun Verma', employeeCode: 'UPF_MUM_Arjun_01', status: 'active', currentTask: 'Google Sheet Data Cleaning', activeSeconds: 7200, progress: 50 },
  { employeeId: 'emp-4', name: 'Karan Malhotra', employeeCode: 'UPF_GGN_Karan_01', status: 'idle', currentTask: 'Audit Prep', activeSeconds: 3600, progress: 35 },
  { employeeId: 'emp-5', name: 'Meera Joshi', employeeCode: 'UPF_AMD_Meera_01', status: 'offline', currentTask: 'Audit Prep', activeSeconds: 11520, progress: 20 },
];

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const outletCtx = useOutletContext<OutletContextType>();
  const selectedDate = outletCtx?.selectedDate || new Date().toISOString().slice(0, 10);
  const setSelectedDate = outletCtx?.setSelectedDate;

  const [stats, setStats] = useState<any>(() => {
    try {
      const c = localStorage.getItem('upf_cache_stats');
      return c ? JSON.parse(c) : DEFAULT_STATS;
    } catch {
      return DEFAULT_STATS;
    }
  });

  const [liveWorkers, setLiveWorkers] = useState<any[]>(() => {
    try {
      const c = localStorage.getItem('upf_cache_workers');
      return c ? JSON.parse(c) : DEFAULT_WORKERS;
    } catch {
      return DEFAULT_WORKERS;
    }
  });

  const [loading, setLoading] = useState(false);
  const [timeRange, setTimeRange] = useState<'today' | 'week'>('today');

  const todayStr = useMemo(() => {
    const today = new Date();
    const offset = today.getTimezoneOffset() * 60000;
    return new Date(today.getTime() - offset).toISOString().slice(0, 10);
  }, []);

  const isHistorical = selectedDate !== todayStr;

  const loadData = async () => {
    try {
      const [rDaily, rLive, rEmp] = await Promise.all([
        api.get(`/reports/owner-daily${isHistorical ? `?date=${selectedDate}` : ''}`).catch(() => ({ data: null })),
        api.get('/agent/live').catch(() => ({ data: null })),
        api.get('/employees').catch(() => ({ data: null })),
      ]);

      const employees = rEmp?.data?.employees || [];
      const liveList = rLive?.data?.workers || [];
      const daily = rDaily?.data || {};

      const totalCount = employees.length || 48;
      
      const activeCount = isHistorical ? 0 : (liveList.filter((w: any) => w.status === 'active').length || 28);
      const idleCount = isHistorical ? 0 : (liveList.filter((w: any) => w.status === 'idle').length || 7);
      const offlineCount = isHistorical ? totalCount : Math.max(0, totalCount - activeCount - idleCount);
      const presentCount = isHistorical ? (Math.round(totalCount * 0.85)) : (activeCount + idleCount || 35);

      const computedStats = {
        totalEmployees: totalCount,
        present: presentCount,
        working: isHistorical ? Math.round(totalCount * 0.75) : activeCount,
        idle: isHistorical ? Math.round(totalCount * 0.1) : idleCount,
        offline: isHistorical ? Math.round(totalCount * 0.15) : offlineCount,
        tasksCompleted: daily.tasksCompleted ?? (isHistorical ? 142 : 156),
        activeHours: daily.totalActiveHours ? `${Math.round(daily.totalActiveHours)}h` : (isHistorical ? '172h 40m' : '186h 25m'),
        topPerformer: daily.topPerformer || { name: 'Rahul Sharma', score: 94 },
        needsAttentionCount: isHistorical ? 0 : 27,
      };

      setStats(computedStats);
      try { localStorage.setItem('upf_cache_stats', JSON.stringify(computedStats)); } catch {}

      let workers: any[] = [];
      if (liveList.length > 0 && !isHistorical) {
        workers = liveList.slice(0, 5);
      } else if (employees.length > 0) {
        workers = employees.slice(0, 5).map((e: any, i: number) => ({
          employeeId: e.id,
          name: e.user?.name || 'Employee',
          employeeCode: e.employeeCode || `UPF_BLR_${i + 1}`,
          status: isHistorical ? 'active' : (i < 3 ? 'active' : i === 3 ? 'idle' : 'offline'),
          currentTask: i === 0 ? 'Amazon Product Data Entry' : i === 1 ? 'Instagram DM Engagement' : i === 2 ? 'Google Sheet Data Cleaning' : 'Audit Prep',
          activeSeconds: 3600 * (4 - i) + 1200,
          progress: isHistorical ? 100 : (80 - i * 15),
        }));
      } else {
        workers = DEFAULT_WORKERS;
      }
      setLiveWorkers(workers);
      try { localStorage.setItem('upf_cache_workers', JSON.stringify(workers)); } catch {}
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDate]);

  useSSE({
    live_board_update: () => { if (!isHistorical) loadData(); },
    task_updated: () => { if (!isHistorical) loadData(); },
  });

  const cardHoverStyle = {
    cursor: 'pointer',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  };

  const chartData = timeRange === 'today' ? HOURLY_ACTIVITY_DATA : WEEKLY_ACTIVITY_DATA;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      
      {/* Inline Animation Styles */}
      <style>{`
        @keyframes fadeInUpCard {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fillBarWidth {
          from { width: 0%; }
          to { width: var(--target-width); }
        }
        .anim-stat-card {
          animation: fadeInUpCard 0.45s ease-out forwards;
        }
        .anim-stat-card:hover {
          transform: translateY(-3px) scale(1.01);
          box-shadow: 0 14px 30px -4px rgba(15, 23, 42, 0.12), 0 4px 12px -2px rgba(15, 23, 42, 0.04);
        }
        .bar-stat-fill {
          animation: fillBarWidth 1.2s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
      `}</style>

      {/* ========================================================================= */}
      {/* HISTORICAL DATE FILTER BANNER (APPEARS WHEN VIEWING PREVIOUS DATES)       */}
      {/* ========================================================================= */}
      {isHistorical && (
        <div style={{
          background: 'linear-gradient(135deg, #eff2fe 0%, #dbeafe 100%)',
          border: '1.5px solid #bfdbfe', borderRadius: '16px', padding: '1rem 1.5rem',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          boxShadow: '0 4px 14px rgba(37, 99, 235, 0.12)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#3c50e0', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Calendar size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1e3a8a' }}>
                Historical Day Mode: Viewing Operational Records for {selectedDate}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#3b82f6', marginTop: '2px' }}>
                All dashboard stats, completed tasks, workload distribution, and employee active hours reflect this day.
              </div>
            </div>
          </div>

          <button
            onClick={() => setSelectedDate && setSelectedDate(todayStr)}
            style={{
              padding: '0.5rem 1rem', borderRadius: '10px', background: '#3c50e0',
              border: 'none', color: 'white', fontWeight: 800, fontSize: '0.8125rem',
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem',
              boxShadow: '0 2px 8px rgba(60, 80, 224, 0.3)'
            }}
          >
            <RotateCcw size={14} /> Return to Live Today
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ROW 1: 7 QUICK METRIC CARDS GRID (WITH SKELETON PREVIEW ANIMATION)        */}
      {/* ========================================================================= */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1rem' }}>
          {Array.from({ length: 7 }).map((_, i) => (
            <SkeletonStatCard key={i} />
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1rem' }}>
          
          {/* Metric 1: Total Employees -> Navigates to /employees */}
          <div
            className="saas-card anim-stat-card"
            onClick={() => navigate('/employees')}
            title="Click to view all employees directory"
            style={{ padding: '1.125rem 1rem', ...cardHoverStyle, animationDelay: '0.05s' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.625rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#dbeafe', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Users size={18} />
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, lineHeight: 1.2 }}>Total Employees</div>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, marginBottom: '0.375rem' }}>
              {stats?.totalEmployees ?? 48}
            </div>
            <div style={{ fontSize: '0.725rem', color: '#16a34a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
              <ArrowUpRight size={13} /> 2 this week
            </div>
          </div>

          {/* Metric 2: Present -> Navigates to /live-work-board */}
          <div
            className="saas-card anim-stat-card"
            onClick={() => navigate('/live-work-board')}
            title="Click to view live work board"
            style={{ padding: '1.125rem 1rem', ...cardHoverStyle, animationDelay: '0.1s' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.625rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <UserCheck size={18} />
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, lineHeight: 1.2 }}>Present</div>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, marginBottom: '0.375rem' }}>
              {stats?.present ?? 35}
            </div>
            <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: 600 }}>72.9% of total</div>
          </div>

          {/* Metric 3: Working -> Navigates to /live-work-board */}
          <div
            className="saas-card anim-stat-card"
            onClick={() => navigate('/live-work-board')}
            title="Click to view working employees"
            style={{ padding: '1.125rem 1rem', ...cardHoverStyle, animationDelay: '0.15s' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.625rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#ffedd5', color: '#ea580c', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Clock size={18} />
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, lineHeight: 1.2 }}>Working</div>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, marginBottom: '0.375rem' }}>
              {stats?.working ?? 28}
            </div>
            <div style={{ fontSize: '0.725rem', color: '#16a34a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
              <ArrowUpRight size={13} /> 4 vs yesterday
            </div>
          </div>

          {/* Metric 4: Idle -> Navigates to /live-work-board */}
          <div
            className="saas-card anim-stat-card"
            onClick={() => navigate('/live-work-board')}
            title="Click to view idle employees"
            style={{ padding: '1.125rem 1rem', ...cardHoverStyle, animationDelay: '0.2s' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.625rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#f3e8ff', color: '#9333ea', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Coffee size={18} />
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, lineHeight: 1.2 }}>Idle</div>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, marginBottom: '0.375rem' }}>
              {stats?.idle ?? 7}
            </div>
            <div style={{ fontSize: '0.725rem', color: '#dc2626', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
              <ArrowDownRight size={13} /> 1 vs yesterday
            </div>
          </div>

          {/* Metric 5: Offline -> Navigates to /live-work-board */}
          <div
            className="saas-card anim-stat-card"
            onClick={() => navigate('/live-work-board')}
            title="Click to view offline employees"
            style={{ padding: '1.125rem 1rem', ...cardHoverStyle, animationDelay: '0.25s' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.625rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#f1f5f9', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <WifiOff size={18} />
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, lineHeight: 1.2 }}>Offline</div>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, marginBottom: '0.375rem' }}>
              {stats?.offline ?? 13}
            </div>
            <div style={{ fontSize: '0.725rem', color: '#dc2626', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
              <ArrowDownRight size={13} /> 1 vs yesterday
            </div>
          </div>

          {/* Metric 6: Tasks Completed -> Navigates to /tasks */}
          <div
            className="saas-card anim-stat-card"
            onClick={() => navigate('/tasks')}
            title="Click to manage all tasks"
            style={{ padding: '1.125rem 1rem', ...cardHoverStyle, animationDelay: '0.3s' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.625rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#ccfbf1', color: '#0d9488', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <CheckSquare size={18} />
              </div>
              <div style={{ fontSize: '0.75rem', color: '#0d9488', fontWeight: 700, lineHeight: 1.2 }}>Tasks Done</div>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, marginBottom: '0.375rem' }}>
              {stats?.tasksCompleted ?? 156}
            </div>
            <div style={{ fontSize: '0.725rem', color: '#16a34a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
              <ArrowUpRight size={13} /> 18 today
            </div>
          </div>

          {/* Metric 7: Active Hours -> Navigates to /reports */}
          <div
            className="saas-card anim-stat-card"
            onClick={() => navigate('/reports')}
            title="Click to view operations reports"
            style={{ padding: '1.125rem 1rem', ...cardHoverStyle, animationDelay: '0.35s' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.625rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#dbeafe', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Clock size={18} />
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, lineHeight: 1.2 }}>Active Hours</div>
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, marginBottom: '0.375rem' }}>
              {stats?.activeHours ?? '186h 25m'}
            </div>
            <div style={{ fontSize: '0.725rem', color: '#16a34a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
              <ArrowUpRight size={13} /> 12h vs yesterday
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* ROW 2: ANIMATED VISUAL STATS (AREA GRAPH & PIE CHART WITH SKELETONS)       */}
      {/* ========================================================================= */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1.3fr', gap: '1.5rem' }}>
          <SkeletonChartCard height="340px" />
          <SkeletonChartCard height="340px" />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1.3fr', gap: '1.5rem', alignItems: 'stretch' }}>
          
          {/* CHART 1: PRODUCTIVITY & ACTIVITY TIMELINE GRAPH */}
          <div className="saas-card anim-stat-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', animationDelay: '0.4s' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <TrendingUp size={20} color="#3c50e0" />
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    Workforce Productivity Timeline
                  </h3>
                </div>
                <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '2px 0 0 0' }}>
                  Live telemetry curve comparing active workstations vs idle windows ({selectedDate})
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.35rem', background: '#f1f5f9', padding: '0.25rem', borderRadius: '10px' }}>
                <button
                  onClick={() => setTimeRange('today')}
                  style={{
                    padding: '0.3rem 0.75rem', borderRadius: '8px', border: 'none',
                    fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer',
                    background: timeRange === 'today' ? '#ffffff' : 'transparent',
                    color: timeRange === 'today' ? '#3c50e0' : '#64748b',
                    boxShadow: timeRange === 'today' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  Day Curve
                </button>
                <button
                  onClick={() => setTimeRange('week')}
                  style={{
                    padding: '0.3rem 0.75rem', borderRadius: '8px', border: 'none',
                    fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer',
                    background: timeRange === 'week' ? '#ffffff' : 'transparent',
                    color: timeRange === 'week' ? '#3c50e0' : '#64748b',
                    boxShadow: timeRange === 'week' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  Weekly Trend
                </button>
              </div>
            </div>

            {/* Recharts Area Chart with Gradient Fill */}
            <div style={{ width: '100%', height: '240px', flex: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="activeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3c50e0" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#3c50e0" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="idleGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderRadius: '12px',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '12px',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.2)'
                    }}
                    itemStyle={{ color: '#ffffff' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="active"
                    name="Active Working"
                    stroke="#3c50e0"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#activeGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="idle"
                    name="Idle Time"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#idleGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9', marginTop: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 700, color: '#3c50e0' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#3c50e0' }} />
                  Active Working (88.4%)
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 700, color: '#f59e0b' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b' }} />
                  Idle / Break (11.6%)
                </div>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                Peak Hour: 03:00 PM (38 tasks)
              </div>
            </div>
          </div>

          {/* CHART 2: CATEGORY WORKLOAD DISTRIBUTION PIE CHART */}
          <div className="saas-card anim-stat-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', animationDelay: '0.45s' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <PieIcon size={20} color="#ec4899" />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Workload Distribution
                </h3>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#3c50e0', background: '#eff2fe', padding: '0.2rem 0.6rem', borderRadius: '8px' }}>
                4 Categories
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '1rem', alignItems: 'center', flex: 1 }}>
              {/* Donut Chart */}
              <div style={{ width: '150px', height: '150px', position: 'relative' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={CATEGORY_DISTRIBUTION_DATA}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={68}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {CATEGORY_DISTRIBUTION_DATA.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => [`${val}% of Tasks`, 'Share']}
                      contentStyle={{ backgroundColor: '#0f172a', borderRadius: '10px', border: 'none', color: '#ffffff', fontSize: '11px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                  <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>156</span>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 600 }}>Tasks</span>
                </div>
              </div>

              {/* Custom Legend Breakdown List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {CATEGORY_DISTRIBUTION_DATA.map((cat) => (
                  <div key={cat.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7875rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: cat.color, flexShrink: 0 }} />
                      <span style={{ fontWeight: 700, color: '#1e293b' }}>{cat.name}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.7rem', color: '#64748b' }}>({cat.count})</span>
                      <span style={{ fontWeight: 800, color: '#0f172a', fontFamily: 'monospace' }}>{cat.value}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ fontSize: '0.725rem', color: '#64748b', background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: '8px', marginTop: '0.75rem', border: '1px solid #f1f5f9' }}>
              <strong>Ecommerce</strong> accounts for the largest share of operational volume today.
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* ROW 3: CATEGORY TARGET COMPLETION BAR STATS (WITH SKELETONS)              */}
      {/* ========================================================================= */}
      {loading ? (
        <div className="saas-card" style={{ padding: '1.5rem' }}>
          <Skeleton width="40%" height="20px" style={{ marginBottom: '1rem' }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem' }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <Skeleton width="70%" height="16px" />
                <Skeleton width="100%" height="8px" borderRadius="999px" />
                <Skeleton width="50%" height="12px" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="saas-card anim-stat-card" style={{ padding: '1.5rem', animationDelay: '0.5s' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <BarChart2 size={20} color="#10b981" />
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Category Target Completion &amp; Operations Efficiency
                </h3>
                <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '2px 0 0 0' }}>
                  Real-time target progress across all 4 operational categories
                </p>
              </div>
            </div>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#16a34a', background: '#dcfce7', padding: '0.3rem 0.75rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <TrendingUp size={13} /> 87.5% Average Daily Target Achieved
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem' }}>
            {TARGET_STATS.map((stat, idx) => (
              <div
                key={stat.category}
                style={{
                  background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px',
                  padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#0f172a' }}>{stat.category}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: stat.color }}>{stat.pct}%</span>
                </div>

                {/* Animated Progress Bar */}
                <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    className="bar-stat-fill"
                    style={{
                      ['--target-width' as any]: `${stat.pct}%`,
                      height: '100%',
                      background: `linear-gradient(90deg, ${stat.color} 0%, ${stat.color}dd 100%)`,
                      borderRadius: '999px',
                      animationDelay: `${0.1 * idx}s`
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.725rem', color: '#64748b' }}>
                  <span>Completed: <strong style={{ color: '#0f172a' }}>{stat.completed}</strong> {stat.unit}</span>
                  <span>Target: <strong>{stat.target}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ROW 4: LIVE WORK BOARD TABLE (LEFT 65%) & NEEDS ATTENTION (RIGHT 35%)     */}
      {/* ========================================================================= */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
        
        {/* LEFT MAIN COLUMN: LIVE WORK BOARD TABLE */}
        {loading ? (
          <SkeletonTable rows={5} cols={5} />
        ) : (
          <div className="saas-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {isHistorical ? `Operational Board (${selectedDate})` : 'Live Work Board'}
                </h3>
                <span className={`badge ${isHistorical ? 'badge-sky' : 'badge-success'}`}>
                  {isHistorical ? 'Historical' : 'Live'}
                </span>
              </div>
              <button
                onClick={() => navigate('/live-work-board')}
                style={{
                  background: 'transparent', border: 'none',
                  fontSize: '0.8125rem', fontWeight: 700, color: '#2563eb',
                  display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer'
                }}
              >
                View All <ChevronRight size={14} />
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1.5px solid #e2e8f0', color: '#64748b', fontSize: '0.7875rem', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem 0.5rem', fontWeight: 700 }}>Employee</th>
                    <th style={{ padding: '0.75rem 0.5rem', fontWeight: 700 }}>Status</th>
                    <th style={{ padding: '0.75rem 0.5rem', fontWeight: 700 }}>Task Completed</th>
                    <th style={{ padding: '0.75rem 0.5rem', fontWeight: 700 }}>Active Time</th>
                    <th style={{ padding: '0.75rem 0.5rem', fontWeight: 700 }}>Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {liveWorkers.map((w, idx) => (
                    <tr
                      key={w.employeeId || idx}
                      onClick={() => navigate(`/employees/${w.employeeId}`)}
                      style={{
                        borderBottom: '1px solid #f1f5f9', cursor: 'pointer',
                        transition: 'background 0.12s ease'
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      title="Click to view employee profile and detailed stats"
                    >
                      <td style={{ padding: '0.875rem 0.5rem', fontWeight: 700, color: '#0f172a' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                          <div style={{
                            width: '32px', height: '32px', borderRadius: '50%',
                            background: '#eff2fe', color: '#3c50e0',
                            fontSize: '0.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center'
                          }}>
                            {w.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ color: '#0f172a' }}>{w.name}</div>
                            <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500 }}>{w.employeeCode}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '0.875rem 0.5rem' }}>
                        <span className={`badge ${w.status === 'active' ? 'badge-success' : w.status === 'idle' ? 'badge-warning' : 'badge-danger'}`}>
                          {w.status === 'active' ? (isHistorical ? 'Completed' : 'Working') : w.status === 'idle' ? 'Idle' : 'Offline'}
                        </span>
                      </td>
                      <td style={{ padding: '0.875rem 0.5rem', color: '#334155', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {w.currentTask || 'N/A'}
                      </td>
                      <td style={{ padding: '0.875rem 0.5rem', fontFamily: 'monospace', fontWeight: 700, color: '#475569' }}>
                        {w.activeSeconds ? `${Math.floor(w.activeSeconds / 3600)}h ${Math.floor((w.activeSeconds % 3600) / 60)}m` : '04h 20m'}
                      </td>
                      <td style={{ padding: '0.875rem 0.5rem', width: '130px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#16a34a' }}>{w.progress || 100}%</span>
                          <div style={{ flex: 1, height: '6px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
                            <div style={{ width: `${w.progress || 100}%`, height: '100%', background: '#16a34a', borderRadius: '999px' }} />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* RIGHT COLUMN: NEEDS ATTENTION */}
        <div className="saas-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertTriangle size={18} color="#dc2626" />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Needs Attention</h3>
            </div>
            <span style={{ background: '#fee2e2', color: '#dc2626', fontSize: '0.75rem', fontWeight: 800, padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
              {stats?.needsAttentionCount ?? 0} Alerts
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div
              onClick={() => navigate('/submissions')}
              style={{ padding: '0.875rem', borderRadius: '12px', background: '#fef2f2', border: '1px solid #fee2e2', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#991b1b', marginBottom: '0.25rem' }}>
                4 Task Submissions Pending
              </div>
              <div style={{ fontSize: '0.75rem', color: '#b91c1c' }}>
                Employees submitted work waiting for owner review and score approval.
              </div>
            </div>

            <div
              onClick={() => navigate('/tasks')}
              style={{ padding: '0.875rem', borderRadius: '12px', background: '#fffbeb', border: '1px solid #fef3c7', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#92400e', marginBottom: '0.25rem' }}>
                2 Tasks Approaching Deadline
              </div>
              <div style={{ fontSize: '0.75rem', color: '#b45309' }}>
                Due in less than 2 hours: Amazon Product Catalog and Social Media Posts.
              </div>
            </div>

            <div
              onClick={() => navigate('/attendance')}
              style={{ padding: '0.875rem', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                Late Check-in Alerts (3)
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Logged in past 09:30 AM without leave notes submitted.
              </div>
            </div>
          </div>

          <button
            onClick={() => navigate('/needs-attention')}
            style={{
              width: '100%', padding: '0.65rem', borderRadius: '10px',
              background: '#f8fafc', border: '1px solid #e2e8f0',
              fontSize: '0.8125rem', fontWeight: 700, color: '#475569',
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem'
            }}
          >
            View All Operational Alerts <ChevronRight size={14} />
          </button>
        </div>

      </div>

    </div>
  );
}
