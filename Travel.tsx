import React, { useState, useMemo, useRef } from 'react';
import { User, TravelRequest, TravelStatus } from '../types';
import { getStore, saveStore, sendNotification, addAuditLog, bulkUploadTravel } from '../store';
import { 
  Plus, Search, ChevronRight, Filter, X, RefreshCcw, 
  CheckCircle2, Clock, XCircle, ShieldCheck, UserCheck, 
  Info, User as UserIcon, Zap, MessageSquareQuote, 
  MessageCircle, Plane, MoveRight, FileDown, FileUp
} from 'lucide-react';

interface TravelProps {
  user: User;
  triggerRefresh: () => void;
}

const Travel: React.FC<TravelProps> = ({ user, triggerRefresh }) => {
  const store = getStore();
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [isFilterVisible, setIsFilterVisible] = useState(false);
  const [selectedReq, setSelectedReq] = useState<TravelRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [approvalRemark, setApprovalRemark] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAdmin = user.role === 'ADMIN' || user.role === 'HR';

  const handleExport = () => {
    if (requests.length === 0) return;
    const headers = "id,userName,department,type,origin,destination,travelDate,status\n";
    const rows = requests.map(r => `"${r.id}","${r.userName}","${r.department}","${r.type}","${r.origin}","${r.destination}","${r.travelDate}","${r.status}"`).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexus_travel_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const rows = text.split('\n').filter(r => r.trim() !== '');
      const newRequests: TravelRequest[] = rows.slice(1).map(row => {
        const v = row.split(',').map(s => s.trim().replace(/"/g, ''));
        return {
          id: v[0] || `TRV-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
          userId: user.id,
          userName: v[1],
          department: v[2],
          type: (v[3] as any) || 'FLIGHT',
          origin: v[4],
          destination: v[5],
          travelDate: v[6],
          details: "Bulk imported record",
          status: (v[7] as any) || 'PENDING_HOD',
          approvals: {},
          createdAt: new Date().toISOString()
        };
      });
      bulkUploadTravel(newRequests);
      addAuditLog(user, 'BULK_TRAVEL_IMPORT', `Imported ${newRequests.length} travel files.`);
      triggerRefresh();
    };
    reader.readAsText(file);
  };

  const requests = useMemo(() => {
    let filtered = store.travelRequests.filter(r => (
      user.role === 'ADMIN' || 
      user.role === 'HR' || 
      user.role === 'CEO' || 
      r.userId === user.id ||
      (user.role === 'HOD' && r.department === user.department)
    ));
    if (search) {
      const s = search.toLowerCase();
      filtered = filtered.filter(r => r.id.toLowerCase().includes(s) || r.destination.toLowerCase().includes(s) || r.userName.toLowerCase().includes(s));
    }
    if (typeFilter !== 'ALL') filtered = filtered.filter(r => r.type === typeFilter);
    if (statusFilter !== 'ALL') filtered = filtered.filter(r => r.status === statusFilter);
    return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [store.travelRequests, user, search, statusFilter, typeFilter]);

  const handleCreateRequest = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newReq: TravelRequest = {
      id: `TRV-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      userId: user.id,
      userName: user.name,
      department: user.department,
      type: formData.get('type') as any,
      origin: formData.get('origin') as string,
      destination: formData.get('destination') as string,
      travelDate: formData.get('travelDate') as string,
      returnDate: formData.get('returnDate') as string,
      details: formData.get('details') as string,
      status: 'PENDING_HOD',
      approvals: {},
      createdAt: new Date().toISOString()
    };
    store.travelRequests.push(newReq);
    
    // Notify HOD of new request
    const hod = store.users.find(u => u.department === user.department && u.role === 'HOD');
    if (hod) {
      sendNotification(hod.id, 'New Travel Request Approval Needed', `${user.name} has submitted a new travel request: ${newReq.origin} to ${newReq.destination}.`);
    }

    addAuditLog(user, 'CREATE_TRAVEL_REQUEST', `Travel Request: ${newReq.id} from ${newReq.origin} to ${newReq.destination}`);
    saveStore(store);
    setShowModal(false);
    triggerRefresh();
  };

  const handleAction = (id: string, action: 'APPROVE' | 'REJECT') => {
    const data = getStore();
    const req = data.travelRequests.find(r => r.id === id);
    if (!req) return;

    if (action === 'REJECT') {
      req.status = 'REJECTED';
      req.rejectionReason = rejectionReason;
      addAuditLog(user, 'REJECT_TRAVEL_REQUEST', `Request ${req.id} rejected.`);
      sendNotification(req.userId, 'Travel Request Rejected', `Your travel request ${req.id} to ${req.destination} was rejected. Reason: ${rejectionReason}`);
      setShowRejectModal(false);
      setRejectionReason('');
    } else {
      const now = new Date().toISOString();
      const remarkText = approvalRemark || "Approved.";

      const isExecutiveOverride = (user.role === 'ADMIN' || user.role === 'CEO') && req.status !== 'PENDING_CEO';

      if (isExecutiveOverride) {
        req.status = 'BOOKED';
        req.approvals.ceo = { approvedBy: `${user.name}`, date: now, remark: remarkText };
        if (!req.approvals.hod) req.approvals.hod = { approvedBy: `Authorized by ${user.role}`, date: now, remark: remarkText };
        if (!req.approvals.hr) req.approvals.hr = { approvedBy: `Authorized by ${user.role}`, date: now, remark: remarkText };
        
        addAuditLog(user, 'EXECUTIVE_TRAVEL_OVERRIDE', `Request ${req.id} finalized via Executive Authority.`);
        sendNotification(req.userId, 'Travel Request Finalized', `Your travel request ${req.id} to ${req.destination} has been fully approved and booked via executive authorization.`);
      } else if (req.status === 'PENDING_HOD') {
        req.status = 'PENDING_HR';
        req.approvals.hod = { approvedBy: user.name, date: now, remark: remarkText };
        
        // Notify HR users for the next step in the chain
        data.users.filter(u => u.role === 'HR').forEach(hr => {
          sendNotification(hr.id, 'Action Required: Travel Request HR Review', `${req.userName}'s travel request to ${req.destination} has been approved by HOD and requires HR authorization.`);
        });
      } else if (req.status === 'PENDING_HR') {
        req.status = 'PENDING_CEO';
        req.approvals.hr = { approvedBy: user.name, date: now, remark: remarkText };
        
        // Notify CEO users for the final step in the chain
        data.users.filter(u => u.role === 'CEO').forEach(ceo => {
          sendNotification(ceo.id, 'Executive Approval Required: Travel Request', `A travel request for ${req.userName} to ${req.destination} is awaiting your final authorization.`);
        });
      } else if (req.status === 'PENDING_CEO') {
        req.status = 'BOOKED';
        req.approvals.ceo = { approvedBy: user.name, date: now, remark: remarkText };
        
        // Notify Requester that the request is fully approved
        sendNotification(req.userId, 'Travel Request Finalized', `Your travel request ${req.id} to ${req.destination} has been fully approved and booked.`);
      }
      
      if (!isExecutiveOverride) {
        addAuditLog(user, 'APPROVE_TRAVEL_STEP', `Request ${req.id} advanced.`);
      }
      
      setShowApproveModal(false);
      setApprovalRemark('');
    }
    saveStore(data);
    setSelectedReq(null);
    triggerRefresh();
  };

  const getStatusDisplay = (status: TravelStatus) => {
    switch (status) {
      case 'PENDING_HOD': return { label: 'Pending HOD', color: 'bg-amber-100 text-amber-700', icon: Clock };
      case 'PENDING_HR': return { label: 'Pending HR', color: 'bg-indigo-100 text-indigo-700', icon: ShieldCheck };
      case 'PENDING_CEO': return { label: 'Pending CEO', color: 'bg-purple-100 text-purple-700', icon: UserCheck };
      case 'BOOKED': return { label: 'Booked', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 };
      case 'REJECTED': return { label: 'Rejected', color: 'bg-red-100 text-red-700', icon: XCircle };
      default: return { label: 'Cancelled', color: 'bg-gray-100 text-gray-700', icon: XCircle };
    }
  };

  const canApprove = (req: TravelRequest) => {
    if (req.status === 'BOOKED' || req.status === 'REJECTED' || req.status === 'CANCELLED') return false;
    if (user.role === 'ADMIN' || user.role === 'CEO') return true;
    if (req.status === 'PENDING_HOD' && user.role === 'HOD' && req.department === user.department) return true;
    if (req.status === 'PENDING_HR' && user.role === 'HR') return true;
    return false;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 h-full flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Travel Desk</h1>
          <p className="text-gray-500 font-medium">Manage business travel authorizations</p>
        </div>
        <div className="flex items-center space-x-3">
          {isAdmin && (
            <>
              <button onClick={handleExport} className="p-3 bg-white border border-gray-200 text-gray-600 rounded-2xl hover:bg-gray-50" title="Export Master Travel Record"><FileDown size={20}/></button>
              <button onClick={() => fileInputRef.current?.click()} className="p-3 bg-white border border-gray-200 text-gray-600 rounded-2xl hover:bg-gray-50" title="Bulk Import Travel Files"><FileUp size={20}/></button>
              <input type="file" ref={fileInputRef} onChange={handleImport} accept=".csv" className="hidden" />
            </>
          )}
          <button onClick={() => setShowModal(true)} className="bg-blue-600 text-white px-6 py-2.5 rounded-2xl font-bold hover:bg-blue-700 shadow-xl flex items-center gap-2">
            <Plus size={20} /> New Request
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-8 min-h-0">
        <div className="flex-1 bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto scrollbar-hide">
            <table className="w-full text-left">
              <thead className="bg-gray-50/50 text-[10px] font-black uppercase tracking-widest text-gray-400 sticky top-0 backdrop-blur-md z-10">
                <tr><th className="px-8 py-5">Employee</th><th className="px-8 py-5">Route</th><th className="px-8 py-5">Authorization</th><th className="px-8 py-5 text-right">View</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {requests.map(req => {
                  const s = getStatusDisplay(req.status);
                  return (
                    <tr key={req.id} onClick={() => setSelectedReq(req)} className={`hover:bg-gray-50/80 cursor-pointer group transition-colors ${selectedReq?.id === req.id ? 'bg-blue-50/40' : ''}`}>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">{req.userName.charAt(0)}</div>
                          <div><p className="text-sm font-bold text-gray-900">{req.userName}</p><p className="text-[10px] text-gray-400 font-bold uppercase">{req.department}</p></div>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-gray-800"><span>{req.origin}</span><MoveRight size={14} className="text-blue-400" /><span>{req.destination}</span></div>
                      </td>
                      <td className="px-8 py-5"><span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${s.color}`}>{s.label}</span></td>
                      <td className="px-8 py-5 text-right"><ChevronRight size={18} className="inline text-gray-300 group-hover:text-blue-500" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {selectedReq && (
          <div className={`w-full lg:w-[420px] bg-white rounded-[2.5rem] border border-gray-100 shadow-sm p-8 overflow-y-auto flex flex-col`}>
             <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="text-xl font-black text-gray-900 leading-none">Trip Summary</h3>
                  <p className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-1 rounded mt-2 inline-block uppercase">ID: {selectedReq.id}</p>
                </div>
                <button onClick={() => setSelectedReq(null)} className="text-gray-300 hover:text-gray-600"><X size={24} /></button>
             </div>

             <section className="space-y-4 mb-8">
                 <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                   <ShieldCheck size={14} className="text-emerald-500" />
                   Chain of Authorization
                 </h4>
                 <div className="space-y-4">
                   {[
                     { label: 'HOD', data: selectedReq.approvals.hod },
                     { label: 'HR', data: selectedReq.approvals.hr },
                     { label: 'CEO', data: selectedReq.approvals.ceo }
                   ].map((step, idx) => (
                    <div key={idx} className={`p-4 rounded-3xl border transition-all ${step.data ? 'bg-slate-50/50 border-slate-100' : 'bg-gray-50/30 border-dashed border-gray-100'}`}>
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${step.data ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-gray-200'}`}></div>
                          <span className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{step.label} Phase</span>
                        </div>
                        {step.data && <span className="text-[9px] text-slate-400 font-bold">{new Date(step.data.date).toLocaleDateString()}</span>}
                      </div>
                      
                      {step.data ? (
                        <div className="space-y-2">
                          <p className="text-xs font-bold text-slate-700">{step.data.approvedBy}</p>
                          <div className="flex gap-2 items-start bg-white p-2.5 rounded-2xl border border-slate-100/50">
                            <MessageSquareQuote size={12} className="text-blue-500 mt-0.5 shrink-0" />
                            <p className="text-[11px] text-slate-600 font-medium leading-relaxed italic">
                              "{step.data.remark || 'Authorization granted.'}"
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-gray-300 font-bold uppercase tracking-widest">Pending Review</p>
                      )}
                    </div>
                   ))}
                 </div>
              </section>

             <div className="bg-gray-50/50 rounded-3xl p-6 space-y-4 border border-gray-100">
                <div className="flex justify-between items-center pb-3 border-b"><span className="text-xs text-gray-400 font-bold uppercase">Route</span><span className="text-sm font-black text-gray-900">{selectedReq.origin} to {selectedReq.destination}</span></div>
                <div className="flex justify-between items-center"><span className="text-xs text-gray-400 font-bold uppercase">Departure</span><span className="text-sm font-black text-gray-900">{new Date(selectedReq.travelDate).toLocaleDateString()}</span></div>
                {selectedReq.details && (
                  <div className="mt-4 pt-4 border-t">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Notes</p>
                    <p className="text-xs text-gray-600 leading-relaxed font-medium italic">"{selectedReq.details}"</p>
                  </div>
                )}
             </div>

             {canApprove(selectedReq) && (
                <div className="pt-6 mt-auto">
                  <div className="flex gap-3">
                    <button onClick={() => setShowRejectModal(true)} className="flex-1 py-4 bg-red-50 text-red-600 rounded-2xl font-black uppercase text-xs hover:bg-red-100 transition-all">Reject</button>
                    <button 
                      onClick={() => setShowApproveModal(true)} 
                      className={`flex-[2] py-4 text-white rounded-2xl font-black uppercase text-xs transition-all active:scale-95 flex items-center justify-center gap-2 ${
                        (user.role === 'ADMIN' || user.role === 'CEO') && selectedReq.status !== 'PENDING_CEO' 
                        ? 'bg-purple-600 hover:bg-purple-700 shadow-xl shadow-purple-100' 
                        : 'bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-100'
                      }`}
                    >
                      Authorize Step
                    </button>
                  </div>
                </div>
              )}
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[90vh]">
             <div className="p-6 border-b flex justify-between items-center bg-gray-50/50">
               <h2 className="text-xl font-black text-gray-900 tracking-tight">New Travel Request</h2>
               <button onClick={() => setShowModal(false)} className="text-gray-400 p-2"><X size={24} /></button>
             </div>
             <form onSubmit={handleCreateRequest} className="p-8 space-y-6 overflow-y-auto no-scrollbar">
               <div className="space-y-1.5"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Trip Modality</label><select name="type" className="w-full p-4 bg-gray-50 border rounded-2xl font-bold text-gray-700 outline-none"><option value="FLIGHT">Flight</option><option value="TRAIN">Train</option><option value="BUS">Bus</option></select></div>
               <div className="grid grid-cols-2 gap-6">
                 <div className="space-y-1.5"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Origin</label><input required name="origin" className="w-full p-4 bg-gray-50 border rounded-2xl font-bold outline-none" /></div>
                 <div className="space-y-1.5"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Destination</label><input required name="destination" className="w-full p-4 bg-gray-50 border rounded-2xl font-bold outline-none" /></div>
               </div>
               <div className="space-y-1.5"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Departure Date</label><input required type="date" name="travelDate" className="w-full p-4 bg-gray-50 border rounded-2xl font-bold outline-none" /></div>
               <div className="space-y-1.5"><label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Context</label><textarea name="details" className="w-full p-4 bg-gray-50 border rounded-2xl font-bold outline-none" rows={3}></textarea></div>
               <button type="submit" className="w-full py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl hover:bg-blue-700 transition-all">SUBMIT For APPROVAL</button>
             </form>
          </div>
        </div>
      )}

      {showRejectModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 animate-in zoom-in-95">
            <h3 className="text-lg font-black text-gray-900 mb-2 flex items-center gap-2">
              <XCircle className="text-red-500" size={24} />
              Reject Request
            </h3>
            <p className="text-[11px] text-gray-400 font-bold uppercase tracking-widest mb-6">Mandatory rejection feedback</p>
            <textarea 
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full p-5 border border-gray-100 rounded-3xl text-sm h-32 outline-none focus:ring-2 focus:ring-red-500 bg-gray-50 font-medium"
              placeholder="Explain the reason for denial..."
            ></textarea>
            <div className="flex gap-3 mt-8">
              <button onClick={() => {setShowRejectModal(false); setRejectionReason('');}} className="flex-1 py-3 text-gray-400 font-bold hover:bg-gray-100 rounded-2xl transition-all">Cancel</button>
              <button 
                disabled={!rejectionReason.trim()}
                onClick={() => selectedReq && handleAction(selectedReq.id, 'REJECT')} 
                className={`flex-1 py-3 rounded-2xl font-black uppercase text-xs text-white shadow-xl transition-all ${rejectionReason.trim() ? 'bg-red-600 hover:bg-red-700 active:scale-95 shadow-red-100' : 'bg-gray-300 cursor-not-allowed shadow-none'}`}
              >Confirm Rejection</button>
            </div>
          </div>
        </div>
      )}

      {showApproveModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 animate-in zoom-in-95">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-emerald-600 text-white rounded-2xl">
                 <CheckCircle2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 leading-none">Decision Remark</h3>
                <p className="text-[10px] text-gray-400 font-black uppercase mt-1.5 tracking-widest">Workflow context</p>
              </div>
            </div>
            
            <textarea 
              value={approvalRemark}
              onChange={(e) => setApprovalRemark(e.target.value)}
              className="w-full p-5 bg-gray-50 border border-gray-100 rounded-3xl text-sm h-32 outline-none focus:ring-2 focus:ring-blue-500 font-medium transition-all"
              placeholder="Instructions for procurement or logic for approval..."
            ></textarea>
            
            <div className="flex gap-4 mt-8">
              <button onClick={() => {setShowApproveModal(false); setApprovalRemark('');}} className="flex-1 py-3.5 text-gray-500 font-bold hover:bg-gray-100 rounded-2xl transition-all">Back</button>
              <button 
                onClick={() => selectedReq && handleAction(selectedReq.id, 'APPROVE')} 
                className="flex-[2] py-3.5 rounded-2xl font-black uppercase text-xs text-white bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-100 transition-all active:scale-95"
              >Commit Authorization</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Travel;