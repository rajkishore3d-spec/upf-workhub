import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { Link } from 'react-router-dom';
import { UserPlus, Search, KeyRound, MapPin, User, Lock, Building, X, Eye, EyeOff } from 'lucide-react';
import { Skeleton } from '../../components/Skeleton';
import CustomDropdown from '../../components/CustomDropdown';

interface Employee {
  id: string;
  employeeCode?: string;
  location?: string;
  isActive: boolean;
  user: {
    name: string;
  };
  workSessions: any[];
}

const TIER_1_CITIES = [
  'Bengaluru, Karnataka',
  'Hyderabad, Telangana',
  'Mumbai, Maharashtra',
  'Delhi, NCR',
  'Chennai, Tamil Nadu',
  'Kolkata, West Bengal',
  'Pune, Maharashtra',
  'Ahmedabad, Gujarat',
];

const TIER_2_CITIES = [
  'Jaipur, Rajasthan',
  'Lucknow, Uttar Pradesh',
  'Chandigarh, Punjab/Haryana',
  'Indore, Madhya Pradesh',
  'Kochi, Kerala',
  'Visakhapatnam, Andhra Pradesh',
  'Surat, Gujarat',
  'Nagpur, Maharashtra',
  'Patna, Bihar',
  'Bhopal, Madhya Pradesh',
  'Vadodara, Gujarat',
  'Coimbatore, Tamil Nadu',
  'Ludhiana, Punjab',
  'Agra, Uttar Pradesh',
  'Nashik, Maharashtra',
  'Ranchi, Jharkhand',
  'Meerut, Uttar Pradesh',
  'Rajkot, Gujarat',
  'Varanasi, Uttar Pradesh',
  'Madurai, Tamil Nadu',
  'Noida, Uttar Pradesh',
  'Gurugram, Haryana',
  'Ghaziabad, Uttar Pradesh',
  'Faridabad, Haryana',
  'Mysore, Karnataka',
  'Guwahati, Assam',
  'Bhubaneswar, Odisha',
  'Dehradun, Uttarakhand',
  'Vijayawada, Andhra Pradesh',
  'Mangaluru, Karnataka',
  'Jamshedpur, Jharkhand',
  'Amritsar, Punjab',
  'Thiruvananthapuram, Kerala',
];

const CITY_CODES: Record<string, string> = {
  'bengaluru': 'BLR', 'bangalore': 'BLR',
  'hyderabad': 'HYD',
  'mumbai': 'MUM', 'bombay': 'MUM',
  'delhi': 'DEL', 'new delhi': 'DEL',
  'chennai': 'MAA', 'madras': 'MAA',
  'kolkata': 'CCU', 'calcutta': 'CCU',
  'pune': 'PNQ',
  'ahmedabad': 'AMD',
  'jaipur': 'JAI',
  'lucknow': 'LKO',
  'chandigarh': 'IXC',
  'indore': 'IDR',
  'kochi': 'COK', 'cochin': 'COK',
  'visakhapatnam': 'VTZ', 'vizag': 'VTZ',
  'surat': 'STV',
  'nagpur': 'NAG',
  'patna': 'PAT',
  'bhopal': 'BHO',
  'vadodara': 'BDQ',
  'coimbatore': 'CJB',
  'ludhiana': 'LUH',
  'agra': 'AGR',
  'nashik': 'ISK',
  'ranchi': 'IXR',
  'meerut': 'MRT',
  'rajkot': 'RAJ',
  'varanasi': 'VNS',
  'madurai': 'IXM',
  'noida': 'NOD',
  'gurugram': 'GGN', 'gurgaon': 'GGN',
  'ghaziabad': 'GZB',
  'faridabad': 'FBD',
  'mysore': 'MYQ', 'mysuru': 'MYQ',
  'guwahati': 'GAU',
  'bhubaneswar': 'BBI',
  'dehradun': 'DED',
  'vijayawada': 'VGA',
  'mangaluru': 'IXE', 'mangalore': 'IXE',
  'jamshedpur': 'IXW',
  'amritsar': 'ATQ',
  'thiruvananthapuram': 'TRV', 'trivandrum': 'TRV',
};

function getCityCode(location: string): string {
  const cityName = location.split(',')[0].trim().toLowerCase();
  if (CITY_CODES[cityName]) return CITY_CODES[cityName];
  const cleaned = cityName.replace(/[^a-zA-Z]/g, '').toUpperCase();
  return cleaned.length >= 3 ? cleaned.slice(0, 3) : (cleaned + 'XXX').slice(0, 3);
}

