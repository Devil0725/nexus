import React, { useState, useMemo, useRef, useEffect } from 'react';
import { User, GatePass, VisitorPass, PassStatus, ReturningType } from '../types';
import { getStore, saveStore, sendNotification, addAuditLog } from '../store';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell
} from 'recharts';
import { 
  Plus, Search, ShieldCheck, Clock, CheckCircle2, XCircle, Camera, 
  UserPlus, ArrowRightLeft, FileText, Smartphone,
  ChevronRight, Calendar, User as UserIcon, AlertTriangle, 
  Check, X, LogOut, LogIn, UserSearch, History, Scan, 
  CreditCard, ShieldAlert, Key, Activity, ArrowUpRight, 
  Flame, Shield, TrendingUp, AlertCircle, MapPin, Timer,
  ShieldEllipsis,
  UserCheck,
  Briefcase,
  User as PersonIcon,
  RotateCw,
  LogOut as LogOutIcon,
  Filter,
  ArrowUpDown,
  FileDown,
  Eye,
  Share2,
  Copy,
  Mail,
  Phone,
  DoorOpen,
  LogOut as LogOutButton,
  RefreshCcw,
  Zap,
  UserRoundSearch,
  CheckCircle,
  Clock4,
  ArrowDownToLine,
  ArrowUpFromLine,
  SwitchCamera,
  Contact2,
  ScanLine,
  Focus,
  BadgeCheck,
  FileSearch,
  FileUp
} from 'lucide-react';

interface GatePassModuleProps {
  user: User;
  triggerRefresh: () => void;
}

