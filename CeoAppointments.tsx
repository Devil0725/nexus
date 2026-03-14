import React, { useState, useMemo } from 'react';
import { User, CeoAppointment } from '../types';
import { getStore, saveStore, addAuditLog, sendNotification } from '../store';
import { 
  CalendarDays, Clock, MessageSquare, Plus, CheckCircle2, 
  XCircle, AlertCircle, Calendar, ChevronRight, User as UserIcon,
  Timer, History, Search, Info, ShieldCheck, Check, X,
  CalendarRange, AlertTriangle, RefreshCcw, Send,
  LayoutGrid, List, Smartphone, UserRoundCheck
} from 'lucide-react';

interface CeoAppointmentsProps {
  user: User;
  triggerRefresh: () => void;
}

const CeoAppointments: React.FC<CeoAppointmentsProps> = ({ user, triggerRefresh }) => {
  const store = getStore();
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState<CeoAppointment | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState<string | null>(null);
  
  // States for availability checking
  const [bookingDate, setBookingDate] = useState(new Date().toISOString().split('T')[0]);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const isCeo = user.role === 'CEO';
  const isAdminOrHr = user.role === 'ADMIN' || user.role === 'HR';

  const myAppointments = useMemo(() => {
    let list = store.ceoAppointments;
    if (!isCeo && !isAdminOrHr) {
      list = list.filter(app => app.userId === user.id);
    }
    return [...list].sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }, [store.ceoAppointments, user.id, isCeo, isAdminOrHr]);

  const pendingRequests = useMemo(() => {
    return myAppointments.filter(app => app.status === 'PENDING');
  }, [myAppointments]);

  // CEO's busy slots for the selected date to show availability
  const busySlotsForDate = useMemo(() => {
    return store.ceoAppointments
      .filter(app => app.startTime.startsWith(bookingDate) && (app.status === 'APPROVED' || app.status === 'PENDING'))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [store.ceoAppointments, bookingDate]);

  const checkOverlap = (start: string, end: string, excludeId?: string) => {
    return store.ceoAppointments.some(app => 
      app.id !== excludeId &&
      (app.status === 'APPROVED' || app.status === 'PENDING') &&
      start < app.endTime && 
      end > app.startTime
    );
  };

  const handleCreateRequest = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBookingError(null);
    const formData = new FormData(e.currentTarget);
    const date = formData.get('date') as string;
    const startTimeVal = formData.get('startTime') as string;
    const endTimeVal = formData.get('endTime') as string;
    const start = `${date}T${startTimeVal}`;
    const end = `${date}T${endTimeVal}`;

    if (end <= start) {
      setBookingError("End time must be after start time.");
      return;
    }

    if (checkOverlap(start, end)) {
      setBookingError("This slot overlaps with an existing appointment. Please choose another time.");
      return;
    }

    const newAppointment: CeoAppointment = {
      id: `CEO-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      userId: user.id,
      userName: user.name,
      department: user.department,
      startTime: start,
      endTime: end,
      purpose: formData.get('purpose') as string,
      status: 'PENDING',
      createdAt: new Date().toISOString()
    };

    store.ceoAppointments.push(newAppointment);
    addAuditLog(user, 'CEO_APPOINTMENT_REQUEST', `Request ${newAppointment.id} raised.`);
    
    const ceo = store.users.find(u => u.role === 'CEO');
    if (ceo) {
      sendNotification(ceo.id, 'Action Required: Appointment Request', `${user.name} is seeking an appointment. Purpose: ${newAppointment.purpose}. Tap to review.`);
    }

    saveStore(store);
    setShowBookingModal(false);
    triggerRefresh();
  };

  const handleReschedule = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!showRescheduleModal) return;
    
    setBookingError(null);
    const formData = new FormData(e.currentTarget);
    const date = formData.get('date') as string;
    const start = `${date}T${formData.get('startTime') as string}`;
    const end = `${date}T${formData.get('endTime') as string}`;

    if (end <= start) {
      setBookingError("End time must be after start time.");
      return;
    }

    if (checkOverlap(start, end, showRescheduleModal.id)) {
      setBookingError("Proposed slot overlaps with another appointment.");
      return;
    }

    const data = getStore();
    const app = data.ceoAppointments.find(a => a.id === showRescheduleModal.id);
    if (app) {
      const oldTime = new Date(app.startTime).toLocaleString();
      app.startTime = start;
      app.endTime = end;
      app.status = 'APPROVED'; // Automatically approve on reschedule by CEO
      
      addAuditLog(user, 'CEO_APPOINTMENT_RESCHEDULE', `Rescheduled ${app.id} from ${oldTime} to ${new Date(start).toLocaleString()}`);
      sendNotification(app.userId, 'Appointment Rescheduled', `CEO Sir has rescheduled your meeting. New time: ${new Date(start).toLocaleString()}. Status: APPROVED.`);
      
      saveStore(data);
      setShowRescheduleModal(null);
      triggerRefresh();
    }
  };

  const handleDecision = (id: string, status: 'APPROVED' | 'REJECTED', reason?: string) => {
    const data = getStore();
    const app = data.ceoAppointments.find(a => a.id === id);
    if (app) {
      app.status = status;
      if (reason) app.rejectionReason = reason;
      
      addAuditLog(user, `CEO_APPOINTMENT_${status}`, `${status} request ${id}`);
      sendNotification(app.userId, `Appointment ${status}`, `Your meeting request with CEO Sir has been ${status.toLowerCase()}. ${reason ? 'Reason: ' + reason : ''}`);
      
      saveStore(data);
      setShowRejectModal(null);
      setRejectionReason('');
      triggerRefresh();
    }
  };

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-500 pb-10">
      {/* Header with Mobile Optimization */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-amber-600 text-white rounded-2xl md:hidden shadow-lg shadow-amber-200">
             <CalendarDays size={24} />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-gray-900 flex items-center gap-3 uppercase tracking-tight">
              CEO Connect
              <span className="hidden sm:inline bg-amber-100 text-amber-700 text-[10px] px-2 py-0.5 rounded font-black tracking-widest">Executive Calendar</span>
            </h1>
            <p className="text-gray-500 text-xs md:text-sm">Official coordination portal for CEO Sir's schedule.</p>
          </div>
        </div>
        {!isCeo && (
          <button 
            onClick={() => { setBookingError(null); setShowBookingModal(true); }} 
            className="w-full md:w-auto bg-slate-900 text-white px-6 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all active:scale-95"
          >
            <Plus size={20} /> Request Meeting
          </button>
        )}
      </div>

      {/* CEO Mobile Action Center - Only visible to CEO with pending tasks */}
      {isCeo && pendingRequests.length > 0 && (
        <div className="bg-indigo-600 rounded-[2.5rem] p-6 text-white shadow-xl shadow-indigo-100 animate-in slide-in-from-top-4 duration-500">
          <div className="flex items-center gap-4 mb-6">
             <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-md">
                <UserRoundCheck size={24} />
             </div>
             <div>
               <h3 className="font-black text-lg uppercase tracking-tight leading-none">Awaiting Decision</h3>
               <p className="text-[10px] text-indigo-100 font-bold uppercase tracking-widest mt-1.5">{pendingRequests.length} Pending Appointment{pendingRequests.length > 1 ? 's' : ''}</p>
             </div>
          </div>

          <div className="flex overflow-x-auto no-scrollbar gap-4 pb-2">
            {pendingRequests.map(app => (
              <div key={app.id} className="min-w-[280px] bg-white/10 backdrop-blur-xl border border-white/20 rounded-[2rem] p-5 shadow-sm">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white font-black">{app.userName.charAt(0)}</div>
                    <div>
                      <p className="text-sm font-black truncate max-w-[140px]">{app.userName}</p>
                      <p className="text-[9px] text-white/60 font-bold uppercase">{app.department}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-white/40">{app.id}</span>
                </div>
                
                <div className="bg-black/10 rounded-xl p-3 mb-5 min-h-[50px]">
                  <p className="text-xs text-white/90 leading-relaxed line-clamp-2 italic">"{app.purpose}"</p>
                </div>

                <div className="flex items-center gap-4 text-[10px] font-bold text-indigo-100 mb-6">
                  <div className="flex items-center gap-1.5"><Calendar size={12}/> {new Date(app.startTime).toLocaleDateString([], {month:'short', day:'numeric'})}</div>
                  <div className="flex items-center gap-1.5"><Clock size={12}/> {new Date(app.startTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => setShowRejectModal(app.id)} className="py-3 bg-red-500/80 hover:bg-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Deny</button>
                  <button onClick={() => handleDecision(app.id, 'APPROVED')} className="py-3 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-900/20">Allow</button>
                  <button onClick={() => { setBookingError(null); setShowRescheduleModal(app); }} className="col-span-2 py-3 bg-white/20 hover:bg-white/30 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/10">Reschedule</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 md:p-8 border-b border-gray-50 bg-gray-50/30 flex justify-between items-center">
              <h3 className="text-xs md:text-sm font-black uppercase tracking-widest text-slate-400">Appointment Management</h3>
              <div className="flex gap-2">
                <span className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><ShieldCheck size={12} className="text-emerald-500"/> Mobile Sync Active</span>
              </div>
            </div>
            
            <div className="divide-y divide-gray-50">
              {myAppointments.map(app => (
                <div key={app.id} className="p-5 md:p-6 hover:bg-slate-50 transition-colors group">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center shrink-0">
                        {isCeo ? <UserIcon size={24} className="text-indigo-600" /> : <CalendarDays size={24} className="text-amber-600" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h4 className="font-bold text-gray-900 truncate">{app.purpose}</h4>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-tighter ${
                            app.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' :
                            app.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                          }`}>
                            {app.status}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest truncate">
                          {isCeo ? `Requested by ${app.userName} (${app.department})` : `Token: ${app.id}`}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex flex-col md:items-end gap-3 shrink-0">
                      <div className="flex items-center gap-4 text-xs font-bold text-slate-600">
                        <span className="flex items-center gap-1.5"><Calendar size={14} className="text-blue-500" /> {new Date(app.startTime).toLocaleDateString()}</span>
                        <span className="flex items-center gap-1.5"><Clock size={14} className="text-emerald-500" /> {new Date(app.startTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                      </div>
                      
                      {isCeo && (
                        <div className="flex gap-2">
                           {app.status === 'PENDING' && (
                             <>
                               <button onClick={() => setShowRejectModal(app.id)} className="p-3 md:p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all border border-red-50 md:border-transparent" title="Deny"><X size={20}/></button>
                               <button onClick={() => handleDecision(app.id, 'APPROVED')} className="p-3 md:p-2 text-emerald-500 hover:bg-emerald-50 rounded-xl transition-all border border-emerald-50 md:border-transparent" title="Authorize"><Check size={20}/></button>
                             </>
                           )}
                           {(app.status === 'APPROVED' || app.status === 'PENDING') && (
                             <button 
                               onClick={() => { setBookingError(null); setShowRescheduleModal(app); }} 
                               className="px-4 py-2.5 md:px-3 md:py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-indigo-100 transition-all border border-indigo-100"
                             >
                               <RefreshCcw size={14}/> Reschedule
                             </button>
                           )}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {app.rejectionReason && (
                    <div className="mt-4 p-3 bg-red-50 rounded-xl border border-red-100 flex items-start gap-2">
                       <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
                       <p className="text-xs text-red-700 font-medium italic">"{app.rejectionReason}"</p>
                    </div>
                  )}
                </div>
              ))}
              {myAppointments.length === 0 && (
                <div className="py-20 text-center">
                  <CalendarDays size={48} className="mx-auto text-slate-100 mb-4" />
                  <p className="text-slate-300 font-bold uppercase tracking-widest text-xs">No active appointments scheduled</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-xl shadow-slate-200">
             <div className="relative z-10">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-6">Executive Protocol</h3>
                <div className="space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl backdrop-blur-md">
                         <CalendarRange size={20} className="text-blue-400" />
                      </div>
                      <div>
                         <p className="text-[10px] text-slate-400 font-black uppercase tracking-tighter">Booking Rule</p>
                         <p className="text-lg font-bold">Overlapping Prohibited</p>
                      </div>
                   </div>
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl backdrop-blur-md">
                         <ShieldCheck size={20} className="text-emerald-400" />
                      </div>
                      <div>
                         <p className="text-[10px] text-slate-400 font-black uppercase tracking-tighter">Rescheduling</p>
                         <p className="text-lg font-bold">CEO Authority Enabled</p>
                      </div>
                   </div>
                </div>
                <div className="mt-10 p-5 bg-white/5 rounded-3xl border border-white/10">
                   <p className="text-xs text-slate-400 leading-relaxed italic font-medium">"System strictly validates availability before commitment. CEO may suggest alternative slots."</p>
                </div>
             </div>
             <CalendarDays size={180} className="absolute -right-10 -bottom-10 opacity-5 -rotate-12 pointer-events-none" />
          </div>

          <div className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm">
             <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-6 flex items-center gap-2">
               <History size={16} className="text-indigo-500" />
               Scheduling Matrix
             </h3>
             <div className="space-y-4">
                <p className="text-xs text-gray-500 font-medium">Connect hours (Availability):</p>
                <div className="flex flex-wrap gap-2">
                   <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[10px] font-black uppercase tracking-widest border border-blue-100 shadow-sm">11:00 - 13:00</span>
                   <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[10px] font-black uppercase tracking-widest border border-blue-100 shadow-sm">16:00 - 17:30</span>
                </div>
             </div>
          </div>
        </div>
      </div>

      {showBookingModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col md:flex-row">
            {/* Left side: Form */}
            <div className="flex-1 p-6 md:p-8 overflow-y-auto no-scrollbar max-h-[85vh]">
              <div className="flex justify-between items-center mb-6 md:mb-8">
                <div className="flex items-center gap-4">
                   <div className="p-3 bg-slate-900 text-white rounded-2xl shadow-lg">
                      <CalendarDays size={24} />
                   </div>
                   <div>
                      <h2 className="text-lg md:text-xl font-black text-slate-900 tracking-tight leading-none uppercase">Book Slot</h2>
                      <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1.5">Executive Connect</p>
                   </div>
                </div>
                <button onClick={() => setShowBookingModal(false)} className="text-gray-400 hover:text-gray-600 p-2 md:hidden">
                   <X size={24} />
                </button>
              </div>

              {bookingError && (
                <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-start gap-3 mb-6 animate-pulse">
                  <AlertTriangle size={18} className="text-red-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-700 font-bold leading-relaxed">{bookingError}</p>
                </div>
              )}
              
              <form onSubmit={handleCreateRequest} className="space-y-5 md:space-y-6">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Proposed Date</label>
                  <input 
                    type="date" 
                    name="date" 
                    required 
                    value={bookingDate}
                    onChange={(e) => { setBookingDate(e.target.value); setBookingError(null); }}
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700 shadow-sm" 
                    min={new Date().toISOString().split('T')[0]} 
                  />
                </div>

                <div className="grid grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Start Time</label>
                    <input type="time" name="startTime" required onChange={() => setBookingError(null)} className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700 shadow-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">End Time</label>
                    <input type="time" name="endTime" required onChange={() => setBookingError(null)} className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700 shadow-sm" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Objective / Agenda</label>
                  <textarea name="purpose" required className="w-full px-6 py-5 bg-gray-50 border border-gray-100 rounded-[2rem] focus:ring-2 focus:ring-blue-500 outline-none resize-none font-medium text-gray-700 shadow-sm" rows={4} placeholder="Please provide specific context for CEO Sir's review..."></textarea>
                </div>

                <div className="pt-4 flex flex-col md:flex-row gap-3">
                  <button type="button" onClick={() => setShowBookingModal(false)} className="order-2 md:order-1 flex-1 py-4 bg-gray-100 text-gray-500 rounded-2xl font-bold uppercase text-[10px] tracking-widest">Cancel</button>
                  <button type="submit" className="order-1 md:order-2 flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all active:scale-[0.98]">Raise Request</button>
                </div>
              </form>
            </div>

            {/* Right side: Availability Sidebar */}
            <div className="hidden md:flex w-72 bg-gray-50 border-l border-gray-100 p-8 shrink-0 flex-col max-h-[85vh]">
               <div className="flex items-center justify-between mb-6">
                 <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">CEO's Calendar</h3>
                 <button onClick={() => setShowBookingModal(false)} className="text-gray-400"><X size={20}/></button>
               </div>
               <div className="bg-white p-3 rounded-xl border border-gray-200 mb-6">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-tighter mb-1">Checking Date</p>
                  <p className="text-xs font-bold text-blue-600">{new Date(bookingDate).toLocaleDateString([], {month:'long', day:'numeric', year:'numeric'})}</p>
               </div>
               
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Reserved Slots</p>
               <div className="flex-1 overflow-y-auto no-scrollbar space-y-3">
                  {busySlotsForDate.length > 0 ? busySlotsForDate.map(slot => (
                    <div key={slot.id} className="p-3 bg-red-50/50 rounded-xl border border-red-100 border-dashed">
                       <div className="flex items-center gap-2 text-[10px] font-black text-red-600 uppercase mb-1">
                          <Clock size={10}/> {new Date(slot.startTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} - {new Date(slot.endTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                       </div>
                       <p className="text-[9px] text-red-400 font-bold uppercase">Reserved</p>
                    </div>
                  )) : (
                    <div className="py-10 text-center opacity-30">
                       <ShieldCheck size={32} className="mx-auto text-emerald-500 mb-2" />
                       <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Full Availability</p>
                    </div>
                  )}
               </div>
               <div className="mt-6 pt-6 border-t border-gray-200">
                  <p className="text-[10px] text-gray-400 font-medium italic text-center leading-relaxed">Bookings require manual approval from CEO Sir.</p>
               </div>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal (CEO ONLY) */}
      {showRescheduleModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="p-6 md:p-8 border-b border-gray-100 flex justify-between items-center bg-indigo-50/50">
              <div className="flex items-center gap-4">
                 <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg">
                    <RefreshCcw size={24} />
                 </div>
                 <div>
                    <h2 className="text-lg md:text-xl font-black text-indigo-900 tracking-tight leading-none uppercase">Reschedule Slot</h2>
                    <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest mt-1.5">Direct Management Action</p>
                 </div>
              </div>
              <button onClick={() => setShowRescheduleModal(null)} className="text-gray-400 hover:text-gray-600 p-2">
                 <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleReschedule} className="p-6 md:p-8 space-y-5 md:space-y-6">
              <div className="bg-slate-50 p-4 md:p-5 rounded-3xl border border-slate-100 mb-4 md:mb-6">
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Original Request</p>
                 <h4 className="font-bold text-slate-900 mb-1">{showRescheduleModal.purpose}</h4>
                 <p className="text-xs text-slate-500">From: <span className="font-bold">{showRescheduleModal.userName}</span></p>
              </div>

              {bookingError && (
                <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-start gap-3">
                  <AlertTriangle size={18} className="text-red-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-700 font-bold">{bookingError}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Proposed Date</label>
                <input 
                  type="date" 
                  name="date" 
                  required 
                  defaultValue={showRescheduleModal.startTime.split('T')[0]} 
                  onChange={(e) => { setBookingDate(e.target.value); setBookingError(null); }}
                  className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-gray-700 shadow-sm" 
                />
              </div>

              <div className="grid grid-cols-2 gap-4 md:gap-6">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">New Start</label>
                  <input 
                    type="time" 
                    name="startTime" 
                    required 
                    defaultValue={showRescheduleModal.startTime.split('T')[1].substring(0,5)} 
                    onChange={() => setBookingError(null)}
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-gray-700 shadow-sm" 
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">New End</label>
                  <input 
                    type="time" 
                    name="endTime" 
                    required 
                    defaultValue={showRescheduleModal.endTime.split('T')[1].substring(0,5)} 
                    onChange={() => setBookingError(null)}
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-gray-700 shadow-sm" 
                  />
                </div>
              </div>

              <div className="pt-4 flex flex-col md:flex-row gap-3">
                <button type="button" onClick={() => setShowRescheduleModal(null)} className="order-2 md:order-1 flex-1 py-4 bg-gray-100 text-gray-500 rounded-2xl font-bold uppercase text-[10px] tracking-widest transition-all">Discard</button>
                <button type="submit" className="order-1 md:order-2 flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-[0.98] flex items-center justify-center gap-2">
                  <Send size={16}/> Confirm Reschedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showRejectModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 animate-in zoom-in-95">
            <h3 className="text-xl font-black text-gray-900 mb-2 flex items-center uppercase tracking-tighter">
              <XCircle className="text-red-500 mr-2" size={24} /> Deny Slot
            </h3>
            <p className="text-gray-500 text-xs mb-6 font-medium">Provide logic for rejection to notify the requester.</p>

            <textarea 
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-red-500 mb-6 h-32 text-sm outline-none font-medium resize-none shadow-sm" 
              placeholder="e.g. CEO traveling, Slot unavailable..."
              required
            ></textarea>

            <div className="flex gap-4">
              <button onClick={() => setShowRejectModal(null)} className="flex-1 py-4 bg-gray-100 text-gray-500 rounded-2xl font-bold uppercase text-[10px] tracking-widest">Back</button>
              <button 
                disabled={!rejectionReason.trim()}
                onClick={() => showRejectModal && handleDecision(showRejectModal, 'REJECTED', rejectionReason)} 
                className={`flex-[2] py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-red-100 hover:bg-red-700 active:scale-95 transition-all ${!rejectionReason.trim() ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                Confirm Denial
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CeoAppointments;