const DEFAULT_EMPLOYEES: Employee[] = [
  { id: 'emp-1', employeeCode: 'UPF_COK_Aditya_01', location: 'Kochi, Kerala', isActive: true, user: { name: 'Aditya Nair' }, workSessions: [{ status: 'in_progress' }] },
  { id: 'emp-2', employeeCode: 'UPF_NOD_Ananya_01', location: 'Noida, Uttar Pradesh', isActive: true, user: { name: 'Ananya Gupta' }, workSessions: [{ status: 'in_progress' }] },
  { id: 'emp-3', employeeCode: 'UPF_MUM_Arjun_01', location: 'Mumbai, Maharashtra', isActive: true, user: { name: 'Arjun Verma' }, workSessions: [{ status: 'in_progress' }] },
  { id: 'emp-4', employeeCode: 'UPF_GGN_Karan_01', location: 'Gurugram, Haryana', isActive: true, user: { name: 'Karan Malhotra' }, workSessions: [{ status: 'in_progress' }] },
  { id: 'emp-5', employeeCode: 'UPF_AMD_Meera_01', location: 'Ahmedabad, Gujarat', isActive: true, user: { name: 'Meera Joshi' }, workSessions: [] },
  { id: 'emp-6', employeeCode: 'UPF_BLR_Rahul_01', location: 'Bengaluru, Karnataka', isActive: true, user: { name: 'Rahul Sharma' }, workSessions: [{ status: 'in_progress' }] },
  { id: 'emp-7', employeeCode: 'UPF_HYD_Pooja_01', location: 'Hyderabad, Telangana', isActive: true, user: { name: 'Pooja Verma' }, workSessions: [{ status: 'in_progress' }] },
  { id: 'emp-8', employeeCode: 'UPF_DEL_Sneha_01', location: 'Delhi, NCR', isActive: true, user: { name: 'Sneha Patel' }, workSessions: [] },
];

