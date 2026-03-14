import React, { useState, useMemo, useRef } from 'react';
import { User, Hall, Role } from '../types';
import { getStore, saveStore, addAuditLog, bulkUploadUsers, bulkUploadHalls } from '../store';
import { 
  Users, History, Edit3, UserX, Plus, Building2, GitBranch,
  X, Shield, Save, Trash2, Building, UserPlus, Search, 
  CheckCircle2, AlertCircle, Download, Upload,
  LayoutDashboard, MapPin, Key, FileSpreadsheet, 
  AlertTriangle, Check, LayoutList, ChevronRight,
  Sparkles, Command, Fingerprint, ShieldCheck, UserMinus,
  Table as TableIcon, Users2, CheckSquare, Square, 
  ArrowRightLeft, Ban, UserCheck, Filter, CalendarCheck,
  Network, Settings2, Power, Wrench, Info, FileText,
  UploadCloud, FileUp, FileDown
} from 'lucide-react';

const ROLES: Role[] = ['ADMIN', 'HOD', 'HR', 'CEO', 'SUPPORT_IT', 'SUPPORT_EDP', 'USER', 'SECURITY'];

interface AdminPanelProps {
  user: User;
  triggerRefresh: () => void;
}

const AdminPanel: React.FC<AdminPanelProps> = ({ user, triggerRefresh }) => {
  const store = getStore();
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'users' | 'halls' | 'matrix' | 'audit'>('overview');
  
  // Matrix Management States
  const [matrixView, setMatrixView] = useState<'cards' | 'table'>('cards');
  const [matrixFilter, setMatrixFilter] = useState<'ALL' | 'ORPHANS'>('ALL');
  
  // User Management States
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isProvisioningUser, setIsProvisioningUser] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [showBulkMapModal, setShowBulkMapModal] = useState(false);

  // Hall Management States
  const [isProvisioningHall, setIsProvisioningHall] = useState(false);
  const [editingHall, setEditingHall] = useState<Hall | null>(null);

  // Bulk State
  const [showBulkModal, setShowBulkModal] = useState<{ active: boolean, type: 'USER' | 'HALL' | 'AUDIT' }>({ active: false, type: 'USER' });
  const [uploadStatus, setUploadStatus] = useState<{ type: 'success' | 'error', msg: string } | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- ANALYTICS ENGINE ---
  const analytics = useMemo(() => {
    const total = store.users.length;
    const managers = store.users.filter(u => u.isHOD || u.isManager || u.role === 'ADMIN' || u.role === 'CEO').length;
    const orphans = store.users.filter(u => !u.reportingTo && u.role !== 'CEO' && u.role !== 'ADMIN').length;
    
    return { total, managers, orphans };
  }, [store.users]);

  // --- HIERARCHY / MATRIX HELPERS ---
  const orphanedUsers = useMemo(() => {
    return store.users.filter(u => !u.reportingTo && u.role !== 'CEO' && u.role !== 'ADMIN');
  }, [store.users]);

  const leadershipNodes = useMemo(() => {
    return store.users.filter(u => u.isHOD || u.isManager || u.role === 'ADMIN' || u.role === 'CEO');
  }, [store.users]);

  const filteredMatrixUsers = useMemo(() => {
    let list = store.users;
    if (matrixFilter === 'ORPHANS') {
      list = orphanedUsers;
    }
    return list;
  }, [store.users, matrixFilter, orphanedUsers]);

  // --- CSV HELPERS ---
  const downloadCSV = (data: any[], filename: string) => {
    if (data.length === 0) return;
    const headers = Object.keys(data[0]).join(',');
    const rows = data.map(obj => Object.values(obj).map(v => `"${v}"`).join(',')).join('\n');
    const csvContent = `${headers}\n${rows}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleBulkExport = () => {
    if (showBulkModal.type === 'USER') downloadCSV(store.users, 'nexus_workforce');
    else if (showBulkModal.type === 'HALL') downloadCSV(store.halls, 'nexus_facilities');
    else if (showBulkModal.type === 'AUDIT') downloadCSV(store.auditLogs, 'nexus_audit_logs');
  };

  const downloadTemplate = () => {
    let headers = "";
    let example = "";
    if (showBulkModal.type === 'USER') {
      headers = "name,email,employeeCode,department,designation,role,isHOD,isManager\n";
      example = "Jane Doe,jane@nexus.com,NEX-101,Sales,Lead,USER,false,true";
    } else {
      headers = "id,name,capacity,status\n";
      example = "H-99,Project Room Z,15,AVAILABLE";
    }
    const blob = new Blob([headers + example], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus_${showBulkModal.type.toLowerCase()}_template.csv`;
    a.click();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const rows = text.split('\n').filter(row => row.trim() !== '');
      const headers = rows[0].split(',').map(h => h.trim());
      
      if (showBulkModal.type === 'USER') {
        const newUsers: User[] = rows.slice(1).map(row => {
          const values = row.split(',').map(v => v.trim());
          const obj: any = {};
          headers.forEach((h, i) => obj[h] = values[i]);
          return {
            id: Math.random().toString(36).substr(2, 9),
            name: obj.name,
            email: obj.email,
            employeeCode: obj.employeeCode,
            department: obj.department || 'IT',
            designation: obj.designation || 'Staff',
            role: (obj.role as Role) || 'USER',
            isHOD: obj.isHOD === 'true',
            isManager: obj.isManager === 'true',
            status: 'ACTIVE',
            createdAt: new Date().toISOString(),
            password: 'Emp@123'
          } as User;
        });
        const count = bulkUploadUsers(newUsers);
        setUploadStatus({ type: 'success', msg: `Imported ${count} new nodes.` });
        addAuditLog(user, 'BULK_IMPORT', `Imported ${count} users.`);
      } else if (showBulkModal.type === 'HALL') {
        const newHalls: Hall[] = rows.slice(1).map(row => {
          const values = row.split(',').map(v => v.trim());
          const obj: any = {};
          headers.forEach((h, i) => obj[h] = values[i]);
          return {
            id: obj.id || `H-${Math.random().toString(36).substr(2, 4).toUpperCase()}`,
            name: obj.name,
            capacity: parseInt(obj.capacity) || 10,
            status: (obj.status as any) || 'AVAILABLE'
          } as Hall;
        });
        const count = bulkUploadHalls(newHalls);
        setUploadStatus({ type: 'success', msg: `Commissioned ${count} new facilities.` });
        addAuditLog(user, 'BULK_HALL_IMPORT', `Imported ${count} halls.`);
      }
      triggerRefresh();
    };
    reader.readAsText(file);
  };

  const toggleUserSelection = (id: string) => {
    setSelectedUserIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkSetManager = (managerId: string) => {
    const data = getStore();
    const manager = data.users.find(u => u.id === managerId);
    if (!manager) return;

    data.users = data.users.map(u => {
      if (selectedUserIds.includes(u.id)) {
        return { ...u, reportingTo: managerId };
      }
      return u;
    });

    addAuditLog(user, 'BULK_MANAGER_ASSIGN', `Assigned ${selectedUserIds.length} users to ${manager.name}`);
    saveStore(data);
    setSelectedUserIds([]);
    setShowBulkMapModal(false);
    triggerRefresh();
  };

  const handleUserUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const isNew = isProvisioningUser && !editingUser;
    const fd = new FormData(e.currentTarget);
    const data = getStore();
    
    const userData = {
      name: fd.get('name') as string,
      employeeCode: fd.get('employeeCode') as string,
      department: fd.get('department') as string,
      role: fd.get('role') as Role,
      isHOD: fd.get('isHOD') === 'on',
      isManager: fd.get('isManager') === 'on',
      hasCeoBookingAccess: fd.get('hasCeoBookingAccess') === 'on',
      designation: fd.get('designation') as string,
      reportingTo: fd.get('reportingTo') as string || undefined,
    };

    if (isNew) {
      const newUser: User = {
        id: Math.random().toString(36).substr(2, 9),
        ...userData,
        email: `${userData.name.toLowerCase().replace(/\s/g, '.')}@nexus.com`,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        password: 'Emp@123'
      };
      data.users.push(newUser);
      addAuditLog(user, 'CREATE_USER', `Initialized profile for ${newUser.name}`);
    } else if (editingUser) {
      const idx = data.users.findIndex(u => u.id === editingUser.id);
      if (idx !== -1) {
        data.users[idx] = { ...data.users[idx], ...userData };
        addAuditLog(user, 'UPDATE_USER', `Updated profile for ${data.users[idx].name}`);
      }
    }
    
    saveStore(data);
    setEditingUser(null);
    setIsProvisioningUser(false);
    triggerRefresh();
  };

  const handleHallUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = getStore();
    
    const hallData = {
      name: fd.get('name') as string,
      capacity: parseInt(fd.get('capacity') as string),
      status: fd.get('status') as any
    };

    if (editingHall) {
      const idx = data.halls.findIndex(h => h.id === editingHall.id);
      if (idx !== -1) {
        data.halls[idx] = { ...data.halls[idx], ...hallData };
        addAuditLog(user, 'UPDATE_HALL', `Updated facility: ${hallData.name}`);
      }
    } else {
      const newHall: Hall = {
        id: `H-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        ...hallData
      };
      data.halls.push(newHall);
      addAuditLog(user, 'CREATE_HALL', `Added new facility: ${newHall.name}`);
    }

    saveStore(data);
    setEditingHall(null);
    setIsProvisioningHall(false);
    triggerRefresh();
  };

  const deleteHall = (id: string) => {
    if (!window.confirm("Are you sure you want to decommission this facility?")) return;
    const data = getStore();
    const hall = data.halls.find(h => h.id === id);
    data.halls = data.halls.filter(h => h.id !== id);
    addAuditLog(user, 'DELETE_HALL', `Decommissioned facility: ${hall?.name || id}`);
    saveStore(data);
    triggerRefresh();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-24 relative">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black dark:text-white uppercase tracking-tight">Enterprise Governance</h1>
          <p className="text-gray-500 dark:text-slate-400 text-sm">Organizational hierarchy and workforce management</p>
        </div>
        <div className="flex bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl overflow-x-auto shadow-sm p-1 no-scrollbar">
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'users', label: 'Workforce', icon: Shield },
            { id: 'matrix', label: 'Hierarchy Map', icon: Network },
            { id: 'halls', label: 'Facilities', icon: MapPin },
            { id: 'audit', label: 'Audit Logs', icon: History }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`flex items-center space-x-2 px-4 py-2 transition-all font-bold text-xs shrink-0 rounded-xl ${
                activeSubTab === tab.id ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <tab.icon size={14} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden min-h-[600px]">
        {activeSubTab === 'overview' && (
          <div className="p-10 space-y-10">
             <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="p-8 bg-blue-50 dark:bg-blue-900/20 rounded-[2rem] border border-blue-100 dark:border-blue-900/30">
                   <p className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-2">Workforce Total</p>
                   <p className="text-4xl font-black text-blue-900 dark:text-white">{analytics.total}</p>
                </div>
                <div className="p-8 bg-indigo-50 dark:bg-indigo-900/20 rounded-[2rem] border border-indigo-100 dark:border-indigo-900/30">
                   <p className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-2">Leadership Nodes</p>
                   <p className="text-4xl font-black text-indigo-900 dark:text-white">{analytics.managers}</p>
                </div>
                <div className="p-8 bg-amber-50 dark:bg-amber-900/20 rounded-[2rem] border border-amber-100 dark:border-amber-900/30">
                   <p className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest mb-2">Orphaned Nodes</p>
                   <p className="text-4xl font-black text-amber-900 dark:text-white">{analytics.orphans}</p>
                </div>
             </div>
          </div>
        )}

        {activeSubTab === 'users' && (
          <div className="flex flex-col">
            <div className="p-6 border-b dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gray-50/30 dark:bg-slate-900">
              <div className="relative w-full max-w-sm">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                 <input type="text" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search node by name, ID..." className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:text-white" />
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => setShowBulkModal({ active: true, type: 'USER' })} className="bg-white dark:bg-slate-800 border dark:border-slate-700 text-slate-700 dark:text-slate-300 px-6 py-2.5 rounded-xl text-xs font-bold shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2"><Upload size={18} /> Bulk Ops</button>
                <button onClick={() => setIsProvisioningUser(true)} className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-xl hover:bg-blue-700 active:scale-95 transition-all flex items-center gap-2"><UserPlus size={18} /> New Node</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b dark:border-slate-800">
                  <tr>
                    <th className="px-8 py-5 w-12">
                       <button onClick={() => selectedUserIds.length === store.users.length ? setSelectedUserIds([]) : setSelectedUserIds(store.users.map(u => u.id))} className="text-slate-400">
                          {selectedUserIds.length === store.users.length ? <CheckSquare size={18} /> : <Square size={18} />}
                       </button>
                    </th>
                    <th className="px-8 py-5">Profile Node</th>
                    <th className="px-8 py-5">Designation</th>
                    <th className="px-8 py-5">Governance</th>
                    <th className="px-8 py-5 text-right">Ops</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {store.users.filter(u => u.name.toLowerCase().includes(userSearch.toLowerCase())).map(u => (
                    <tr key={u.id} className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group ${selectedUserIds.includes(u.id) ? 'bg-blue-50/30 dark:bg-blue-900/10' : ''}`}>
                      <td className="px-8 py-5">
                         <button onClick={() => toggleUserSelection(u.id)} className={`${selectedUserIds.includes(u.id) ? 'text-blue-600' : 'text-slate-300'}`}>
                           {selectedUserIds.includes(u.id) ? <CheckSquare size={18} /> : <Square size={18} />}
                         </button>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600 font-bold text-sm">{u.name.charAt(0)}</div>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-sm">{u.name}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{u.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <p className="text-xs font-bold dark:text-slate-300">{u.designation}</p>
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest">{u.department}</p>
                      </td>
                      <td className="px-8 py-5">
                         <div className="flex flex-wrap gap-2">
                            <span className="text-[9px] font-black px-2 py-1 rounded-full border dark:border-slate-700 dark:text-slate-300 uppercase tracking-tighter shadow-sm">{u.role}</span>
                            {u.isHOD && <span className="text-[9px] font-black px-2 py-1 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 uppercase tracking-tighter">HOD</span>}
                            {u.isManager && <span className="text-[9px] font-black px-2 py-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 uppercase tracking-tighter">Manager</span>}
                         </div>
                      </td>
                      <td className="px-8 py-5 text-right">
                        <button onClick={() => setEditingUser(u)} className="p-2 text-slate-400 hover:text-blue-600 transition-colors"><Edit3 size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSubTab === 'halls' && (
          <div className="flex flex-col">
            <div className="p-8 border-b dark:border-slate-800 flex justify-between items-center bg-gray-50/30 dark:bg-slate-900">
               <div>
                  <h3 className="text-lg font-black dark:text-white uppercase tracking-tight">Facility Inventory</h3>
                  <p className="text-xs text-slate-400 font-medium">Manage shared spaces and conference room availability</p>
               </div>
               <div className="flex items-center gap-3">
                <button onClick={() => setShowBulkModal({ active: true, type: 'HALL' })} className="bg-white dark:bg-slate-800 border dark:border-slate-700 text-slate-700 dark:text-slate-300 px-6 py-2.5 rounded-xl text-xs font-bold shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2"><Upload size={18} /> Bulk Ops</button>
                <button onClick={() => setIsProvisioningHall(true)} className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-xl hover:bg-blue-700 active:scale-95 transition-all flex items-center gap-2"><MapPin size={18} /> New Facility</button>
               </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b dark:border-slate-800">
                  <tr>
                    <th className="px-8 py-5">Facility Name</th>
                    <th className="px-8 py-5">Seating Capacity</th>
                    <th className="px-8 py-5">Operational Status</th>
                    <th className="px-8 py-5 text-right">Management</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {store.halls.map(hall => (
                    <tr key={hall.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                      <td className="px-8 py-5">
                         <div className="flex items-center gap-4">
                            <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-xl"><Building2 size={20}/></div>
                            <div>
                               <p className="font-bold text-slate-900 dark:text-white text-sm">{hall.name}</p>
                               <p className="text-[10px] text-slate-400 font-mono">{hall.id}</p>
                            </div>
                         </div>
                      </td>
                      <td className="px-8 py-5">
                         <div className="flex items-center gap-2">
                            <Users2 size={16} className="text-slate-400" />
                            <span className="text-sm font-bold dark:text-slate-300">{hall.capacity} Pax</span>
                         </div>
                      </td>
                      <td className="px-8 py-5">
                         <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase border tracking-widest ${
                            hall.status === 'AVAILABLE' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                            hall.status === 'MAINTENANCE' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                            'bg-red-50 text-red-600 border-red-100'
                         }`}>
                            {hall.status}
                         </span>
                      </td>
                      <td className="px-8 py-5 text-right">
                         <div className="flex items-center justify-end gap-2">
                            <button onClick={() => setEditingHall(hall)} className="p-2 text-slate-400 hover:text-blue-600 transition-colors"><Edit3 size={16}/></button>
                            <button onClick={() => deleteHall(hall.id)} className="p-2 text-slate-400 hover:text-red-600 transition-colors"><Trash2 size={16}/></button>
                         </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSubTab === 'matrix' && (
          <div className="p-10 space-y-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h3 className="text-xl font-black dark:text-white uppercase tracking-widest">Reporting Matrix</h3>
                <p className="text-xs text-slate-400 font-medium">Map departmental structures and leadership nodes</p>
              </div>
              <div className="flex items-center gap-4 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl">
                 <button onClick={() => setMatrixView('cards')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${matrixView === 'cards' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm' : 'text-slate-500'}`}>Org Map</button>
                 <button onClick={() => setMatrixView('table')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${matrixView === 'table' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm' : 'text-slate-500'}`}>Audit List</button>
                 <div className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-2"></div>
                 <select value={matrixFilter} onChange={(e) => setMatrixFilter(e.target.value as any)} className="bg-transparent border-none text-[10px] font-black uppercase tracking-widest outline-none text-slate-500 cursor-pointer">
                    <option value="ALL">All Nodes</option>
                    <option value="ORPHANS">Orphaned Only</option>
                 </select>
              </div>
            </div>

            {matrixView === 'cards' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {leadershipNodes.map(leader => {
                  const reports = store.users.filter(u => u.reportingTo === leader.id);
                  if (matrixFilter === 'ORPHANS' && reports.length === 0) return null;
                  return (
                    <div key={leader.id} className="p-8 bg-slate-50 dark:bg-slate-800/50 rounded-[2.5rem] border-2 border-transparent hover:border-blue-500 transition-all flex flex-col group">
                      <div className="flex items-start justify-between mb-8">
                        <div className="flex items-center gap-4">
                          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black shadow-lg ${leader.role === 'CEO' ? 'bg-amber-500 text-white' : 'bg-blue-600 text-white'}`}>{leader.name.charAt(0)}</div>
                          <div>
                            <p className="text-base font-black dark:text-white leading-none">{leader.name}</p>
                            <p className="text-[10px] text-slate-400 uppercase font-black mt-2 tracking-widest">{leader.designation}</p>
                          </div>
                        </div>
                        <button onClick={() => setEditingUser(leader)} className="p-2 text-slate-300 hover:text-blue-500 transition-colors opacity-0 group-hover:opacity-100"><Edit3 size={16}/></button>
                      </div>
                      <div className="space-y-3">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Direct Reports ({reports.length})</p>
                        <div className="flex flex-wrap gap-2">
                           {reports.map(r => (
                             <div key={r.id} className="px-3 py-1.5 bg-white dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs font-bold dark:text-slate-300 shadow-sm flex items-center gap-2">
                               <span>{r.name}</span>
                               <button onClick={() => {
                                 const data = getStore();
                                 const uIdx = data.users.findIndex(ux => ux.id === r.id);
                                 if (uIdx !== -1) {
                                   data.users[uIdx].reportingTo = undefined;
                                   addAuditLog(user, 'MATRIX_REMAP', `Unlinked ${r.name} from ${leader.name}`);
                                   saveStore(data);
                                   triggerRefresh();
                                 }
                               }} className="text-slate-300 hover:text-red-500 transition-colors"><X size={12}/></button>
                             </div>
                           ))}
                           {reports.length === 0 && <p className="text-[10px] italic text-slate-400">No active reports</p>}
                        </div>
                        <button onClick={() => { setSelectedUserIds(reports.map(r => r.id)); setShowBulkMapModal(true); }} className="mt-4 text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline text-left">Mass Remap Hub</button>
                      </div>
                    </div>
                  );
                })}
                {matrixFilter === 'ORPHANS' && orphanedUsers.map(u => (
                  <div key={u.id} className="p-8 bg-amber-50 dark:bg-amber-900/10 rounded-[2.5rem] border-2 border-dashed border-amber-200 dark:border-amber-900/30 flex flex-col items-center justify-center text-center">
                    <AlertTriangle className="text-amber-500 mb-4" size={32} />
                    <h4 className="font-black text-amber-900 dark:text-amber-400 uppercase tracking-tight">{u.name}</h4>
                    <p className="text-[10px] text-amber-700 font-bold uppercase mt-1">Unassigned Node</p>
                    <button onClick={() => { setSelectedUserIds([u.id]); setShowBulkMapModal(true); }} className="mt-6 px-6 py-2 bg-amber-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg shadow-amber-900/20 active:scale-95 transition-all">Assign Hub</button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 dark:bg-slate-900/50 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b dark:border-slate-800">
                    <tr>
                      <th className="px-8 py-5">Node Identity</th>
                      <th className="px-8 py-5">Assigned Manager</th>
                      <th className="px-8 py-5">State</th>
                      <th className="px-8 py-5 text-right">Map</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-800">
                    {filteredMatrixUsers.map(u => {
                      const manager = store.users.find(m => m.id === u.reportingTo);
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                           <td className="px-8 py-5">
                             <p className="font-bold dark:text-white text-sm">{u.name}</p>
                             <p className="text-[10px] text-slate-400 font-bold uppercase">{u.department}</p>
                           </td>
                           <td className="px-8 py-5">
                             {manager ? (
                               <div className="flex items-center gap-2 text-blue-600 font-bold">
                                  <ShieldCheck size={14}/>
                                  <span>{manager.name}</span>
                               </div>
                             ) : (
                               <span className="text-[10px] font-black text-amber-500 uppercase italic">Unassigned Node</span>
                             )}
                           </td>
                           <td className="px-8 py-5">
                              <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase border ${u.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>{u.status}</span>
                           </td>
                           <td className="px-8 py-5 text-right">
                              <button onClick={() => setEditingUser(u)} className="p-2 text-slate-300 hover:text-blue-600 transition-colors"><ArrowRightLeft size={18}/></button>
                           </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeSubTab === 'audit' && (
           <div className="p-0 flex flex-col">
              <div className="p-8 border-b dark:border-slate-800 flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-black dark:text-white uppercase tracking-widest">Master Audit Trail</h3>
                  <p className="text-xs text-slate-400 mt-1">Immutable ledger of administrative mutations</p>
                </div>
                <button onClick={() => setShowBulkModal({ active: true, type: 'AUDIT' })} className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest"><FileDown size={14}/> Export Log</button>
              </div>
              <div className="overflow-x-auto">
                 <table className="w-full text-left">
                   <thead className="bg-slate-50 dark:bg-slate-900/50 text-[10px] font-black uppercase text-slate-400 border-b dark:border-slate-800">
                     <tr>
                        <th className="px-8 py-5">Administrator</th>
                        <th className="px-8 py-5">Operation</th>
                        <th className="px-8 py-5">Trace ID</th>
                        <th className="px-8 py-5 text-right">Timestamp</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y dark:divide-slate-800">
                     {store.auditLogs.map(log => (
                       <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                         <td className="px-8 py-5 font-bold dark:text-white text-sm">{log.adminName}</td>
                         <td className="px-8 py-5"><span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-black uppercase text-[9px] tracking-widest">{log.action}</span></td>
                         <td className="px-8 py-5 font-mono text-[10px] text-slate-400">{log.id}</td>
                         <td className="px-8 py-5 text-right text-[10px] text-slate-400 font-bold">{new Date(log.timestamp).toLocaleString()}</td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
              </div>
           </div>
        )}
      </div>

      {/* Bulk Import/Export Modal */}
      {showBulkModal.active && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[110] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="p-8 border-b dark:border-slate-800 flex justify-between items-center bg-blue-50/50 dark:bg-slate-900 shrink-0">
               <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-xl">
                  {showBulkModal.type === 'AUDIT' ? <FileText size={28}/> : <UploadCloud size={28} />}
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight leading-none">{showBulkModal.type} Bulk Porter</h2>
                  <p className="text-[10px] text-blue-600 font-black uppercase mt-1.5 tracking-widest">CSV Processing Protocol</p>
                </div>
              </div>
              <button onClick={() => { setShowBulkModal({ active: false, type: 'USER' }); setUploadStatus(null); }} className="text-slate-400 p-2 hover:bg-white dark:hover:bg-slate-800 rounded-full transition-colors"><X size={24} /></button>
            </div>
            
            <div className="p-10 space-y-8">
              {uploadStatus ? (
                <div className={`p-6 rounded-3xl border flex items-center gap-4 ${uploadStatus.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                   {uploadStatus.type === 'success' ? <CheckCircle2 size={24}/> : <AlertCircle size={24}/>}
                   <p className="text-sm font-bold">{uploadStatus.msg}</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <button onClick={handleBulkExport} className="p-6 bg-slate-50 dark:bg-slate-800 rounded-3xl border dark:border-slate-700 flex flex-col items-center gap-3 hover:border-blue-500 transition-all">
                       <FileDown size={32} className="text-blue-500" />
                       <span className="text-xs font-black uppercase tracking-widest">Export All</span>
                    </button>
                    {showBulkModal.type !== 'AUDIT' && (
                      <button onClick={downloadTemplate} className="p-6 bg-slate-50 dark:bg-slate-800 rounded-3xl border dark:border-slate-700 flex flex-col items-center gap-3 hover:border-indigo-500 transition-all">
                         <FileSpreadsheet size={32} className="text-indigo-500" />
                         <span className="text-xs font-black uppercase tracking-widest">Template</span>
                      </button>
                    )}
                  </div>

                  {showBulkModal.type !== 'AUDIT' && (
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-[2rem] p-12 flex flex-col items-center justify-center gap-4 cursor-pointer hover:border-blue-500 hover:bg-blue-50/10 transition-all group"
                    >
                      <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-full text-slate-400 group-hover:text-blue-500 group-hover:scale-110 transition-all">
                        <FileUp size={40} />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-black dark:text-white">Click to Upload CSV</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Only .csv files accepted (Max 5MB)</p>
                      </div>
                      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" className="hidden" />
                    </div>
                  )}
                </>
              )}
              
              <button onClick={() => { setShowBulkModal({ active: false, type: 'USER' }); setUploadStatus(null); }} className="w-full py-4 bg-slate-100 dark:bg-slate-800 text-slate-500 font-black uppercase text-[10px] tracking-widest rounded-2xl hover:bg-slate-200 transition-all">Dismiss Terminal</button>
            </div>
          </div>
        </div>
      )}

      {/* Facility Provisioning Modal */}
      {(isProvisioningHall || editingHall) && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2.5rem] shadow-2xl animate-in zoom-in-95 overflow-hidden">
            <div className="p-8 border-b dark:border-slate-800 flex justify-between items-center bg-blue-50/50 dark:bg-slate-900 shrink-0">
               <div className="flex items-center gap-4">
                  <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-xl">
                    {editingHall ? <Settings2 size={24} /> : <MapPin size={24} />}
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{editingHall ? 'Refine Facility' : 'Provision Facility'}</h2>
                    <p className="text-[10px] text-blue-600 font-black uppercase mt-1.5 tracking-widest">Asset Management Protocol</p>
                  </div>
               </div>
               <button onClick={() => { setIsProvisioningHall(false); setEditingHall(null); }} className="text-slate-400 p-2 hover:bg-white dark:hover:bg-slate-800 rounded-full transition-colors"><X size={24} /></button>
            </div>

            <form onSubmit={handleHallUpdate} className="p-10 space-y-8 dark:bg-slate-900">
               <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Venue Identity Name</label>
                  <input required name="name" defaultValue={editingHall?.name || ''} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none focus:ring-2 focus:ring-blue-500 shadow-sm" placeholder="e.g. Conference Hub Alpha"/>
               </div>

               <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-1.5">
                     <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Max Seating (Pax)</label>
                     <div className="relative">
                        <Users2 className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input required type="number" name="capacity" defaultValue={editingHall?.capacity || ''} className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none focus:ring-2 focus:ring-blue-500 shadow-sm" placeholder="20"/>
                     </div>
                  </div>
                  <div className="space-y-1.5">
                     <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Initial State</label>
                     <select name="status" defaultValue={editingHall?.status || 'AVAILABLE'} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none appearance-none shadow-sm">
                        <option value="AVAILABLE">Available</option>
                        <option value="MAINTENANCE">Maintenance</option>
                        <option value="DISABLED">Disabled</option>
                     </select>
                  </div>
               </div>

               <div className="p-5 bg-indigo-50 dark:bg-indigo-900/20 rounded-3xl border border-indigo-100 dark:border-indigo-900/30 flex items-start gap-4">
                  <Info className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" size={20} />
                  <p className="text-[11px] text-indigo-700 dark:text-indigo-400 font-bold leading-relaxed italic">System Note: Decommissioning a facility will not affect historical records but will block future reservation requests.</p>
               </div>

               <div className="pt-4 flex gap-4">
                  <button type="button" onClick={() => { setIsProvisioningHall(false); setEditingHall(null); }} className="flex-1 py-4 text-slate-400 font-black uppercase text-[10px] tracking-widest hover:bg-slate-50 transition-all">Discard</button>
                  <button type="submit" className="flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-2xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2">
                    <CheckCircle2 size={18}/>
                    <span>{editingHall ? 'Update Asset' : 'Commission Asset'}</span>
                  </button>
               </div>
            </form>
          </div>
        </div>
      )}

      {/* STICKY BULK ACTION BAR */}
      {selectedUserIds.length > 0 && activeSubTab === 'users' && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-10 py-5 rounded-full shadow-[0_20px_50px_rgba(0,0,0,0.3)] z-[90] flex items-center gap-8 animate-in slide-in-from-bottom-10 border border-white/10 backdrop-blur-xl">
           <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center font-black text-sm">{selectedUserIds.length}</div>
              <span className="text-xs font-black uppercase tracking-widest text-slate-400">Nodes Targeted</span>
           </div>
           <div className="w-px h-8 bg-white/10"></div>
           <div className="flex items-center gap-4">
              <button onClick={() => setShowBulkMapModal(true)} className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg transition-all active:scale-95"><Network size={16}/> Assign Manager</button>
              <button className="flex items-center gap-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg transition-all active:scale-95"><Ban size={16}/> Suspend Nodes</button>
              <button onClick={() => setSelectedUserIds([])} className="p-2.5 text-slate-400 hover:text-white transition-colors"><X size={20}/></button>
           </div>
        </div>
      )}

      {/* BULK MANAGER ASSIGN MODAL */}
      {showBulkMapModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex items-center justify-center p-4">
           <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
              <div className="p-8 text-center bg-blue-600 text-white">
                 <h2 className="text-2xl font-black uppercase tracking-tight">Mass Remap Hub</h2>
                 <p className="text-[10px] font-black uppercase opacity-70 mt-1 tracking-widest">Targeting {selectedUserIds.length} nodes</p>
              </div>
              <div className="p-8 space-y-6">
                 <p className="text-xs text-slate-500 font-bold uppercase tracking-widest px-2">Select Reporting Hub</p>
                 <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
                    {leadershipNodes.map(leader => (
                       <button key={leader.id} onClick={() => handleBulkSetManager(leader.id)} className="w-full p-4 rounded-2xl border dark:border-slate-800 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 text-left transition-all flex items-center gap-4 group">
                          <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-slate-800 flex items-center justify-center font-black text-blue-600">{leader.name.charAt(0)}</div>
                          <div>
                             <p className="text-sm font-black dark:text-white group-hover:text-blue-600 transition-colors">{leader.name}</p>
                             <p className="text-[10px] text-slate-400 font-bold uppercase">{leader.designation}</p>
                          </div>
                       </button>
                    ))}
                 </div>
                 <button onClick={() => setShowBulkMapModal(false)} className="w-full py-4 text-slate-400 font-black uppercase text-[10px] tracking-widest">Abort Mapping</button>
              </div>
           </div>
        </div>
      )}

      {/* User Provisioning/Edit Modal */}
      {(isProvisioningUser || editingUser) && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-[2.5rem] shadow-2xl animate-in zoom-in-95 overflow-hidden flex flex-col md:flex-row max-h-[95vh]">
            <div className="w-full md:w-80 bg-slate-50 dark:bg-slate-900 border-r dark:border-slate-800 p-10 hidden md:flex flex-col">
               <div className="flex items-center gap-4 mb-12">
                  <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-200">
                    {editingUser ? <Command size={24} /> : <Sparkles size={24} />}
                  </div>
                  <div><h2 className="text-xl font-black dark:text-white leading-none">Workforce</h2><p className="text-[10px] text-blue-600 font-black uppercase tracking-widest mt-2">Node Config</p></div>
               </div>
               <div className="space-y-8">
                 {[
                   { label: 'Identity', desc: 'Core Profile', icon: Fingerprint, color: 'text-blue-500' },
                   { label: 'Placement', desc: 'Org Mapping', icon: Network, color: 'text-indigo-500' },
                   { label: 'Governance', desc: 'Access Layer', icon: ShieldCheck, color: 'text-emerald-500' }
                 ].map((s, i) => (
                   <div key={i} className="flex items-center gap-4">
                      <div className={`p-3 rounded-2xl bg-white dark:bg-slate-800 border dark:border-slate-700 shadow-sm ${s.color}`}><s.icon size={20} /></div>
                      <div><p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">{s.label}</p><p className="text-[10px] text-slate-400 font-bold">{s.desc}</p></div>
                   </div>
                 ))}
               </div>
            </div>

            <form onSubmit={handleUserUpdate} className="flex-1 overflow-y-auto p-12 space-y-10 scrollbar-hide dark:bg-slate-900">
              <section className="space-y-6">
                <div className="flex items-center gap-3"><div className="p-1.5 bg-blue-50 dark:bg-blue-900 text-blue-600 rounded-lg"><Fingerprint size={16}/></div><h4 className="text-[10px] font-black dark:text-white uppercase tracking-widest">Section 1: Node Identity</h4></div>
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-1.5"><label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Full Identity</label><input required name="name" defaultValue={editingUser?.name || ''} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" /></div>
                  <div className="space-y-1.5"><label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Node Code</label><input required name="employeeCode" defaultValue={editingUser?.employeeCode || ''} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" /></div>
                </div>
              </section>

              <section className="space-y-6">
                <div className="flex items-center gap-3"><div className="p-1.5 bg-indigo-50 dark:bg-indigo-900 text-indigo-600 rounded-lg"><Building2 size={16}/></div><h4 className="text-[10px] font-black dark:text-white uppercase tracking-widest">Section 2: Organizational Placement</h4></div>
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Department Hub</label>
                    <select required name="department" defaultValue={editingUser?.department} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none appearance-none shadow-sm">
                       {store.departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Official Designation</label>
                    <select required name="designation" defaultValue={editingUser?.designation} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none appearance-none shadow-sm">
                       {store.designations.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>
              </section>

              <section className="space-y-6">
                <div className="flex items-center gap-3"><div className="p-1.5 bg-emerald-50 dark:bg-emerald-900 text-emerald-600 rounded-lg"><ShieldCheck size={16}/></div><h4 className="text-[10px] font-black dark:text-white uppercase tracking-widest">Section 3: Access Governance</h4></div>
                <div className="grid grid-cols-2 gap-8">
                   <div className="space-y-1.5">
                     <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Authorization Layer</label>
                     <select name="role" defaultValue={editingUser?.role || 'USER'} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none appearance-none shadow-sm">
                        {ROLES.map(r => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
                     </select>
                   </div>
                   <div className="space-y-1.5">
                     <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Reporting Hub</label>
                     <select name="reportingTo" defaultValue={editingUser?.reportingTo || ''} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none appearance-none shadow-sm">
                        <option value="">Top Node / CEO Office</option>
                        {leadershipNodes.filter(u => u.id !== editingUser?.id).map(u => <option key={u.id} value={u.id}>{u.name} — {u.role}</option>)}
                     </select>
                   </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                  <div className="flex items-center space-x-3 p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border dark:border-slate-800 shadow-sm">
                    <input type="checkbox" name="isHOD" id="isHOD" defaultChecked={editingUser?.isHOD} className="w-5 h-5 text-blue-600 rounded-lg" />
                    <div>
                      <label htmlFor="isHOD" className="text-xs font-black dark:text-white uppercase tracking-tighter block">Department HOD</label>
                      <p className="text-[9px] text-slate-400 font-bold">Grants departmental governance rights.</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3 p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border dark:border-slate-800 shadow-sm">
                    <input type="checkbox" name="isManager" id="isManager" defaultChecked={editingUser?.isManager} className="w-5 h-5 text-emerald-600 rounded-lg" />
                    <div>
                      <label htmlFor="isManager" className="text-xs font-black dark:text-white uppercase tracking-tighter block">Leadership Node (Manager)</label>
                      <p className="text-[9px] text-slate-400 font-bold">Allows node to receive direct reports.</p>
                    </div>
                  </div>
                </div>
              </section>

              <div className="pt-10 flex gap-4 sticky bottom-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-t dark:border-slate-800 mt-auto py-8">
                <button type="button" onClick={() => { setIsProvisioningUser(false); setEditingUser(null); }} className="flex-1 py-4 text-slate-400 font-black uppercase text-[10px] tracking-widest hover:underline transition-all">Discard</button>
                <button type="submit" className="flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-2xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2">
                  <CheckCircle2 size={18}/>
                  <span>{editingUser ? 'Commit Mutations' : 'Initialize Node'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;