import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useSSE } from '../../hooks/useSSE';
import { Plus, CheckSquare, User, Users, Folder, Layers, Target, X, Play, Pause, Trash2, Search, Filter as FilterIcon } from 'lucide-react';
import CustomDropdown, { type DropdownOption } from '../../components/CustomDropdown';
import { sortTasksForWork } from '../../lib/taskOrder';
import ConfirmModal from '../../components/ConfirmModal';
import DateTimePicker from '../../components/DateTimePicker';

const SUBCATEGORY_MAP: Record<string, string[]> = {
  'Social Media': ['Instagram', 'YouTube', 'Facebook'],
  'Ecommerce': ['Flipkart', 'Amazon', 'Blinkit', 'Zepto', 'Swiggy Instamart (Future)'],
  'Documents': ['Google Sheets', 'Excel Sheets'],
  'ID Creation': ['ID Creation'],
};

const DEFAULT_FALLBACK_EMPLOYEES = [
  { id: 'emp-1', employeeCode: 'UPF_COK_Aditya_01', user: { name: 'Aditya Nair' }, department: 'Ecommerce' },
  { id: 'emp-2', employeeCode: 'UPF_NOD_Ananya_01', user: { name: 'Ananya Gupta' }, department: 'Social Media' },
  { id: 'emp-3', employeeCode: 'UPF_MUM_Arjun_01', user: { name: 'Arjun Verma' }, department: 'Documents' },
  { id: 'emp-4', employeeCode: 'UPF_GGN_Karan_01', user: { name: 'Karan Malhotra' }, department: 'Operations' },
  { id: 'emp-5', employeeCode: 'UPF_AMD_Meera_01', user: { name: 'Meera Joshi' }, department: 'Accounts' },
  { id: 'emp-6', employeeCode: 'UPF_BLR_Rahul_01', user: { name: 'Rahul Sharma' }, department: 'Ecommerce' },
  { id: 'emp-7', employeeCode: 'UPF_HYD_Pooja_01', user: { name: 'Pooja Verma' }, department: 'Social Media' },
  { id: 'emp-8', employeeCode: 'UPF_DEL_Sneha_01', user: { name: 'Sneha Patel' }, department: 'Documents' },
];

const DEFAULT_FALLBACK_CATEGORIES = [
  { id: 'cat-1', name: 'Social Media' },
  { id: 'cat-2', name: 'Ecommerce' },
  { id: 'cat-3', name: 'Documents' },
  { id: 'cat-4', name: 'ID Creation' },
];