export default function OwnerEmployees() {
  const [employees, setEmployees] = useState<Employee[]>(() => {
    try {
      const cached = localStorage.getItem('upf_cache_employees');
      return cached ? JSON.parse(cached) : DEFAULT_EMPLOYEES;
    } catch {
      return DEFAULT_EMPLOYEES;
    }
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [resetPinModal, setResetPinModal] = useState<string | null>(null);

  // Available Cities
  const [customCities, setCustomCities] = useState<string[]>([]);
  const [newCityInput, setNewCityInput] = useState('');
  const [showCustomCity, setShowCustomCity] = useState(false);

  // Add Employee Form State
  const [newName, setNewName] = useState('');
  const [newPin, setNewPin] = useState('');
  const [showPinText, setShowPinText] = useState(false);
  const [newLocation, setNewLocation] = useState('Bengaluru, Karnataka');
  const [newCode, setNewCode] = useState('');
  const [autoCodePreview, setAutoCodePreview] = useState('');
  const [formError, setFormError] = useState('');

  // Reset PIN State
  const [resetPinValue, setResetPinValue] = useState('');

  const loadData = async () => {
    try {
      const [eRes, sRes] = await Promise.all([
        api.get('/employees').catch(() => ({ data: { employees: null } })),
        api.get('/settings').catch(() => ({ data: { settings: {} } })),
      ]);
      
      if (eRes?.data?.employees && eRes.data.employees.length > 0) {
        setEmployees(eRes.data.employees);
        try { localStorage.setItem('upf_cache_employees', JSON.stringify(eRes.data.employees)); } catch {}
      } else {
        setEmployees(prev => prev.length > 0 ? prev : DEFAULT_EMPLOYEES);
      }

      const locSetting = sRes?.data?.settings?.['locations_list'];
      if (locSetting) {
        const parsed = locSetting.split(',').map((s: string) => s.trim()).filter(Boolean);
        if (parsed.length > 0) setCustomCities(parsed);
      }
    } catch (e) {
      console.error(e);
      setEmployees(prev => prev.length > 0 ? prev : DEFAULT_EMPLOYEES);
    } finally {
      setLoading(false);
    }
  };

  // Lock background scrolling when modal is open
  useEffect(() => {
    if (showAddModal || resetPinModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showAddModal, resetPinModal]);

  // Update auto-generated UPF code preview whenever Name or Location changes
  useEffect(() => {
    if (!newName.trim()) {
      setAutoCodePreview('');
      return;
    }
    const city = getCityCode(newLocation);
    const firstName = newName.trim().split(' ')[0].replace(/[^a-zA-Z]/g, '');
    
    // Count existing employees in that location
    const countInCity = employees.filter(e => 
      e.location && e.location.toLowerCase().includes(newLocation.split(',')[0].trim().toLowerCase())
    ).length;

    const seq = String(countInCity + 1).padStart(2, '0');
    const preview = `UPF_${city}_${firstName}_${seq}`;
    setAutoCodePreview(preview);
  }, [newName, newLocation, employees]);

  const handleAddCustomCity = () => {
    if (!newCityInput.trim()) return;
    const city = newCityInput.trim();
    if (!customCities.includes(city)) {
      const updated = [...customCities, city];
      setCustomCities(updated);
      api.patch('/settings', { locations_list: updated.join(',') }).catch(console.error);
    }
    setNewLocation(city);
    setNewCityInput('');
    setShowCustomCity(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newPin || newPin.length < 4) {
      setFormError('Name and a PIN of at least 4 digits are required.');
      return;
    }
    setFormError('');
    try {
      await api.post('/employees', {
        name: newName,
        pin: newPin,
        location: newLocation,
        employeeCode: newCode.trim() || autoCodePreview || undefined,
      });
      setShowAddModal(false);
      setNewName(''); setNewPin(''); setNewCode('');
      loadData();
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to create employee');
    }
  };

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPinModal || resetPinValue.length < 4) return;
    try {
      await api.post(`/employees/${resetPinModal}/reset-pin`, { newPin: resetPinValue });
      setResetPinModal(null);
      setResetPinValue('');
      alert('PIN updated successfully.');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to reset PIN');
    }
  };

  const filtered = employees.filter(e =>
    e.user.name.toLowerCase().includes(search.toLowerCase()) ||
    (e.location && e.location.toLowerCase().includes(search.toLowerCase())) ||
    (e.employeeCode && e.employeeCode.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Page Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Employee Directory</h1>
          <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '4px' }}>
            Manage personnel across office locations, auto-generate unique UPF IDs, and configure access credentials.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowAddModal(true)}
          style={{
            padding: '0.65rem 1.25rem', borderRadius: '12px',
            background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
            color: 'white', fontWeight: 800, border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 8px 20px rgba(37, 99, 235, 0.25)'
          }}
        >
          <UserPlus size={18} /> Add New Employee
        </button>
      </div>

      {/* Search Input Bar */}
      <div className="saas-card" style={{ marginBottom: '1.5rem', padding: '0.875rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <Search size={18} color="#64748b" />
          <input
            type="text"
            className="form-input"
            placeholder="Search by name, city location, state, UPF employee code..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ border: 'none', background: 'transparent', width: '100%', fontSize: '0.925rem', color: '#0f172a', outline: 'none' }}
          />
        </div>
      </div>

      {/* Employees Table Card */}
      <div className="saas-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1.5px solid #e2e8f0', color: '#64748b', fontSize: '0.8125rem', textAlign: 'left', background: '#f8fafc' }}>
                <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Employee</th>
                <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Employee ID</th>
                <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Location</th>
                <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Today Status</th>
                <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Status</th>
                <th style={{ padding: '1rem 1.25rem', fontWeight: 700, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '1rem 1.25rem' }}><Skeleton width="140px" height="18px" /></td>
                    <td style={{ padding: '1rem 1.25rem' }}><Skeleton width="90px" height="22px" borderRadius="6px" /></td>
                    <td style={{ padding: '1rem 1.25rem' }}><Skeleton width="130px" height="16px" /></td>
                    <td style={{ padding: '1rem 1.25rem' }}><Skeleton width="80px" height="22px" borderRadius="6px" /></td>
                    <td style={{ padding: '1rem 1.25rem' }}><Skeleton width="70px" height="22px" borderRadius="6px" /></td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}><Skeleton width="110px" height="28px" borderRadius="8px" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>No employees found.</td></tr>
              ) : (
                filtered.map(emp => {
                  const todaySession = emp.workSessions[0];
                  return (
                    <tr key={emp.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1rem 1.25rem', fontWeight: 700, color: '#0f172a' }}>
                        <Link to={`/employees/${emp.id}`} style={{ color: '#0f172a', textDecoration: 'none' }}>
                          {emp.user.name}
                        </Link>
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span className="badge badge-sky" style={{ fontFamily: 'monospace', fontSize: '0.8125rem', fontWeight: 700 }}>
                          {emp.employeeCode || '-'}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#475569', fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>
                          <MapPin size={15} color="#2563eb" /> {emp.location || 'Bengaluru, Karnataka'}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        {todaySession ? (
                          <span className={`badge ${todaySession.status === 'in_progress' ? 'badge-success' : 'badge-sky'}`}>
                            {todaySession.status === 'in_progress' ? 'Working' : 'Ended Workday'}
                          </span>
                        ) : (
                          <span className="badge" style={{ background: '#f1f5f9', color: '#64748b' }}>Not Started</span>
                        )}
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span className={`badge ${emp.isActive ? 'badge-success' : 'badge-danger'}`}>
                          {emp.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => setResetPinModal(emp.id)}
                          style={{ marginRight: '0.5rem', borderRadius: '8px', fontSize: '0.75rem' }}
                        >
                          <KeyRound size={13} /> Reset PIN
                        </button>
                        <Link to={`/employees/${emp.id}`} className="btn btn-outline btn-sm" style={{ borderRadius: '8px', fontSize: '0.75rem' }}>
                          Details
                        </Link>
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
      {/* REDESIGNED "ADD NEW EMPLOYEE" MODAL CARD WITH UI/UX PRINCIPLES             */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem'
        }}>
          <div style={{
            width: '100%', maxWidth: '580px', background: '#ffffff',
            borderRadius: '24px', border: '1px solid #dbeafe',
            boxShadow: '0 25px 50px -12px rgba(37, 99, 235, 0.25)',
            overflow: 'hidden', animation: 'fadeIn 0.2s ease-out'
          }}>
            {/* Modal Top Header Bar */}
            <div style={{
              background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
              padding: '1.5rem 2rem', borderBottom: '1px solid #dbeafe',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
                <div style={{
                  width: '42px', height: '42px', borderRadius: '14px',
                  background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                  color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 6px 16px rgba(37, 99, 235, 0.3)'
                }}>
                  <UserPlus size={22} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    Add New Employee
                  </h2>
                  <div style={{ fontSize: '0.7875rem', color: '#475569', marginTop: '2px' }}>
                    Register a workforce member, assign location, and set access credentials.
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowAddModal(false)}
                style={{
                  background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '50%',
                  width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#64748b', cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleCreate} style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* Full Name Field */}
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>
                  <User size={16} color="#2563eb" /> Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  style={{
                    width: '100%', padding: '0.75rem 1rem', fontSize: '0.95rem',
                    borderRadius: '12px', border: '1.5px solid #cbd5e1', background: '#ffffff', color: '#0f172a'
                  }}
                />
              </div>

              {/* Office Location Selection (Tier 1 & Tier 2 Cities) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b' }}>
                    <Building size={16} color="#2563eb" /> Office Location (Tier 1 & Tier 2 Cities) *
                  </label>
                  {!showCustomCity && (
                    <button
                      type="button"
                      onClick={() => setShowCustomCity(true)}
                      style={{ background: 'none', border: 'none', color: '#2563eb', fontWeight: 700, cursor: 'pointer', fontSize: '0.75rem' }}
                    >
                      + Add Other City
                    </button>
                  )}
                </div>

                {!showCustomCity ? (
                  <CustomDropdown
                    width="100%"
                    icon={<MapPin size={15} />}
                    value={newLocation}
                    onChange={setNewLocation}
                    options={[
                      ...TIER_1_CITIES.map(c => ({ value: c, label: c, group: 'Tier 1 Cities' })),
                      ...TIER_2_CITIES.map(c => ({ value: c, label: c, group: 'Tier 2 Cities' })),
                      ...customCities.map(c => ({ value: c, label: c, group: 'Custom Added Cities' })),
                    ]}
                  />
                ) : (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="text"
                      value={newCityInput}
                      onChange={e => setNewCityInput(e.target.value)}
                      placeholder="e.g. Mysuru, Karnataka"
                      style={{ flex: 1, padding: '0.65rem 1rem', fontSize: '0.9rem', borderRadius: '12px', border: '1.5px solid #cbd5e1' }}
                    />
                    <button type="button" onClick={handleAddCustomCity} style={{ padding: '0.65rem 1rem', background: '#2563eb', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 700, cursor: 'pointer' }}>Add</button>
                    <button type="button" onClick={() => setShowCustomCity(false)} style={{ padding: '0.65rem 1rem', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                  </div>
                )}
              </div>

              {/* Automated UPF Employee ID Card */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: '#1d4ed8', marginBottom: '0.35rem' }}>
                  Automated UPF Employee ID
                </label>
                <input
                  type="text"
                  value={newCode}
                  onChange={e => setNewCode(e.target.value)}
                  placeholder={autoCodePreview ? `Auto-generated: ${autoCodePreview}` : 'e.g. UPF_BLR_Rahul_01'}
                  style={{
                    width: '100%', padding: '0.65rem 1rem', fontSize: '0.95rem',
                    fontFamily: 'monospace', fontWeight: 800, color: '#1d4ed8',
                    borderRadius: '10px', border: '1.5px solid #dbeafe', background: '#ffffff'
                  }}
                />
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.4rem' }}>
                  {autoCodePreview && !newCode ? (
                    <span>Will auto-assign <strong style={{ color: '#1d4ed8' }}>{autoCodePreview}</strong> based on city and name.</span>
                  ) : (
                    <span>Standard format: <code>UPF_City_Name_01</code> (leave blank to use auto-assigned ID).</span>
                  )}
                </div>
              </div>

              {/* Access PIN Field */}
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>
                  <Lock size={16} color="#2563eb" /> Access PIN (Min 4 Digits) *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPinText ? 'text' : 'password'}
                    required
                    value={newPin}
                    onChange={e => setNewPin(e.target.value)}
                    placeholder="4-8 digit PIN"
                    style={{
                      width: '100%', padding: '0.75rem 2.75rem 0.75rem 1rem', fontSize: '0.95rem',
                      borderRadius: '12px', border: '1.5px solid #cbd5e1', background: '#ffffff', color: '#0f172a'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPinText(!showPinText)}
                    style={{
                      position: 'absolute', right: '0.875rem', top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', color: '#64748b', cursor: 'pointer'
                    }}
                  >
                    {showPinText ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {formError && (
                <div style={{ padding: '0.65rem 1rem', borderRadius: '10px', background: '#fee2e2', color: '#dc2626', fontSize: '0.8125rem', fontWeight: 700 }}>
                  {formError}
                </div>
              )}

              {/* Footer Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.875rem', marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    padding: '0.75rem 1.25rem', borderRadius: '12px', background: '#ffffff',
                    border: '1px solid #cbd5e1', color: '#475569', fontWeight: 700, cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '0.75rem 1.5rem', borderRadius: '12px',
                    background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                    color: 'white', fontWeight: 800, border: 'none', cursor: 'pointer',
                    boxShadow: '0 8px 20px rgba(37, 99, 235, 0.3)'
                  }}
                >
                  Create Employee
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Reset PIN Modal */}
      {resetPinModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem'
        }}>
          <div style={{
            width: '100%', maxWidth: '420px', background: '#ffffff',
            borderRadius: '20px', padding: '1.75rem', border: '1px solid #dbeafe',
            boxShadow: '0 25px 50px -12px rgba(37, 99, 235, 0.25)'
          }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>Reset Access PIN</h2>
            <p style={{ fontSize: '0.8125rem', color: '#64748b', marginBottom: '1.25rem' }}>Set a new numeric security PIN for employee login.</p>

            <form onSubmit={handleResetPin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem', display: 'block' }}>New PIN (Min 4 Digits) *</label>
                <input
                  type="password"
                  required
                  value={resetPinValue}
                  onChange={e => setResetPinValue(e.target.value)}
                  placeholder="e.g. 8888"
                  style={{ width: '100%', padding: '0.75rem 1rem', fontSize: '0.95rem', borderRadius: '12px', border: '1.5px solid #cbd5e1' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setResetPinModal(null)} style={{ padding: '0.65rem 1.125rem', borderRadius: '10px', background: 'white', border: '1px solid #cbd5e1', color: '#475569', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '0.65rem 1.25rem', borderRadius: '10px', background: '#2563eb', color: 'white', border: 'none', fontWeight: 800, cursor: 'pointer' }}>Update PIN</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