const GatePassModule: React.FC<GatePassModuleProps> = ({ user, triggerRefresh }) => {
  const store = getStore();
  const todayIso = new Date().toISOString().split('T')[0];

  const [activeTab, setActiveTab] = useState<'dashboard' | 'my-passes' | 'approvals' | 'security' | 'records'>(
    user.role === 'SECURITY' ? 'security' : 
    (user.role === 'ADMIN' || user.role === 'HR') ? 'dashboard' : 'my-passes'
  );
  
  const [showNewGatePass, setShowNewGatePass] = useState(false);
  const [showNewVisitor, setShowNewVisitor] = useState(false);
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [showCheckInModal, setShowCheckInModal] = useState<VisitorPass | null>(null);
  const [showRejectModal, setShowRejectModal] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [returningType, setReturningType] = useState<ReturningType>('RETURNING');

  // --- ANALYTICS LOGIC ---
  const metrics = useMemo(() => {
    const all = [...store.gatePasses, ...store.visitorPasses];
    const active = all.filter(p => ['APPROVED', 'CHECKED_IN', 'CHECKED_OUT'].includes(p.status)).length;
    const alerts = store.gatePasses.filter(p => p.status === 'CHECKED_OUT' && new Date() > new Date(`${new Date().toISOString().split('T')[0]}T${p.expectedIn}`)).length;
    const today = new Date().toISOString().split('T')[0];
    const hourly = Array.from({ length: 10 }, (_, i) => {
      const h = i + 8;
      return { hour: `${h}:00`, count: all.filter(p => p.createdAt.startsWith(today) && new Date(p.createdAt).getHours() === h).length };
    });
    return { total: all.length, active, alerts, hourly };
  }, [store.gatePasses, store.visitorPasses]);

  // --- RECORDS TAB STATES ---
  const [recordSearch, setRecordSearch] = useState('');
  const [recordStatusFilter, setRecordStatusFilter] = useState<string>('ALL');
  const [recordDateFilter, setRecordDateFilter] = useState<string>(todayIso);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'createdAt', direction: 'desc' });

  // --- UNIFIED RECORDS LOGIC ---
  const unifiedRecords = useMemo(() => {
    const staff = store.gatePasses.map(p => ({ ...p, unifiedType: 'STAFF' }));
    const visitors = store.visitorPasses.map(p => ({ ...p, unifiedType: 'VISITOR' }));
    let combined = [...staff, ...visitors];
    if (recordDateFilter) combined = combined.filter(p => p.createdAt.startsWith(recordDateFilter));
    if (recordSearch) {
      const s = recordSearch.toLowerCase();
      combined = combined.filter(p => p.id.toLowerCase().includes(s) || ('userName' in p ? p.userName : p.visitorName).toLowerCase().includes(s));
    }
    if (recordStatusFilter !== 'ALL') combined = combined.filter(p => p.status === recordStatusFilter);
    return combined.sort((a, b) => {
      const aVal = (a as any)[sortConfig.key] || '';
      const bVal = (b as any)[sortConfig.key] || '';
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [store.gatePasses, store.visitorPasses, recordSearch, recordStatusFilter, recordDateFilter, sortConfig]);

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const handleDecision = (passId: string, decision: 'APPROVED' | 'REJECTED', reason?: string) => {
    const data = getStore();
    const gp = data.gatePasses.find(p => p.id === passId);
    const vp = data.visitorPasses.find(p => p.id === passId);
    if (gp) { gp.status = decision; gp.approvedBy = user.name; if (reason) gp.rejectionReason = reason; }
    if (vp) { vp.status = decision; }
    saveStore(data);
    setShowRejectModal(null);
    setRejectionReason('');
    triggerRefresh();
  };

  const handleSecurityClearance = (passId: string, action: 'IN' | 'OUT') => {
    const data = getStore();
    const now = new Date().toISOString();
    const gp = data.gatePasses.find(p => p.id === passId);
    if (gp) {
      if (action === 'OUT') { gp.status = gp.returningType === 'NON_RETURNING' ? 'COMPLETED' : 'CHECKED_OUT'; gp.actualOut = now; }
      else { gp.status = 'COMPLETED'; gp.actualIn = now; }
    }
    const vp = data.visitorPasses.find(p => p.id === passId);
    if (vp) {
      if (action === 'IN') { vp.status = 'CHECKED_IN'; vp.actualArrival = now; }
      else { vp.status = 'COMPLETED'; vp.actualDeparture = now; }
    }
    saveStore(data);
    triggerRefresh();
  };

  const getStatusBadge = (status: PassStatus) => {
    switch (status) {
      case 'PENDING': return 'bg-amber-50 text-amber-600 border-amber-100';
      case 'APPROVED': return 'bg-blue-50 text-blue-600 border-blue-100';
      case 'CHECKED_IN': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'CHECKED_OUT': return 'bg-indigo-50 text-indigo-600 border-indigo-100';
      case 'COMPLETED': return 'bg-slate-50 text-slate-400 border-slate-200';
      case 'REJECTED': return 'bg-red-50 text-red-600 border-red-100';
      default: return 'bg-gray-50 text-gray-400';
    }
  };

  const handleCreateGatePass = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const hod = store.users.find(u => u.department === user.department && u.role === 'HOD');
    const newPass: GatePass = {
      id: `GP-${Math.floor(Math.random() * 9000) + 1000}`,
      userId: user.id,
      userName: user.name,
      type: fd.get('type') as any,
      returningType: returningType,
      expectedOut: fd.get('expectedOut') as string,
      expectedIn: fd.get('expectedIn') as string,
      purpose: fd.get('purpose') as string,
      status: 'PENDING',
      hodId: hod?.id || '1',
      createdAt: new Date().toISOString()
    };
    const data = getStore();
    data.gatePasses.unshift(newPass);
    saveStore(data);
    setShowNewGatePass(false);
    triggerRefresh();
  };

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500 relative">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div><h1 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Gate Console</h1><p className="text-slate-500 text-sm font-medium">Enterprise Perimeter Access Governance</p></div>
        <div className="flex bg-white dark:bg-slate-900 border dark:border-slate-800 p-1 rounded-2xl shadow-sm overflow-x-auto no-scrollbar">
          {(user.role === 'SECURITY' || user.role === 'ADMIN' || user.role === 'HR') && (<button onClick={() => setActiveTab('dashboard')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'dashboard' ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : 'text-slate-500 hover:bg-slate-50'}`}>Dashboard</button>)}
          {user.role !== 'SECURITY' && (<button onClick={() => setActiveTab('my-passes')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'my-passes' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500'}`}>My Desk</button>)}
          {(user.role === 'HOD' || user.role === 'ADMIN' || user.role === 'HR') && (<button onClick={() => setActiveTab('approvals')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'approvals' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500'}`}>Approvals</button>)}
          {(user.role === 'SECURITY' || user.role === 'ADMIN') && (<button onClick={() => setActiveTab('security')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'security' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500'}`}>Security Desk</button>)}
          {(user.role === 'ADMIN' || user.role === 'HR' || user.role === 'SECURITY') && (<button onClick={() => setActiveTab('records')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${activeTab === 'records' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500'}`}>Records</button>)}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
               <div className="p-6 bg-white dark:bg-slate-900 rounded-[2rem] border dark:border-slate-800 shadow-sm">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Access Tokens</p>
                  <p className="text-3xl font-black dark:text-white">{metrics.total}</p>
               </div>
               <div className="p-6 bg-emerald-50 dark:bg-emerald-900/20 rounded-[2rem] border border-emerald-100 dark:border-emerald-900/30">
                  <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-2">Currently Inside</p>
                  <p className="text-3xl font-black text-emerald-900 dark:text-white">{metrics.active}</p>
               </div>
               <div className="p-6 bg-amber-50 dark:bg-amber-900/20 rounded-[2rem] border border-amber-100 dark:border-amber-900/30">
                  <p className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest mb-2">Overdue Returns</p>
                  <p className="text-3xl font-black text-amber-900 dark:text-white">{metrics.alerts}</p>
               </div>
               <div className="p-6 bg-blue-50 dark:bg-blue-900/20 rounded-[2rem] border border-blue-100 dark:border-blue-900/30">
                  <p className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-2">Visitors Today</p>
                  <p className="text-3xl font-black text-blue-900 dark:text-white">{store.visitorPasses.filter(v => v.createdAt.startsWith(todayIso)).length}</p>
               </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border dark:border-slate-800 h-[350px]">
               <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-8">Hourly Gate Traffic</h3>
               <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.hourly}>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                     <XAxis dataKey="hour" fontSize={10} axisLine={false} tickLine={false} />
                     <YAxis fontSize={10} axisLine={false} tickLine={false} />
                     <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
               </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab === 'my-passes' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <div className="flex justify-between items-center bg-white dark:bg-slate-900 p-6 rounded-[2rem] border dark:border-slate-800 shadow-sm">
                 <h3 className="text-sm font-black uppercase tracking-widest dark:text-white">Active Clearances</h3>
                 <div className="flex gap-2">
                    <button onClick={() => setShowNewGatePass(true)} className="px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase flex items-center gap-2"><Plus size={14}/> New Gate Pass</button>
                    <button onClick={() => setShowNewVisitor(true)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase flex items-center gap-2"><UserPlus size={14}/> Add Visitor</button>
                 </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...store.gatePasses.filter(p => p.userId === user.id), ...store.visitorPasses.filter(v => v.hostId === user.id)].map(pass => (
                   <div key={pass.id} className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border dark:border-slate-800 shadow-sm hover:border-blue-500 transition-all">
                      <div className="flex justify-between items-start mb-4">
                        <span className="text-[10px] font-mono font-black text-blue-600">{pass.id}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase border ${getStatusBadge(pass.status)}`}>{pass.status}</span>
                      </div>
                      <p className="text-sm font-black dark:text-white">{'visitorName' in pass ? pass.visitorName : pass.purpose}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">{'visitorName' in pass ? 'Visitor Check-In' : pass.type + ' Gate Pass'}</p>
                   </div>
                ))}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border dark:border-slate-800 shadow-sm">
               <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-6">Security Protocol</h3>
               <div className="space-y-4">
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-900/30">
                     <p className="text-xs font-bold text-blue-700 dark:text-blue-400 leading-relaxed italic">"Always carry your RFID tag for automated perimeter validation."</p>
                  </div>
                  <p className="text-[10px] text-slate-400 font-medium">Valid tokens expire automatically after 24 hours of inactivity.</p>
               </div>
            </div>
          </div>
        )}

        {activeTab === 'approvals' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border dark:border-slate-800 shadow-sm">
               <h3 className="text-xl font-black dark:text-white uppercase tracking-tight">Pending Authorizations</h3>
               <p className="text-xs text-slate-400 font-medium mt-1">Requests requiring departmental clearance.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {store.gatePasses.filter(p => p.status === 'PENDING' && (p.hodId === user.id || user.role === 'ADMIN')).map(p => (
                <div key={p.id} className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border dark:border-slate-800 shadow-sm animate-in zoom-in-95">
                   <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center font-black text-blue-600">{p.userName.charAt(0)}</div>
                      <div>
                         <p className="text-sm font-black dark:text-white">{p.userName}</p>
                         <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{p.type} Request</p>
                      </div>
                   </div>
                   <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl mb-6 min-h-[60px]">
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed italic font-medium">"{p.purpose}"</p>
                   </div>
                   <div className="flex gap-2">
                      <button onClick={() => setShowRejectModal(p.id)} className="flex-1 py-3 bg-red-50 text-red-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-100">Deny</button>
                      <button onClick={() => handleDecision(p.id, 'APPROVED')} className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-100">Approve</button>
                   </div>
                </div>
              ))}
              {store.gatePasses.filter(p => p.status === 'PENDING' && (p.hodId === user.id || user.role === 'ADMIN')).length === 0 && (
                <div className="col-span-full py-20 text-center text-slate-300 font-black uppercase tracking-widest text-xs opacity-50">Zero pending requests in queue</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-6">
            <div className="bg-slate-900 p-8 rounded-[2.5rem] shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 text-white overflow-hidden relative">
               <div className="relative z-10">
                  <h3 className="text-2xl font-black uppercase tracking-tight leading-none mb-2">Guard Command</h3>
                  <p className="text-xs text-slate-400 font-medium">Clearance verification and perimeter control.</p>
               </div>
               <div className="relative z-10 flex gap-4">
                  <div className="flex items-center gap-3 bg-white/10 px-6 py-3 rounded-2xl backdrop-blur-md border border-white/10">
                     <Smartphone size={20} className="text-blue-400"/>
                     <input placeholder="Enter Token ID..." className="bg-transparent border-none outline-none font-bold text-sm text-white placeholder:text-slate-500 w-32" />
                  </div>
                  <button className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs shadow-lg shadow-blue-900/40">Verify</button>
               </div>
               <Shield className="absolute -right-10 -bottom-10 text-white/5 w-64 h-64 pointer-events-none" />
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border dark:border-slate-800 shadow-sm overflow-hidden">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 dark:bg-slate-900/50 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b dark:border-slate-800">
                     <tr><th className="px-8 py-5">Clearance Node</th><th className="px-8 py-5">Authorized Stage</th><th className="px-8 py-5">Operational Window</th><th className="px-8 py-5 text-right">Gate Action</th></tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-800">
                     {[...store.gatePasses, ...store.visitorPasses].filter(p => ['APPROVED', 'CHECKED_IN', 'CHECKED_OUT'].includes(p.status)).map(pass => (
                        <tr key={pass.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                           <td className="px-8 py-5">
                              <div className="flex items-center gap-4">
                                 <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-black text-slate-500">{'userName' in pass ? pass.userName.charAt(0) : (pass as VisitorPass).visitorName.charAt(0)}</div>
                                 <div>
                                    <p className="text-sm font-black dark:text-white">{'userName' in pass ? pass.userName : (pass as VisitorPass).visitorName}</p>
                                    <p className="text-[10px] text-blue-600 font-mono font-bold">{pass.id}</p>
                                 </div>
                              </div>
                           </td>
                           <td className="px-8 py-5"><span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase border tracking-widest ${getStatusBadge(pass.status)}`}>{pass.status}</span></td>
                           <td className="px-8 py-5">
                              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                                 <Clock size={14} className="text-slate-400"/>
                                 <span>{'expectedIn' in pass ? pass.expectedOut + ' - ' + pass.expectedIn : (pass as VisitorPass).expectedArrival}</span>
                              </div>
                           </td>
                           <td className="px-8 py-5 text-right">
                              {pass.status === 'APPROVED' && (
                                 <button onClick={() => handleSecurityClearance(pass.id, 'OUT' in pass ? 'OUT' : 'IN')} className="px-5 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg shadow-blue-100">{'userName' in pass ? 'Exit Gate' : 'Check In'}</button>
                              )}
                              {(pass.status === 'CHECKED_IN' || pass.status === 'CHECKED_OUT') && (
                                 <button onClick={() => handleSecurityClearance(pass.id, pass.status === 'CHECKED_IN' ? 'OUT' : 'IN')} className="px-5 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg shadow-emerald-100">{pass.status === 'CHECKED_IN' ? 'Check Out' : 'Enter Gate'}</button>
                              )}
                           </td>
                        </tr>
                     ))}
                  </tbody>
               </table>
            </div>
          </div>
        )}

        {activeTab === 'records' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border dark:border-slate-800 shadow-sm flex flex-col gap-6">
               <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div><h3 className="text-xl font-black dark:text-white uppercase tracking-tight">Records & Tracking</h3><p className="text-xs text-slate-400 font-medium">Historical security audit logs.</p></div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => {}} className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase flex items-center gap-2 shadow-lg"><FileDown size={14}/> Download Report</button>
                    <div className="flex items-center bg-slate-50 dark:bg-slate-800 rounded-2xl px-4 py-2.5 border dark:border-slate-700">
                       <Calendar size={16} className="text-blue-500 mr-3" />
                       <input type="date" value={recordDateFilter} onChange={(e) => setRecordDateFilter(e.target.value)} className="bg-transparent border-none text-xs font-black uppercase text-slate-900 dark:text-white outline-none"/>
                    </div>
                  </div>
               </div>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="relative"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input type="text" placeholder="Search ID or name..." value={recordSearch} onChange={(e) => setRecordSearch(e.target.value)} className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold outline-none focus:ring-2 focus:ring-blue-500 dark:text-white" /></div>
                  <select value={recordStatusFilter} onChange={(e) => setRecordStatusFilter(e.target.value)} className="bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-5 py-3.5 text-xs font-black uppercase outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"><option value="ALL">All Statuses</option><option value="COMPLETED">Completed</option><option value="APPROVED">Authorized</option></select>
               </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border dark:border-slate-800 shadow-sm overflow-hidden">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 dark:bg-slate-900/50 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b dark:border-slate-800">
                     <tr><th className="px-8 py-5" onClick={() => requestSort('id')}>Token ID</th><th className="px-8 py-5" onClick={() => requestSort('userName')}>Subject Node</th><th className="px-8 py-5">Status</th><th className="px-8 py-5 text-right">Action</th></tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-800">
                     {unifiedRecords.map(p => (
                        <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="px-8 py-5 font-mono font-black text-blue-600">{p.id}</td>
                          <td className="px-8 py-5 font-bold dark:text-white">{'userName' in p ? p.userName : (p as any).visitorName}</td>
                          <td className="px-8 py-5"><span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase border ${getStatusBadge(p.status)}`}>{p.status}</span></td>
                          <td className="px-8 py-5 text-right"><button className="p-2 text-slate-300 hover:text-blue-600"><Eye size={18}/></button></td>
                        </tr>
                     ))}
                  </tbody>
               </table>
            </div>
          </div>
        )}
      </div>

      {/* NEW GATE PASS MODAL */}
      {showNewGatePass && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
           <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2.5rem] shadow-2xl animate-in zoom-in-95 overflow-hidden">
              <div className="p-8 border-b dark:border-slate-800 flex justify-between items-center bg-blue-50/50 dark:bg-slate-900 shrink-0">
                 <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Request Clearance</h2>
                 <button onClick={() => setShowNewGatePass(false)} className="text-slate-400"><X size={24}/></button>
              </div>
              <form onSubmit={handleCreateGatePass} className="p-10 space-y-6 overflow-y-auto max-h-[80vh] no-scrollbar">
                 <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Pass Category</label><select name="type" className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none appearance-none"><option value="OFFICIAL">Official Duty</option><option value="PERSONAL">Personal Work</option></select></div>
                 <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Exit Time</label><input required type="time" name="expectedOut" className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none" /></div>
                    <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Return Time</label><input required type="time" name="expectedIn" className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold dark:text-white outline-none" /></div>
                 </div>
                 <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Justification</label><textarea required name="purpose" rows={3} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-medium dark:text-white outline-none resize-none"></textarea></div>
                 <button type="submit" className="w-full py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all">Raise Token Request</button>
              </form>
           </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
           <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 animate-in zoom-in-95">
              <h3 className="text-lg font-black dark:text-white mb-2 uppercase tracking-tighter">Deny Authorization</h3>
              <p className="text-xs text-slate-400 mb-6">Explain logic for refusal to notify requester.</p>
              <textarea value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-sm h-32 outline-none mb-6 dark:text-white" placeholder="Reason for denial..."></textarea>
              <div className="flex gap-3">
                 <button onClick={() => setShowRejectModal(null)} className="flex-1 py-3 text-slate-400 font-bold">Back</button>
                 <button onClick={() => handleDecision(showRejectModal, 'REJECTED', rejectionReason)} className="flex-1 py-3 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase">Confirm Deny</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default GatePassModule;