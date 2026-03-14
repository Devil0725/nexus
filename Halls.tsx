import React, { useState, useMemo } from 'react';
import { User, Hall, HallBooking } from '../types';
import { getStore, saveStore, addAuditLog, sendNotification } from '../store';
import { 
  Plus, 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  History, 
  AlertCircle, 
  RefreshCw, 
  Layers, 
  Trash2, 
  User as UserIcon, 
  Info, 
  TextQuote,
  ChevronRight,
  ArrowRight,
  CalendarDays,
  XCircle,
  AlertTriangle,
  CheckCircle,
  LayoutList,
  Timer,
  ShieldCheck,
  UserSquare2,
  Edit,
  Save
} from 'lucide-react';

interface HallsProps {
  user: User;
  triggerRefresh: () => void;
}

const Halls: React.FC<HallsProps> = ({ user, triggerRefresh }) => {
  const store = getStore();
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [view, setView] = useState<'halls' | 'history' | 'my-schedule'>('halls');
  const [cancelModal, setCancelModal] = useState<{ id: string, seriesId?: string, isAll?: boolean } | null>(null);
  const [releaseModal, setReleaseModal] = useState<string | null>(null);
  const [viewingBooking, setViewingBooking] = useState<HallBooking | null>(null);
  const [editingBooking, setEditingBooking] = useState<HallBooking | null>(null);
  const [isRecurringChecked, setIsRecurringChecked] = useState(false);
  const [selectedHallSchedule, setSelectedHallSchedule] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const isAdmin = user.role === 'ADMIN';
  const availableHalls = useMemo(() => store.halls.filter(h => h.status === 'AVAILABLE'), [store.halls]);
  
  const displayedBookings = useMemo(() => {
    let list = store.bookings;
    if (view === 'history' && isAdmin) {
      // Admin sees everything in history view
    } else {
      list = list.filter(b => b.userId === user.id);
    }
    return [...list].sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }, [store.bookings, user.id, isAdmin, view]);

  const activeBookings = useMemo(() => 
    store.bookings.filter(b => b.status === 'BOOKED'), 
    [store.bookings]
  );

  const myMonthlyStats = useMemo(() => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    const userOnlyBookings = store.bookings.filter(b => b.userId === user.id);
    const monthlyBookings = userOnlyBookings.filter(b => 
      b.status === 'BOOKED' && 
      new Date(b.startTime) >= firstDay && 
      new Date(b.startTime) <= lastDay
    );
    
    let totalMinutes = 0;
    monthlyBookings.forEach(b => {
      const start = new Date(b.startTime).getTime();
      const end = new Date(b.endTime).getTime();
      totalMinutes += (end - start) / (1000 * 60);
    });

    return {
      count: monthlyBookings.length,
      hours: Math.round(totalMinutes / 60)
    };
  }, [store.bookings, user.id]);

  const handleCreateBooking = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBookingError(null);
    const formData = new FormData(e.currentTarget);
    const hallId = formData.get('hallId') as string;
    const baseDate = formData.get('date') as string;
    const startTimeVal = formData.get('startTime') as string;
    const endTimeVal = formData.get('endTime') as string;
    const isRecurring = formData.get('isRecurring') === 'on';
    const recurringType = formData.get('recurringType') as 'WEEKLY' | 'MONTHLY';
    const occurrences = parseInt(formData.get('occurrences') as string) || 1;
    const seriesId = isRecurring ? Math.random().toString(36).substr(2, 9) : undefined;

    if (endTimeVal <= startTimeVal) {
      setBookingError("End time must be after start time.");
      return;
    }

    const hallName = store.halls.find(h => h.id === hallId)?.name || 'Unknown Hall';
    const newBookings: HallBooking[] = [];
    const now = new Date().toISOString();

    for (let i = 0; i < (isRecurring ? occurrences : 1); i++) {
      const date = new Date(baseDate);
      if (isRecurring) {
        if (recurringType === 'WEEKLY') {
          date.setDate(date.getDate() + (i * 7));
        } else if (recurringType === 'MONTHLY') {
          date.setMonth(date.getMonth() + i);
        }
      }
      
      const dateStr = date.toISOString().split('T')[0];
      const start = `${dateStr}T${startTimeVal}`;
      const end = `${dateStr}T${endTimeVal}`;

      const conflict = store.bookings.find(b => 
        b.hallId === hallId && 
        b.status === 'BOOKED' && 
        start < b.endTime && 
        end > b.startTime
      );

      if (conflict) {
        const conflictMsg = isRecurring 
          ? `Conflict on occurrence #${i + 1} (${dateStr}). This slot is already booked in ${hallName}.`
          : `This slot is already booked in ${hallName} by ${conflict.userName}.`;
        
        setBookingError(conflictMsg);
        return;
      }

      newBookings.push({
        id: Math.random().toString(36).substr(2, 9),
        seriesId,
        hallId,
        userId: user.id,
        userName: user.name,
        department: user.department,
        startTime: start,
        endTime: end,
        purpose: formData.get('purpose') as string,
        status: 'BOOKED',
        isRecurring,
        recurringType: isRecurring ? recurringType : undefined,
        createdAt: now
      });
    }

    store.bookings.push(...newBookings);
    addAuditLog(user, 'CREATE_BOOKING', `Booked ${hallName} for ${newBookings.length} session(s).`);
    saveStore(store);

    sendNotification(
      user.id,
      `Booking Confirmation: ${hallName}`,
      `Your booking for ${hallName} on ${baseDate} has been confirmed.`
    );

    setShowBookingModal(false);
    setIsRecurringChecked(false);
    setBookingError(null);
    triggerRefresh();
  };

  const handleUpdateBooking = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingBooking) return;
    
    setBookingError(null);
    const formData = new FormData(e.currentTarget);
    const date = formData.get('date') as string;
    const start = `${date}T${formData.get('startTime') as string}`;
    const end = `${date}T${formData.get('endTime') as string}`;
    const purpose = formData.get('purpose') as string;

    if (end <= start) {
      setBookingError("End time must be after start time.");
      return;
    }

    const data = getStore();
    const conflict = data.bookings.find(b => 
      b.id !== editingBooking.id && 
      b.hallId === editingBooking.hallId && 
      b.status === 'BOOKED' && 
      start < b.endTime && 
      end > b.startTime
    );

    if (conflict) {
      setBookingError(`Slot conflict with ${conflict.userName}'s meeting.`);
      return;
    }

    const booking = data.bookings.find(b => b.id === editingBooking.id);
    if (booking) {
      const oldTime = booking.startTime;
      booking.startTime = start;
      booking.endTime = end;
      booking.purpose = purpose;
      
      addAuditLog(user, 'EDIT_BOOKING', `Admin modified booking ${booking.id}. Prev: ${oldTime}`);
      
      if (booking.userId !== user.id) {
        sendNotification(
          booking.userId,
          `Booking Update: ${booking.id}`,
          `Your booking for ${store.halls.find(h => h.id === booking.hallId)?.name} has been updated by an Administrator. New Time: ${date} ${formData.get('startTime')}`
        );
      }

      saveStore(data);
      setEditingBooking(null);
      setViewingBooking({ ...booking });
      triggerRefresh();
    }
  };

  const performCancellation = (reason: string) => {
    if (!cancelModal) return;
    const data = getStore();
    
    if (cancelModal.isAll && cancelModal.seriesId) {
      data.bookings = data.bookings.map(b => {
        if (b.seriesId === cancelModal.seriesId && b.status === 'BOOKED') {
          return { ...b, status: 'CANCELLED', cancelReason: `Series Cancelled: ${reason}` };
        }
        return b;
      });
      addAuditLog(user, 'CANCEL_BOOKING_SERIES', `Cancelled series ${cancelModal.seriesId}.`);
    } else {
      const booking = data.bookings.find(b => b.id === cancelModal.id);
      if (booking) {
        booking.status = 'CANCELLED';
        booking.cancelReason = reason;
        addAuditLog(user, 'CANCEL_BOOKING', `Cancelled booking ${booking.id}.`);
        sendNotification(booking.userId, `Booking Cancelled`, `Reason: ${reason}`);
      }
    }
    
    saveStore(data);
    setCancelModal(null);
    triggerRefresh();
  };

  const releaseHallEarly = (id: string) => {
    const data = getStore();
    const booking = data.bookings.find(b => b.id === id);
    if (booking) {
      booking.status = 'RELEASED_EARLY';
      booking.endTime = new Date().toISOString();
      addAuditLog(user, 'RELEASE_BOOKING_EARLY', `Released hall early for ${booking.id}`);
      saveStore(data);
      setReleaseModal(null);
      triggerRefresh();
    }
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            Conference Hall Management
            {isAdmin && <span className="bg-indigo-600 text-white text-[10px] px-2 py-0.5 rounded font-black uppercase tracking-widest">Master Admin</span>}
          </h1>
          <p className="text-gray-500">Plan team sessions, reserve shared spaces, and manage reservations.</p>
        </div>
        <div className="flex items-center bg-gray-100 p-1 rounded-xl">
          <button 
            onClick={() => setView('halls')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'halls' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            Halls
          </button>
          <button 
            onClick={() => setView('my-schedule')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'my-schedule' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            My Schedule
          </button>
          <button 
            onClick={() => setView('history')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'history' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {isAdmin ? 'Master Booking Log' : 'Full History'}
          </button>
        </div>
      </div>

      {view === 'halls' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {availableHalls.map(hall => {
                const now = new Date();
                const currentBooking = activeBookings.find(b => b.hallId === hall.id && now >= new Date(b.startTime) && now <= new Date(b.endTime));

                return (
                  <div key={hall.id} className="bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-xl hover:translate-y-[-4px] transition-all overflow-hidden flex flex-col group">
                    <div className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="bg-blue-600 text-white p-3 rounded-2xl shadow-lg shadow-blue-100">
                          <MapPin size={24} />
                        </div>
                        <div className="flex flex-col items-end space-y-2">
                           <span className={`text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-wider ${currentBooking ? 'bg-amber-100 text-amber-600 animate-pulse' : 'bg-emerald-100 text-emerald-600'}`}>
                            {currentBooking ? 'Live Meeting' : 'Available'}
                          </span>
                        </div>
                      </div>
                      <h3 className="text-xl font-bold text-gray-900">{hall.name}</h3>
                      <div className="flex items-center text-xs text-gray-500 mt-2 font-medium">
                        <Users size={14} className="mr-1.5 text-blue-400" /> {hall.capacity} Seat Capacity
                      </div>
                      
                      {currentBooking ? (
                        <div 
                          onClick={() => setViewingBooking(currentBooking)}
                          className="mt-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 cursor-pointer hover:bg-amber-50 hover:border-amber-200 transition-colors"
                        >
                          <div className="flex justify-between items-start">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Occupied By</p>
                          </div>
                          <p className="text-sm font-bold text-gray-900">{currentBooking.userName}</p>
                          <p className="text-[10px] text-gray-500 font-bold uppercase">{currentBooking.department} Dept</p>
                        </div>
                      ) : (
                        <div className="mt-4 p-4 bg-emerald-50/20 rounded-2xl border border-dashed border-emerald-100">
                           <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-1">Status</p>
                           <p className="text-xs text-emerald-600/70 font-semibold italic">Open for booking</p>
                        </div>
                      )}
                    </div>

                    <div className="mt-auto flex border-t border-gray-50">
                      <button 
                        onClick={() => setSelectedHallSchedule(hall.id)}
                        className="flex-1 py-4 text-[10px] font-black uppercase text-gray-400 hover:bg-gray-50 hover:text-gray-900 border-r border-gray-50 transition-all"
                      >
                        Schedule
                      </button>
                      <button 
                        onClick={() => { setBookingError(null); setShowBookingModal(true); }}
                        className="flex-1 py-4 text-[10px] font-black uppercase text-blue-600 hover:bg-blue-50 transition-all"
                      >
                        Reserve
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6">
             <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl shadow-slate-200">
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-6">Monthly Outlook</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-sm">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Meetings</p>
                    <p className="text-2xl font-black">{myMonthlyStats.count}</p>
                  </div>
                  <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-sm">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Total Hours</p>
                    <p className="text-2xl font-black">{myMonthlyStats.hours}h</p>
                  </div>
                </div>
                <div className="mt-6 pt-6 border-t border-white/10">
                  <button 
                    onClick={() => setView('my-schedule')}
                    className="w-full flex items-center justify-between group"
                  >
                    <span className="text-xs font-bold text-blue-400 group-hover:underline">View my full timeline</span>
                    <ArrowRight size={14} className="text-blue-400" />
                  </button>
                </div>
             </div>

             <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
               <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-6 flex items-center">
                 <Timer size={16} className="mr-2 text-indigo-500" />
                 Coming Up Next
               </h3>
               <div className="space-y-4">
                 {store.bookings
                   .filter(b => b.userId === user.id && b.status === 'BOOKED' && new Date(b.startTime) > new Date())
                   .reverse()
                   .slice(0, 3)
                   .map(booking => (
                   <div 
                    key={booking.id} 
                    className="p-4 bg-gray-50 rounded-2xl border border-transparent hover:border-blue-100 hover:bg-white transition-all cursor-pointer"
                    onClick={() => setViewingBooking(booking)}
                   >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[9px] font-black text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded uppercase">{store.halls.find(h => h.id === booking.hallId)?.name}</span>
                      <span className="text-[10px] text-gray-400 font-bold">{new Date(booking.startTime).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                    </div>
                    <p className="font-bold text-gray-900 text-sm truncate">{booking.purpose}</p>
                    <div className="mt-2 flex items-center text-[10px] text-gray-400 font-bold uppercase">
                      <Clock size={12} className="mr-1" />
                      {new Date(booking.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </div>
                   </div>
                 ))}
                 {store.bookings.filter(b => b.userId === user.id && b.status === 'BOOKED' && new Date(b.endTime) > new Date()).length === 0 && (
                   <div className="text-center py-8 opacity-40">
                     <Calendar size={32} className="mx-auto mb-2" />
                     <p className="text-xs font-bold">Clear Schedule</p>
                   </div>
                 )}
               </div>
             </div>
          </div>
        </div>
      )}

      {view === 'my-schedule' && (
        <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
          <div className="bg-white rounded-[2.5rem] p-10 shadow-sm border border-gray-100">
            <h2 className="text-3xl font-black text-gray-900 mb-2">My Planning Timeline</h2>
            <p className="text-gray-500 font-medium mb-10">Detailed overview of your upcoming facility engagements.</p>
            
            <div className="space-y-8 relative before:absolute before:left-[11px] before:top-4 before:bottom-0 before:w-0.5 before:bg-gray-100">
              {displayedBookings.filter(b => b.status === 'BOOKED' && new Date(b.endTime) > new Date()).reverse().map((booking) => {
                const startTime = new Date(booking.startTime);
                const isToday = startTime.toDateString() === new Date().toDateString();

                return (
                  <div key={booking.id} className="relative pl-10 group">
                    <div className={`absolute left-0 top-2 w-6 h-6 rounded-full border-4 border-white shadow-md z-10 transition-all ${isToday ? 'bg-blue-600 ring-4 ring-blue-50 scale-110' : 'bg-gray-200'}`}></div>
                    
                    <div className={`p-6 rounded-3xl border transition-all ${isToday ? 'bg-blue-50/30 border-blue-100 shadow-xl shadow-blue-50' : 'bg-white border-gray-100 group-hover:border-blue-200'}`}>
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                             {isToday && <span className="text-[10px] font-black text-blue-600 uppercase bg-white px-2 py-0.5 rounded shadow-sm border border-blue-50">Today</span>}
                             <span className="text-xs font-black text-gray-400 uppercase tracking-widest">{startTime.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</span>
                          </div>
                          <h3 className="text-xl font-bold text-gray-900">{booking.purpose}</h3>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-black text-gray-900">
                            {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          <p className="text-[10px] font-bold text-gray-400 uppercase">Duration: 1h</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-6">
                        <div className="flex items-center text-xs font-bold text-blue-600 bg-white px-4 py-2 rounded-2xl border border-blue-50">
                           <MapPin size={14} className="mr-2" />
                           {store.halls.find(h => h.id === booking.hallId)?.name}
                        </div>
                        <div className="flex gap-2">
                           <button onClick={() => setReleaseModal(booking.id)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors" title="Release Early"><RefreshCw size={18}/></button>
                           <button onClick={() => setCancelModal({ id: booking.id })} className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors" title="Cancel Booking"><Trash2 size={18}/></button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {displayedBookings.filter(b => b.status === 'BOOKED' && new Date(b.endTime) > new Date()).length === 0 && (
                <div className="py-20 text-center">
                  <LayoutList size={48} className="mx-auto text-gray-200 mb-4" />
                  <p className="text-gray-400 font-bold">Your timeline is clear.</p>
                  <button onClick={() => setView('halls')} className="mt-4 text-blue-600 font-black uppercase text-xs">Explore Venues</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {view === 'history' && (
        <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden animate-in fade-in duration-300">
          <table className="w-full text-left">
            <thead className="bg-gray-50 text-gray-400 text-[10px] font-bold uppercase tracking-widest border-b">
              <tr>
                <th className="px-8 py-6">Venue</th>
                {isAdmin && <th className="px-8 py-6">Requester</th>}
                <th className="px-8 py-6">Time Period</th>
                <th className="px-8 py-6">Agenda</th>
                <th className="px-8 py-6">Status</th>
                <th className="px-8 py-6 text-right">Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-medium">
              {displayedBookings.map(booking => (
                <tr key={booking.id} className="hover:bg-gray-50/50 transition-colors group cursor-pointer" onClick={() => setViewingBooking(booking)}>
                  <td className="px-8 py-5 font-bold text-gray-900 text-sm">{store.halls.find(h => h.id === booking.hallId)?.name || 'Facility'}</td>
                  {isAdmin && (
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 font-black text-[10px] border border-indigo-100">
                          {booking.userName.charAt(0)}
                        </div>
                        <div>
                           <p className="text-xs font-bold text-gray-900 leading-none mb-0.5">{booking.userName}</p>
                           <p className="text-[9px] text-gray-400 uppercase tracking-tighter">{booking.department}</p>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className="px-8 py-5">
                    <p className="text-sm font-bold">{new Date(booking.startTime).toLocaleDateString()}</p>
                    <p className="text-[10px] text-gray-400 font-black uppercase">
                      {new Date(booking.startTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} - {new Date(booking.endTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                    </p>
                  </td>
                  <td className="px-8 py-5">
                     <p className="text-sm text-gray-600 truncate max-w-xs">{booking.purpose}</p>
                  </td>
                  <td className="px-8 py-5">
                    <span className={`text-[9px] px-2.5 py-1 rounded-full font-black uppercase border shadow-sm ${
                      booking.status === 'BOOKED' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                      booking.status === 'CANCELLED' ? 'bg-red-50 text-red-700 border-red-100' :
                      booking.status === 'RELEASED_EARLY' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-gray-50 text-gray-700 border-gray-200'
                    }`}>
                      {booking.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-8 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                       {isAdmin && booking.status === 'BOOKED' && (
                         <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={(e) => { e.stopPropagation(); setEditingBooking(booking); }} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit Booking"><Edit size={14}/></button>
                            <button onClick={(e) => { e.stopPropagation(); setReleaseModal(booking.id); }} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg" title="Release Early"><RefreshCw size={14}/></button>
                            <button onClick={(e) => { e.stopPropagation(); setCancelModal({ id: booking.id }); }} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg" title="Cancel"><Trash2 size={14}/></button>
                         </div>
                       )}
                       <button onClick={() => setViewingBooking(booking)} className="text-gray-300 group-hover:text-blue-600 transition-colors">
                        <ChevronRight size={20}/>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {displayedBookings.length === 0 && <div className="py-20 text-center text-gray-400 italic font-bold">No records in vault.</div>}
        </div>
      )}

      {selectedHallSchedule && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedHallSchedule(null)}></div>
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
            <div className="p-6 border-b flex justify-between items-center bg-gray-50">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{store.halls.find(h => h.id === selectedHallSchedule)?.name}</h2>
                <p className="text-xs text-gray-500 font-medium">Availability Log</p>
              </div>
              <button onClick={() => setSelectedHallSchedule(null)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                <XCircle size={24} className="text-gray-400" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {store.bookings
                .filter(b => b.hallId === selectedHallSchedule && b.status === 'BOOKED' && new Date(b.endTime) > new Date())
                .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
                .map(booking => (
                  <div 
                    key={booking.id} 
                    onClick={() => setViewingBooking(booking)}
                    className="p-4 rounded-2xl border border-gray-100 hover:border-blue-400 hover:shadow-lg hover:shadow-blue-50 transition-all cursor-pointer group"
                  >
                    <div className="flex justify-between items-center mb-2">
                       <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-full uppercase tracking-tighter">
                         {new Date(booking.startTime).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                       </span>
                       <span className="text-[10px] font-bold text-gray-400 uppercase">
                         {new Date(booking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                       </span>
                    </div>
                    <p className="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{booking.purpose}</p>
                    <div className="mt-3 flex items-center justify-between">
                       <div className="flex items-center space-x-2">
                          <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-500">
                            {booking.userName.charAt(0)}
                          </div>
                          <span className="text-xs font-medium text-gray-500">{booking.userName}</span>
                       </div>
                       <ChevronRight size={14} className="text-gray-300 group-hover:text-blue-500 transition-all" />
                    </div>
                  </div>
                ))}
            </div>
            <div className="p-6 border-t">
               <button 
                onClick={() => { setBookingError(null); setShowBookingModal(true); setSelectedHallSchedule(null); }}
                className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold flex items-center justify-center space-x-2 hover:bg-blue-700 transition-all shadow-xl shadow-blue-100"
               >
                 <Plus size={20} />
                 <span>Reserve Slot</span>
               </button>
            </div>
          </div>
        </div>
      )}

      {showBookingModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h2 className="text-xl font-bold flex items-center">
                <Calendar className="mr-2 text-blue-600" size={20} />
                Reserve Venue
              </h2>
              <button onClick={() => { setShowBookingModal(false); setIsRecurringChecked(false); setBookingError(null); }} className="text-gray-400 hover:text-gray-600 p-2 transition-colors">
                 <XCircle size={24} />
              </button>
            </div>
            
            <form onSubmit={handleCreateBooking} className="p-8 space-y-6 max-h-[85vh] overflow-y-auto">
              {bookingError && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start space-x-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  <AlertTriangle size={20} className="text-red-500 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-red-700">Schedule Overlap</p>
                    <p className="text-xs text-red-600 font-medium mt-1">{bookingError}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Venue</label>
                  <select name="hallId" required onChange={() => setBookingError(null)} className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700">
                    {availableHalls.map(h => <option key={h.id} value={h.id}>{h.name} ({h.capacity} Pax)</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Date</label>
                  <input type="date" name="date" required onChange={() => setBookingError(null)} className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700" min={new Date().toISOString().split('T')[0]} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Starts</label>
                  <input type="time" name="startTime" required onChange={() => setBookingError(null)} className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Ends</label>
                  <input type="time" name="endTime" required onChange={() => setBookingError(null)} className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700" />
                </div>
              </div>
              
              <div className="space-y-4 p-5 bg-indigo-50/50 rounded-[2rem] border border-indigo-100">
                <div className="flex items-center space-x-3">
                  <input 
                    type="checkbox" 
                    name="isRecurring" 
                    id="isRecurring" 
                    className="w-5 h-5 text-indigo-600 rounded-lg border-gray-300 focus:ring-indigo-500" 
                    checked={isRecurringChecked}
                    onChange={(e) => { setIsRecurringChecked(e.target.checked); setBookingError(null); }}
                  />
                  <label htmlFor="isRecurring" className="text-sm font-black text-indigo-900 uppercase tracking-tighter">Recurring Reservation</label>
                </div>
                
                {isRecurringChecked && (
                  <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div>
                      <select name="recurringType" onChange={() => setBookingError(null)} className="w-full px-4 py-2.5 text-xs bg-white border border-indigo-100 rounded-xl focus:ring-2 focus:ring-indigo-500 font-bold text-indigo-700 outline-none">
                        <option value="WEEKLY">Weekly</option>
                        <option value="MONTHLY">Monthly</option>
                      </select>
                    </div>
                    <div>
                      <input 
                        type="number" 
                        name="occurrences" 
                        min="2" 
                        max="24" 
                        defaultValue="4" 
                        onChange={() => setBookingError(null)}
                        className="w-full px-4 py-2.5 text-xs bg-white border border-indigo-100 rounded-xl focus:ring-2 focus:ring-indigo-500 font-bold text-indigo-700 outline-none" 
                        placeholder="Repeat count"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Agenda</label>
                <textarea name="purpose" required className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-[2rem] focus:ring-2 focus:ring-blue-500 outline-none resize-none font-medium text-gray-700" rows={3} placeholder="Meeting context..."></textarea>
              </div>
              <div className="pt-4 flex gap-4">
                <button type="button" onClick={() => { setShowBookingModal(false); setIsRecurringChecked(false); setBookingError(null); }} className="flex-1 py-4 text-gray-500 bg-gray-100 rounded-2xl font-bold transition-all hover:bg-gray-200">Discard</button>
                <button type="submit" className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-xl shadow-blue-100 transition-all hover:bg-blue-700">Confirm Booking</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingBooking && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h2 className="text-xl font-bold flex items-center">
                <Edit className="mr-2 text-blue-600" size={20} />
                Manage Booking Details
              </h2>
              <button onClick={() => { setEditingBooking(null); setBookingError(null); }} className="text-gray-400 hover:text-gray-600 p-2 transition-colors">
                 <XCircle size={24} />
              </button>
            </div>
            
            <form onSubmit={handleUpdateBooking} className="p-8 space-y-6">
              {bookingError && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start space-x-3">
                  <AlertTriangle size={20} className="text-red-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-600 font-medium">{bookingError}</p>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Date</label>
                <input type="date" name="date" required defaultValue={editingBooking.startTime.split('T')[0]} className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Starts</label>
                  <input type="time" name="startTime" required defaultValue={editingBooking.startTime.split('T')[1].substring(0,5)} className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Ends</label>
                  <input type="time" name="endTime" required defaultValue={editingBooking.endTime.split('T')[1].substring(0,5)} className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700" />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Agenda</label>
                <textarea name="purpose" required defaultValue={editingBooking.purpose} className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-[2rem] focus:ring-2 focus:ring-blue-500 outline-none resize-none font-medium text-gray-700" rows={3}></textarea>
              </div>
              
              <div className="pt-4 flex gap-4">
                <button type="button" onClick={() => { setEditingBooking(null); setBookingError(null); }} className="flex-1 py-4 text-gray-500 bg-gray-100 rounded-2xl font-bold transition-all hover:bg-gray-200">Discard</button>
                <button type="submit" className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-xl shadow-blue-100 transition-all hover:bg-blue-700">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingBooking && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className={`h-3 w-full ${
              viewingBooking.status === 'CANCELLED' ? 'bg-red-500' : 
              viewingBooking.status === 'BOOKED' ? 'bg-blue-600' : 'bg-emerald-500'
            }`}></div>
            <div className="p-8">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h2 className="text-2xl font-black text-gray-900 tracking-tight">Booking Details</h2>
                  <div className="flex items-center text-blue-600 font-bold mt-1">
                    <MapPin size={16} className="mr-1.5" />
                    <span className="text-sm">{store.halls.find(h => h.id === viewingBooking.hallId)?.name || 'Facility'}</span>
                  </div>
                </div>
                <button onClick={() => setViewingBooking(null)} className="text-gray-300 hover:text-gray-600 transition-colors">
                   <XCircle size={28} />
                </button>
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-3xl border border-slate-100">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-sm">
                      <UserIcon size={24} />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Requester</p>
                      <p className="font-bold text-slate-900">{viewingBooking.userName}</p>
                      <p className="text-xs text-slate-500 font-medium">{viewingBooking.department}</p>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex flex-col items-end gap-1">
                       <button onClick={() => { setViewingBooking(null); setEditingBooking(viewingBooking); }} className="text-[9px] font-bold text-blue-600 bg-white px-2 py-1 rounded-lg border border-blue-100 hover:bg-blue-50 transition-colors">Modify Details</button>
                       <button onClick={() => { setViewingBooking(null); setReleaseModal(viewingBooking.id); }} className="text-[9px] font-bold text-emerald-600 bg-white px-2 py-1 rounded-lg border border-emerald-100 hover:bg-emerald-50 transition-colors">Early Release</button>
                       <button onClick={() => { setViewingBooking(null); setCancelModal({id: viewingBooking.id}); }} className="text-[9px] font-bold text-red-600 bg-white px-2 py-1 rounded-lg border border-red-100 hover:bg-red-50 transition-colors">Cancel Node</button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 rounded-3xl border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Date</p>
                    <div className="flex items-center text-slate-900 font-bold">
                      <Calendar size={14} className="mr-2 text-indigo-500" />
                      <span className="text-sm">{new Date(viewingBooking.startTime).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-3xl border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Time</p>
                    <div className="flex items-center text-slate-900 font-bold">
                      <Clock size={14} className="mr-2 text-emerald-500" />
                      <span className="text-sm">
                        {new Date(viewingBooking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Purpose</p>
                  <p className="text-sm text-slate-700 leading-relaxed font-medium">
                    {viewingBooking.purpose}
                  </p>
                </div>
              </div>

              <div className="mt-8">
                <button 
                  onClick={() => setViewingBooking(null)}
                  className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-slate-800 transition-all"
                >
                  Close Pane
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {cancelModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 animate-in zoom-in-95">
            <h3 className="text-xl font-bold text-gray-900 mb-2 flex items-center">
              <AlertCircle className="text-red-500 mr-2" /> Revoke Booking?
            </h3>
            
            <p className="text-gray-500 text-sm mb-6 font-medium">Provide a reason to notify the department.</p>

            <textarea 
              id="cancelReasonInput" 
              className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-red-500 mb-6 h-28 text-sm outline-none font-medium" 
              placeholder="Reason for cancellation..."
              required
            ></textarea>

            <div className="flex gap-4">
              <button onClick={() => setCancelModal(null)} className="flex-1 py-3.5 bg-gray-100 text-gray-500 rounded-2xl font-bold">Go Back</button>
              <button 
                onClick={() => {
                  const reason = (document.getElementById('cancelReasonInput') as HTMLTextAreaElement).value;
                  if (reason.trim()) performCancellation(reason);
                }} 
                className="flex-1 py-3.5 bg-red-600 text-white rounded-2xl font-bold shadow-lg shadow-red-100 hover:bg-red-700 active:scale-95 transition-all"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {releaseModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 animate-in zoom-in-95 text-center">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={32} />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Conclude Early?</h3>
            <p className="text-gray-500 text-sm mb-8 font-medium">This releases the room for other colleagues. Proceed?</p>
            
            <div className="flex gap-4">
              <button onClick={() => setReleaseModal(null)} className="flex-1 py-3.5 bg-gray-100 text-gray-500 rounded-2xl font-bold">No</button>
              <button 
                onClick={() => releaseHallEarly(releaseModal)}
                className="flex-1 py-3.5 bg-emerald-600 text-white rounded-2xl font-bold shadow-lg shadow-emerald-100 hover:bg-emerald-700 active:scale-95 transition-all"
              >
                Yes, Finish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Halls;