export default function OwnerTasks() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>(() => {
    try {
      const c = localStorage.getItem('upf_cache_employees');
      return c ? JSON.parse(c) : DEFAULT_FALLBACK_EMPLOYEES;
    } catch {
      return DEFAULT_FALLBACK_EMPLOYEES;
    }
  });
  const [categories, setCategories] = useState<any[]>(DEFAULT_FALLBACK_CATEGORIES);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [employeeFilter, setEmployeeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Reassign Task State
  const [reassignModal, setReassignModal] = useState<{ taskId: string; taskTitle: string; currentEmployeeId: string } | null>(null);
  const [reassignTargetEmp, setReassignTargetEmp] = useState('');
  const [isReassigning, setIsReassigning] = useState(false);

  // Create Task Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [assignMode, setAssignMode] = useState<'employee' | 'team'>('employee');
  const [teamCode, setTeamCode] = useState('');
  const [notice, setNotice] = useState('');
  const [showTeamPreview, setShowTeamPreview] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [priority, setPriority] = useState('normal');
  const [deadline, setDeadline] = useState('');
  const [targetUnit, setTargetUnit] = useState('records');
  const [targetCount, setTargetCount] = useState('200');
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Lock background scrolling when modal is open
  useEffect(() => {
    if (showCreateModal || deleteTarget || reassignModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showCreateModal, deleteTarget, reassignModal]);

  const loadData = useCallback(async () => {
    try {
      const [tRes, eRes, cRes] = await Promise.all([
        api.get('/tasks').catch(() => ({ data: { tasks: [] } })),
        api.get('/employees').catch(() => ({ data: { employees: null } })),
        api.get('/tasks/categories').catch(() => ({ data: { categories: null } })),
      ]);
      if (tRes?.data?.tasks) setTasks(tRes.data.tasks);
      if (eRes?.data?.employees && eRes.data.employees.length > 0) {
        setEmployees(eRes.data.employees);
        try { localStorage.setItem('upf_cache_employees', JSON.stringify(eRes.data.employees)); } catch {}
      }
      if (cRes?.data?.categories && cRes.data.categories.length > 0) {
        setCategories(cRes.data.categories);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time task updates via SSE
  useSSE({
    task_updated: () => { loadData(); },
    live_board_update: () => { loadData(); },
  });

  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      setShowCreateModal(true);
      if (!employeeId && employees.length > 0) {
        setEmployeeId(employees[0].id);
      }
    }
  }, [searchParams, employees]);

  const handleCategoryChange = (catId: string) => {
    setCategoryId(catId);
    const selectedCat = categories.find(c => c.id === catId);
    const subList = selectedCat ? (SUBCATEGORY_MAP[selectedCat.name] || []) : [];
    setSubCategory(subList.length > 0 ? subList[0] : '');
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const targetEmpId = employeeId || (employees.length > 0 ? employees[0].id : '');
    if (!title.trim()) {
      setCreateError('Please enter a task title');
      return;
    }
    if (assignMode === 'team' && !teamCode) {
      setCreateError('Please select a team to assign this task');
      return;
    }
    if (assignMode === 'employee' && !targetEmpId) {
      setCreateError('Please select an employee to assign this task');
      return;
    }

    setIsCreating(true);
    try {
      const created = await api.post('/tasks', {
        title: title.trim(),
        description: description.trim() || undefined,
        ...(assignMode === 'team' ? { team: teamCode } : { employeeId: targetEmpId }),
        categoryId: categoryId || undefined,
        subCategory: subCategory || undefined,
        priority,
        deadline: deadline || undefined,
        targetUnit: targetUnit || undefined,
        targetCount: targetCount ? Number(targetCount) : undefined,
      });
      if (assignMode === 'team') {
        const n = created.data?.count ?? 0;
        const skipped: { name: string }[] = created.data?.skipped || [];
        setNotice(`Task assigned to ${n} ${n === 1 ? 'employee' : 'employees'} in ${teamCode}.` + (skipped.length ? ` Skipped (absent today): ${skipped.map(x => x.name).join(', ')}.` : ''));
      } else setNotice('');
      setShowCreateModal(false);
      setSearchParams({});
      setTitle(''); setDescription(''); setEmployeeId(''); setTeamCode(''); setAssignMode('employee'); setShowTeamPreview(false); setCategoryId(''); setSubCategory('');
      loadData();
    } catch (err: any) {
      console.error(err);
      setCreateError(err.response?.data?.error || 'Failed to create and assign task. Please check details.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleReassign = async () => {
    if (!reassignModal || !reassignTargetEmp) return;
    setIsReassigning(true);
    try {
      await api.patch(`/tasks/${reassignModal.taskId}`, {
        employeeId: reassignTargetEmp,
      });
      setReassignModal(null);
      setReassignTargetEmp('');
      loadData();
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to reassign task.');
    } finally {
      setIsReassigning(false);
    }
  };

  const handlePauseTask = async (id: string) => {
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await api.patch(`/tasks/${id}/pause`);
      loadData();
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const handleResumeTask = async (id: string) => {
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await api.patch(`/tasks/${id}/resume`);
      loadData();
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const handleStartTask = async (id: string) => {
    setActionLoading(p => ({ ...p, [id]: true }));
    try {
      await api.patch(`/tasks/${id}/start`);
      loadData();
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(p => ({ ...p, [id]: false }));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/tasks/${deleteTarget.id}`);
      setTasks(prev => prev.filter(t => t.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (e) {
      console.error(e);
    } finally {
      setIsDeleting(false);
    }
  };

  const closeModal = () => {
    setShowCreateModal(false);
    setSearchParams({});
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'in_progress':
        return { bg: '#dbeafe', color: '#2563eb', label: 'In Progress' };
      case 'paused':
        return { bg: '#fef3c7', color: '#d97706', label: 'Paused' };
      case 'approved':
        return { bg: '#dcfce7', color: '#16a34a', label: 'Approved' };
      case 'submitted':
        return { bg: '#f3e8ff', color: '#9333ea', label: 'Submitted' };
      case 'revision_required':
        return { bg: '#fee2e2', color: '#dc2626', label: 'Revision' };
      case 'carried_forward':
        return { bg: '#f1f5f9', color: '#64748b', label: 'Carried' };
      default:
        return { bg: '#f1f5f9', color: '#64748b', label: 'Pending' };
    }
  };

  const filteredTasks = sortTasksForWork(tasks).filter(t => {
    if (employeeFilter !== 'all' && t.employeeId !== employeeFilter) return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = t.title?.toLowerCase().includes(q);
      const matchName = t.employee?.user?.name?.toLowerCase().includes(q);
      const matchCat = t.category?.name?.toLowerCase().includes(q);
      if (!matchTitle && !matchName && !matchCat) return false;
    }
    return true;
  });

  const employeeOptions: DropdownOption[] = [
    { value: 'all', label: `All Employees`, count: tasks.length },
    ...employees.map(e => ({
      value: e.id,
      label: e.user.name,
      count: tasks.filter(t => t.employeeId === e.id).length,
    })),
  ];

  const statusOptions: DropdownOption[] = [
    { value: 'all', label: 'All Statuses' },
    { value: 'in_progress', label: 'In Progress', badgeBg: '#dbeafe', badgeColor: '#2563eb' },
    { value: 'paused', label: 'Paused', badgeBg: '#fef3c7', badgeColor: '#d97706' },
    { value: 'pending', label: 'Pending', badgeBg: '#f1f5f9', badgeColor: '#64748b' },
    { value: 'submitted', label: 'Submitted', badgeBg: '#f3e8ff', badgeColor: '#9333ea' },
    { value: 'approved', label: 'Approved', badgeBg: '#dcfce7', badgeColor: '#16a34a' },
    { value: 'revision_required', label: 'Revision', badgeBg: '#fee2e2', badgeColor: '#dc2626' },
  ];

  const modalEmployeeOptions: DropdownOption[] = employees.map(e => ({
    value: e.id,
    label: e.user.name,
    badge: e.employeeCode || e.department || 'BLR Office',
  }));

  // Teams are city codes (BLR, AMD, ...) taken from the employees' locations
  const employeeTeam = (e: any): string => e.team || (e.employeeCode && e.employeeCode.split('_')[1]) || '';
  const teamCounts: Record<string, number> = {};   // employees who will receive the task (present today)
  const teamAbsent: Record<string, number> = {};   // marked absent today, skipped
  employees.filter(e => e.isActive !== false).forEach(e => {
    const t = employeeTeam(e);
    if (!t) return;
    if (e.absentToday) teamAbsent[t] = (teamAbsent[t] || 0) + 1; else teamCounts[t] = (teamCounts[t] || 0) + 1;
  });
  const teamCodes = Array.from(new Set([...Object.keys(teamCounts), ...Object.keys(teamAbsent)])).sort();
  const modalTeamOptions: DropdownOption[] = teamCodes.map(t => ({
    value: t,
    label: t,
    badge: (teamCounts[t] || 0) + ((teamCounts[t] || 0) === 1 ? ' employee' : ' employees') + (teamAbsent[t] ? `, ${teamAbsent[t]} absent` : ''),
  }));

  const teamMembers = teamCode ? employees.filter(e => e.isActive !== false && employeeTeam(e) === teamCode) : [];

  const modalCategoryOptions: DropdownOption[] = categories.map(c => ({
    value: c.id,
    label: c.name,
  }));

  const selectedCatObj = categories.find(c => c.id === categoryId);
  const subList = selectedCatObj ? (SUBCATEGORY_MAP[selectedCatObj.name] || []) : [];
  const modalSubCategoryOptions: DropdownOption[] = subList.map(s => ({
    value: s,
    label: s,
  }));

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>Task Management</h1>
          <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>Assign daily operational tasks, track real-time active status, and manage task lifecycle.</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowCreateModal(true)}
          style={{
            background: 'linear-gradient(135deg, #3c50e0 0%, #2938b8 100%)',
            color: 'white', border: 'none', borderRadius: '12px', padding: '0.65rem 1.25rem',
            fontWeight: 800, fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem',
            boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)', cursor: 'pointer'
          }}
        >
          <Plus size={18} /> Create New Task
        </button>
      </div>

      {notice && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', borderRadius: '12px', padding: '0.75rem 1rem', marginBottom: '1.25rem', fontSize: '0.8125rem', fontWeight: 700 }}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#065f46', padding: 0, display: 'flex' }}><X size={16} /></button>
        </div>
      )}

      {/* Filter Toolbar: Custom Themed Dropdowns & Search */}
      <div style={{
        display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between',
        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '0.875rem 1.25rem',
        marginBottom: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', flex: 1 }}>
          {/* Custom Employee Dropdown */}
          <CustomDropdown
            value={employeeFilter}
            onChange={setEmployeeFilter}
            options={employeeOptions}
            icon={<User size={15} />}
            minWidth="230px"
          />

          {/* Custom Status Dropdown */}
          <CustomDropdown
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusOptions}
            icon={<FilterIcon size={14} />}
            minWidth="175px"
          />

          {/* Search Box */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: '220px' }}>
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '11px', pointerEvents: 'none' }} />
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search task title..."
              style={{
                width: '100%', padding: '0.55rem 0.85rem 0.55rem 2.1rem',
                background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                fontSize: '0.8125rem', fontWeight: 500, color: '#1c2434', outline: 'none',
                boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
              }}
            />
          </div>
        </div>

        {/* Counter Badge */}
        <div style={{
          fontSize: '0.8125rem', fontWeight: 700, color: '#64748b',
          background: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0'
        }}>
          Showing <strong style={{ color: '#3c50e0' }}>{filteredTasks.length}</strong> of {tasks.length} tasks
        </div>
      </div>

      {/* Main Table Card */}
      <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TASK TITLE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>ASSIGNED EMPLOYEE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>CATEGORY &amp; SUB</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>PRIORITY</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>WORK UNIT TARGET</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>STATUS</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>Loading tasks...</td></tr>
              ) : filteredTasks.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  {tasks.length === 0 ? 'No tasks found. Click "Create New Task" to assign work.' : 'No tasks match the selected employee or status filter.'}
                </td></tr>
              ) : (
                filteredTasks.map(t => {
                  const sb = getStatusBadge(t.status);
                  const isBusy = actionLoading[t.id];
                  return (
                    <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1rem 1.25rem', fontWeight: 700, color: '#0f172a' }}>
                        <div>{t.title}</div>
                        {t.description && <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400, marginTop: '2px' }}>{t.description}</div>}
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          {t.employeeId ? (
                            <Link
                              to={`/employees/${t.employeeId}`}
                              style={{ fontWeight: 700, color: '#3c50e0', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                              title="Click to view employee profile"
                            >
                              <User size={13} /> {t.employee?.user?.name || 'Employee'}
                            </Link>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>Unassigned</span>
                          )}
                          <button
                            onClick={() => {
                              setReassignModal({
                                taskId: t.id,
                                taskTitle: t.title,
                                currentEmployeeId: t.employeeId || '',
                              });
                              setReassignTargetEmp(t.employeeId || (employees[0]?.id || ''));
                            }}
                            title="Reassign to another employee"
                            style={{
                              background: '#eff2fe', border: '1px solid #dbe4fe', color: '#3c50e0',
                              borderRadius: '6px', fontSize: '0.7rem', fontWeight: 800, padding: '0.15rem 0.5rem',
                              cursor: 'pointer'
                            }}
                          >
                            Reassign
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', alignItems: 'flex-start' }}>
                          <span style={{ background: '#f1f5f9', color: '#1e293b', padding: '0.25rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 700 }}>
                            {t.category?.name || 'General'}
                          </span>
                          {t.subCategory && (
                            <span style={{ background: '#eff2fe', color: '#3c50e0', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 700 }}>
                              {t.subCategory}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{
                          background: t.priority === 'high' ? '#fee2e2' : '#fef3c7',
                          color: t.priority === 'high' ? '#dc2626' : '#d97706',
                          padding: '0.25rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase'
                        }}>
                          {t.priority || 'NORMAL'}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#16a34a' }}>
                        {t.targetCount ? `${t.targetCount} ${t.targetUnit || 'units'}` : 'N/A'}
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{
                          background: sb.bg,
                          color: sb.color,
                          padding: '0.25rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800
                        }}>
                          {sb.label}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                          {/* Pause / Resume Controls for Admin */}
                          {t.status === 'in_progress' ? (
                            <button
                              title="Pause Task"
                              disabled={isBusy}
                              onClick={() => handlePauseTask(t.id)}
                              style={{
                                padding: '0.35rem 0.75rem', background: '#fef3c7', border: '1px solid #fde68a',
                                borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, color: '#d97706',
                                display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer'
                              }}
                            >
                              <Pause size={13} fill="currentColor" /> Pause
                            </button>
                          ) : t.status === 'paused' ? (
                            <button
                              title="Resume Task"
                              disabled={isBusy}
                              onClick={() => handleResumeTask(t.id)}
                              style={{
                                padding: '0.35rem 0.75rem', background: '#dbeafe', border: '1px solid #bfdbfe',
                                borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, color: '#2563eb',
                                display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer'
                              }}
                            >
                              <Play size={13} fill="currentColor" /> Resume
                            </button>
                          ) : t.status === 'pending' ? (
                            <button
                              title="Start Task"
                              disabled={isBusy}
                              onClick={() => handleStartTask(t.id)}
                              style={{
                                padding: '0.35rem 0.75rem', background: '#eff6ff', border: '1px solid #dbeafe',
                                borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, color: '#2563eb',
                                display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer'
                              }}
                            >
                              <Play size={13} /> Start
                            </button>
                          ) : null}

                          {/* Delete Task */}
                          <button
                            title="Delete Task"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget({ id: t.id, title: t.title })}
                            style={{
                              padding: '0.35rem 0.5rem', background: '#fee2e2', border: '1px solid #fecaca',
                              borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, color: '#dc2626',
                              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* CUSTOM THEMED DELETE CONFIRMATION MODAL                                    */}
      {/* ========================================================================= */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Task"
        message={`Are you sure you want to permanently delete task "${deleteTarget?.title}"? All associated submission data and tracking entries will be removed.`}
        confirmText="Delete Task"
        cancelText="Keep Task"
        isLoading={isDeleting}
        type="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* ========================================================================= */}
      {/* REDESIGNED PREMIUM GLASSMORPHISM CREATE NEW TASK MODAL                   */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(12px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
            overflowY: 'auto'
          }}
          onClick={closeModal}
        >
          <div
            style={{
              width: '100%', maxWidth: '640px', background: '#ffffff',
              borderRadius: '24px', border: '1px solid #e2e8f0',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              padding: '2rem', position: 'relative',
              maxHeight: '90vh', overflowY: 'auto'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '16px', background: '#eff2fe', border: '1px solid #dbe4fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckSquare size={24} color="#3c50e0" />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Create New Operational Task</h2>
                  <p style={{ fontSize: '0.8125rem', color: '#64748b', margin: '2px 0 0 0' }}>Assign work unit targets, set deadlines, and track daily progress.</p>
                </div>
              </div>
              <button
                onClick={closeModal}
                style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Form Fields */}
            <form onSubmit={handleCreateTask} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {createError && (
                <div style={{ padding: '0.75rem 1rem', background: '#fee2e2', border: '1px solid #fecaca', borderRadius: '12px', color: '#dc2626', fontSize: '0.8125rem', fontWeight: 700 }}>
                  {createError}
                </div>
              )}
              
              {/* Task Title */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.375rem' }}>
                  Task Title *
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <CheckSquare size={17} color="#94a3b8" style={{ position: 'absolute', left: '12px' }} />
                  <input
                    required
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Amazon ASIN Product Listing Audit"
                    style={{
                      width: '100%', padding: '0.65rem 0.875rem 0.65rem 2.4rem',
                      background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                      fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none'
                    }}
                  />
                </div>
              </div>

              {/* Assign to an employee or to a whole team */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.375rem', flexWrap: 'wrap' }}>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#334155' }}>
                    {assignMode === 'team' ? 'Assign To Team *' : 'Assign To Employee *'}
                  </label>
                  <div role="tablist" aria-label="Assign to" style={{ display: 'inline-flex', padding: '3px', background: '#f1f5f9', borderRadius: '10px', gap: '2px' }}>
                    {([['employee', 'Employee'], ['team', 'Team']] as const).map(([mode, text]) => (
                      <button
                        key={mode}
                        type="button"
                        role="tab"
                        aria-selected={assignMode === mode}
                        onClick={() => setAssignMode(mode)}
                        style={{
                          padding: '0.3rem 0.85rem', borderRadius: '8px', border: 'none', cursor: 'pointer',
                          fontSize: '0.75rem', fontWeight: 800,
                          background: assignMode === mode ? '#ffffff' : 'transparent',
                          color: assignMode === mode ? '#2563eb' : '#64748b',
                          boxShadow: assignMode === mode ? '0 1px 3px rgba(15,23,42,0.12)' : 'none',
                          transition: 'background-color 160ms cubic-bezier(0.23,1,0.32,1), color 160ms cubic-bezier(0.23,1,0.32,1)',
                        }}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
                {assignMode === 'team' ? (
                  <>
                    <CustomDropdown
                      value={teamCode}
                      onChange={setTeamCode}
                      options={modalTeamOptions}
                      icon={<Users size={15} />}
                      placeholder="Select Team (BLR, AMD...)"
                      width="100%"
                    />
                    {teamCode && (
                      <div style={{ marginTop: '0.375rem', fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>
                        This creates one task for each of the {teamCounts[teamCode] || 0} {(teamCounts[teamCode] || 0) === 1 ? 'employee' : 'employees'} in {teamCode} who {(teamCounts[teamCode] || 0) === 1 ? 'is' : 'are'} not absent today.{teamAbsent[teamCode] ? ` ${teamAbsent[teamCode]} absent ${teamAbsent[teamCode] === 1 ? 'employee is' : 'employees are'} skipped and will not see it when they return.` : ''}
                      </div>
                    )}
                    {teamCode && (
                      <div style={{ marginTop: '0.5rem' }}>
                        <button
                          type="button"
                          onClick={() => setShowTeamPreview(v => !v)}
                          aria-expanded={showTeamPreview}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#2563eb', fontSize: '0.75rem', fontWeight: 800 }}
                        >
                          {showTeamPreview ? 'Hide' : 'Preview'} employees in {teamCode} ({teamMembers.length})
                        </button>
                        {showTeamPreview && (
                          <div style={{ marginTop: '0.5rem', border: '1px solid #e2e8f0', borderRadius: '12px', background: '#f8fafc', maxHeight: '180px', overflowY: 'auto' }}>
                            {teamMembers.map((m, i) => (
                              <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.5rem 0.75rem', borderTop: i === 0 ? 'none' : '1px solid #e2e8f0' }}>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.user?.name}</div>
                                  <div style={{ fontSize: '0.6875rem', fontWeight: 600, color: '#64748b' }}>{m.employeeCode || m.location || ''}</div>
                                </div>
                                <span style={{
                                  flexShrink: 0, whiteSpace: 'nowrap', fontSize: '0.6875rem', fontWeight: 800, padding: '0.15rem 0.5rem', borderRadius: '6px',
                                  background: m.absentToday ? '#fee2e2' : '#dcfce7', color: m.absentToday ? '#dc2626' : '#16a34a',
                                }}>
                                  {m.absentToday ? 'Absent, skipped' : 'Will receive'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <CustomDropdown
                    value={employeeId}
                    onChange={setEmployeeId}
                    options={modalEmployeeOptions}
                    icon={<User size={15} />}
                    placeholder="Select Employee..."
                    width="100%"
                  />
                )}
              </div>

              {/* Grid: Category & Subcategory Custom Themed Dropdowns */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.375rem' }}>
                    Category *
                  </label>
                  <CustomDropdown
                    value={categoryId}
                    onChange={handleCategoryChange}
                    options={modalCategoryOptions}
                    icon={<Folder size={15} />}
                    placeholder="Select Category..."
                    width="100%"
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.375rem' }}>
                    Subcategory *
                  </label>
                  <CustomDropdown
                    value={subCategory}
                    onChange={setSubCategory}
                    options={modalSubCategoryOptions}
                    icon={<Layers size={15} />}
                    placeholder={categoryId ? 'Select Subcategory...' : 'Select Category first'}
                    disabled={!categoryId}
                    width="100%"
                  />
                </div>
              </div>

              {/* Priority Selector Pills */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.375rem' }}>
                  Priority Level
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => setPriority('high')}
                    style={{
                      padding: '0.55rem', borderRadius: '10px', fontSize: '0.8125rem', fontWeight: 800,
                      border: priority === 'high' ? '2px solid #dc2626' : '1px solid #e2e8f0',
                      background: priority === 'high' ? '#fee2e2' : '#ffffff',
                      color: priority === 'high' ? '#dc2626' : '#64748b', cursor: 'pointer'
                    }}
                  >
                    HIGH
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriority('normal')}
                    style={{
                      padding: '0.55rem', borderRadius: '10px', fontSize: '0.8125rem', fontWeight: 800,
                      border: priority === 'normal' ? '2px solid #3c50e0' : '1px solid #e2e8f0',
                      background: priority === 'normal' ? '#eff2fe' : '#ffffff',
                      color: priority === 'normal' ? '#3c50e0' : '#64748b', cursor: 'pointer'
                    }}
                  >
                    NORMAL
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriority('low')}
                    style={{
                      padding: '0.55rem', borderRadius: '10px', fontSize: '0.8125rem', fontWeight: 800,
                      border: priority === 'low' ? '2px solid #64748b' : '1px solid #e2e8f0',
                      background: priority === 'low' ? '#f1f5f9' : '#ffffff',
                      color: priority === 'low' ? '#334155' : '#64748b', cursor: 'pointer'
                    }}
                  >
                    LOW
                  </button>
                </div>
              </div>

              {/* Grid: Target Count & Unit Name */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.375rem' }}>
                    Target Work Units
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Target size={17} color="#94a3b8" style={{ position: 'absolute', left: '12px' }} />
                    <input
                      type="number"
                      value={targetCount}
                      onChange={e => setTargetCount(e.target.value)}
                      placeholder="e.g. 200"
                      style={{
                        width: '100%', padding: '0.65rem 0.875rem 0.65rem 2.4rem',
                        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                        fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.375rem' }}>
                    Unit Name (Records, SKUs, Rows)
                  </label>
                  <input
                    value={targetUnit}
                    onChange={e => setTargetUnit(e.target.value)}
                    placeholder="e.g. ASINs, records, tickets"
                    style={{
                      width: '100%', padding: '0.65rem 0.875rem',
                      background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                      fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none'
                    }}
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.375rem' }}>
                  Work Instructions / Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Provide any specific guidelines or criteria for this task..."
                  style={{
                    width: '100%', padding: '0.65rem 0.875rem',
                    background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                    fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none', resize: 'none'
                  }}
                />
              </div>

              {/* Custom Themed DateTimePicker */}
              <DateTimePicker
                value={deadline}
                onChange={setDeadline}
                label="Target Completion Deadline"
              />

              {/* Modal Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.875rem', marginTop: '0.75rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={closeModal}
                  style={{
                    padding: '0.65rem 1.25rem', borderRadius: '12px', background: '#f8fafc',
                    border: '1px solid #e2e8f0', fontSize: '0.875rem', fontWeight: 700, color: '#475569', cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isCreating}
                  style={{
                    padding: '0.65rem 1.5rem', borderRadius: '12px',
                    background: 'linear-gradient(135deg, #3c50e0 0%, #2938b8 100%)',
                    border: 'none', fontSize: '0.875rem', fontWeight: 800, color: '#ffffff',
                    boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)', cursor: 'pointer'
                  }}
                >
                  {isCreating ? 'Assigning...' : 'Assign & Dispatch Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* REASSIGN TASK MODAL                                                       */}
      {/* ========================================================================= */}
      {reassignModal && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(12px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
          }}
          onClick={() => setReassignModal(null)}
        >
          <div
            style={{
              width: '100%', maxWidth: '480px', background: '#ffffff',
              borderRadius: '24px', border: '1px solid #e2e8f0',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              padding: '2rem', position: 'relative'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#eff2fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <User size={20} color="#3c50e0" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Reassign Task</h3>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '2px 0 0 0' }}>Assign "{reassignModal.taskTitle}" to another employee.</p>
                </div>
              </div>
              <button
                onClick={() => setReassignModal(null)}
                style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.5rem' }}>
                Select New Employee:
              </label>
              <CustomDropdown
                value={reassignTargetEmp}
                onChange={setReassignTargetEmp}
                options={modalEmployeeOptions}
                icon={<User size={15} />}
                placeholder="Choose employee..."
                width="100%"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setReassignModal(null)}
                style={{ padding: '0.55rem 1.1rem', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.8125rem', fontWeight: 700, color: '#475569', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isReassigning || !reassignTargetEmp}
                onClick={handleReassign}
                style={{
                  padding: '0.55rem 1.25rem', borderRadius: '10px',
                  background: 'linear-gradient(135deg, #3c50e0 0%, #2938b8 100%)',
                  border: 'none', fontSize: '0.8125rem', fontWeight: 800, color: '#ffffff',
                  boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)', cursor: 'pointer'
                }}
              >
                {isReassigning ? 'Reassigning...' : 'Confirm Reassign'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
