import React, { useMemo, useState } from 'react';
import { User, Ticket, HallBooking, Hall, TravelRequest } from '../types';
import { getStore } from '../store';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell, 
  PieChart, 
  Pie,
  LineChart,
  Line,
  Legend
} from 'recharts';
import { 
  Ticket as TicketIcon, 
  Building2, 
  Clock, 
  CheckCircle2, 
  TrendingUp,
  Download,
  Filter,
  Users as UsersIcon,
  BarChart3,
  Award,
  Calendar,
  ArrowRight,
  MapPin,
  ClipboardCheck,
  Zap,
  ChevronRight
} from 'lucide-react';

interface DashboardProps {
  user: User;
}

const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const store = getStore();
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [capacityFilter, setCapacityFilter] = useState<string>('all');
  const [trendInterval, setTrendInterval] = useState<'weekly' | 'monthly'>('weekly');

  const filteredData = useMemo(() => {
    let bookings = store.bookings;
    
    // Date Filtering
    if (dateRange.start && dateRange.end) {
      bookings = bookings.filter(b => b.startTime >= dateRange.start && b.startTime <= dateRange.end);
    }

    // Capacity Filtering
    if (capacityFilter !== 'all') {
      const minCap = parseInt(capacityFilter);
      const eligibleHalls = store.halls.filter(h => h.capacity >= minCap).map(h => h.id);
      bookings = bookings.filter(b => eligibleHalls.includes(b.hallId));
    }

    return {
      tickets: store.tickets,
      bookings: bookings,
      halls: store.halls,
      travel: store.travelRequests
    };
  }, [store.tickets, store.bookings, store.halls, store.travelRequests, dateRange, capacityFilter]);

  // PERSONALIZED: Next upcoming event for the user
  const nextUserEvent = useMemo(() => {
    const now = new Date();
    const userBookings = store.bookings
      .filter(b => b.userId === user.id && b.status === 'BOOKED' && new Date(b.startTime) > now)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
    
    return userBookings[0] || null;
  }, [store.bookings, user.id]);

  // LOGIC: Filter travel requests that require THIS user's approval
  const pendingApprovals = useMemo(() => {
    return store.travelRequests.filter(req => {
      // If already finalized, skip
      if (req.status === 'BOOKED' || req.status === 'REJECTED' || req.status === 'CANCELLED') return false;
      
      // CEO and Admin can approve anything that's not finished
      if (user.role === 'CEO' || user.role === 'ADMIN') return true;
      
      // HOD sees their dept if at HOD stage
      if (user.role === 'HOD' && req.department === user.department && req.status === 'PENDING_HOD') return true;
      
      // HR sees HR stage
      if (user.role === 'HR' && req.status === 'PENDING_HR') return true;
      
      return false;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [store.travelRequests, user]);

  const busiestHallInfo = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredData.bookings.forEach(b => {
      counts[b.hallId] = (counts[b.hallId] || 0) + 1;
    });
    
    let maxId = '';
    let maxCount = 0;
    Object.entries(counts).forEach(([id, count]) => {
      if (count > maxCount) {
        maxCount = count;
        maxId = id;
      }
    });
    
    const hallName = store.halls.find(h => h.id === maxId)?.name || 'N/A';
    return { name: hallName, count: maxCount };
  }, [filteredData.bookings, store.halls]);

  const stats = useMemo(() => {
    const activeTickets = filteredData.tickets.filter(t => t.userId === user.id && t.status !== 'CLOSED').length;
    
    return [
      { label: 'My Active Tickets', value: activeTickets, icon: TicketIcon, color: 'text-blue-600', bg: 'bg-blue-100' },
      { label: 'Total App Bookings', value: filteredData.bookings.length, icon: Building2, color: 'text-emerald-600', bg: 'bg-emerald-100' },
      { label: 'Busiest Hall', value: busiestHallInfo.name, icon: Award, color: 'text-orange-600', bg: 'bg-orange-100' },
      { label: 'Utilization Score', value: `${Math.round((filteredData.bookings.length / (store.halls.length * 30 || 1)) * 100)}%`, icon: CheckCircle2, color: 'text-purple-600', bg: 'bg-purple-100' },
    ];
  }, [filteredData, store.halls.length, busiestHallInfo, user.id]);

  const bookingTrendData = useMemo(() => {
    const counts: Record<string, { count: number, timestamp: number }> = {};
    
    filteredData.bookings.forEach(b => {
      const date = new Date(b.startTime);
      let key = '';
      let sortKey = 0;
      
      if (trendInterval === 'monthly') {
        key = date.toLocaleString('default', { month: 'short', year: '2-digit' });
        sortKey = new Date(date.getFullYear(), date.getMonth(), 1).getTime();
      } else {
        const day = date.getDay() || 7;
        const monday = new Date(date);
        monday.setHours(-24 * (day - 1));
        key = `W/C ${monday.toLocaleDateString([], { month: 'numeric', day: 'numeric' })}`;
        sortKey = monday.getTime();
      }
      
      if (!counts[key]) {
        counts[key] = { count: 0, timestamp: sortKey };
      }
      counts[key].count++;
    });

    return Object.entries(counts)
      .map(([name, data]) => ({ name, value: data.count, timestamp: data.timestamp }))
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [filteredData.bookings, trendInterval]);

  const hallPopularityData = useMemo(() => {
    const data = store.halls.map(hall => {
      const count = filteredData.bookings.filter(b => b.hallId === hall.id).length;
      return { name: hall.name, value: count };
    });
    return data.sort((a, b) => b.value - a.value);
  }, [filteredData.bookings, store.halls]);

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899'];

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Facility & IT Dashboard</h1>
          <p className="text-gray-500">Welcome back, {user.name}. Here is your operational overview.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-white border border-gray-200 rounded-lg px-3 py-1.5 shadow-sm">
            <Filter size={16} className="text-gray-400 mr-2" />
            <input 
              type="date" 
              className="text-sm border-none focus:ring-0 p-0 outline-none text-gray-600 bg-transparent" 
              onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
            />
            <span className="mx-2 text-gray-400">to</span>
            <input 
              type="date" 
              className="text-sm border-none focus:ring-0 p-0 outline-none text-gray-600 bg-transparent" 
              onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
            />
          </div>
        </div>
      </div>

      {/* APPROVALS QUEUE (Only visible to managers/executives with pending items) */}
      {pendingApprovals.length > 0 && (
        <div className="bg-indigo-600 rounded-3xl p-6 text-white shadow-xl shadow-indigo-100 overflow-hidden relative group">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-white/10 rounded-2xl backdrop-blur-md">
                <ClipboardCheck size={24} className="text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold">Approvals Queue</h3>
                <p className="text-indigo-100 text-xs">You have <span className="font-bold underline">{pendingApprovals.length}</span> travel request{pendingApprovals.length > 1 ? 's' : ''} awaiting your authorization.</p>
              </div>
            </div>
            
            <div className="flex-1 max-w-2xl overflow-x-auto no-scrollbar flex gap-4">
              {pendingApprovals.slice(0, 3).map(req => (
                <div key={req.id} className="min-w-[200px] bg-white/10 hover:bg-white/20 transition-all rounded-2xl p-4 border border-white/10 backdrop-blur-sm cursor-pointer">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[10px] font-black text-indigo-200 uppercase tracking-widest">{req.id}</span>
                    {(user.role === 'CEO' || user.role === 'ADMIN') && req.status !== 'PENDING_CEO' && (
                      <Zap size={12} className="text-amber-300 animate-pulse" />
                    )}
                  </div>
                  <p className="text-sm font-bold truncate">{req.userName}</p>
                  <p className="text-[10px] text-indigo-100 mb-2">{req.destination}</p>
                  <span className="text-[9px] bg-white/20 px-2 py-0.5 rounded-full font-bold uppercase tracking-tighter">
                    {req.status.replace('PENDING_', '')}
                  </span>
                </div>
              ))}
              {pendingApprovals.length > 3 && (
                <div className="min-w-[60px] flex items-center justify-center bg-white/5 rounded-2xl border border-dashed border-white/20">
                  <span className="text-xs font-black">+{pendingApprovals.length - 3}</span>
                </div>
              )}
            </div>

            <button className="whitespace-nowrap bg-white text-indigo-600 px-6 py-3 rounded-2xl font-bold text-sm shadow-lg hover:shadow-indigo-900/20 transition-all active:scale-95 flex items-center gap-2">
              Action Desk
              <ChevronRight size={18} />
            </button>
          </div>
          <ClipboardCheck size={200} className="absolute -right-10 -bottom-10 text-white/5 -rotate-12 pointer-events-none" />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* PERSONAL SCHEDULE WIDGET */}
        <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col">
          <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center">
            <Calendar size={20} className="mr-2 text-blue-500" />
            My Next Appointment
          </h3>
          
          {nextUserEvent ? (
            <div className="flex-1 flex flex-col">
              <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100 mb-4">
                <div className="flex justify-between items-start mb-3">
                  <div className="px-2 py-1 bg-white rounded-lg text-[10px] font-black text-blue-600 uppercase border border-blue-100">
                    {new Date(nextUserEvent.startTime).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </div>
                  <span className="text-[10px] font-bold text-blue-400 uppercase">
                    {new Date(nextUserEvent.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <h4 className="font-bold text-gray-900 text-lg leading-tight mb-2">{nextUserEvent.purpose}</h4>
                <div className="flex items-center text-xs text-gray-500">
                  <MapPin size={14} className="mr-1.5 text-blue-400" />
                  {store.halls.find(h => h.id === nextUserEvent.hallId)?.name || 'Conference Room'}
                </div>
              </div>
              
              <div className="mt-auto p-4 bg-gray-50 rounded-xl flex items-center justify-between group cursor-pointer hover:bg-blue-50 transition-colors">
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Planning View</p>
                  <p className="text-xs font-bold text-gray-700">Check full schedule</p>
                </div>
                <ArrowRight size={18} className="text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center text-gray-300 mb-4">
                <Clock size={32} />
              </div>
              <p className="text-gray-400 text-sm font-medium">No upcoming meetings<br/>on your calendar.</p>
              <button className="mt-4 text-xs font-bold text-blue-600 hover:underline">Book a hall now</button>
            </div>
          )}
        </div>

        {/* Global Stats Cards */}
        <div className="lg:col-span-2 grid grid-cols-2 gap-6">
          {stats.map((stat, i) => (
            <div key={i} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div className={`${stat.bg} ${stat.color} p-3 rounded-xl`}>
                  <stat.icon size={24} />
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none mb-2">{stat.label}</p>
                  <p className="text-2xl font-black text-gray-900 truncate max-w-[140px]">{stat.value}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Trend Chart */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-gray-900 flex items-center">
              <TrendingUp size={20} className="mr-2 text-indigo-500" />
              Booking Volume
            </h3>
            <div className="flex bg-gray-100 p-1 rounded-lg">
              <button 
                onClick={() => setTrendInterval('weekly')}
                className={`px-3 py-1 text-[10px] font-black uppercase rounded-md transition-all ${trendInterval === 'weekly' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400'}`}
              >
                Wk
              </button>
              <button 
                onClick={() => setTrendInterval('monthly')}
                className={`px-3 py-1 text-[10px] font-black uppercase rounded-md transition-all ${trendInterval === 'monthly' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400'}`}
              >
                Mo
              </button>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={bookingTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontWeight: 'bold'}} />
                <YAxis fontSize={10} axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontWeight: 'bold'}} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                <Line type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={3} dot={{ r: 4, fill: '#6366f1' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Hall Distribution */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center">
            <Building2 size={20} className="mr-2 text-emerald-500" />
            Hall Utilization
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hallPopularityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontWeight: 'bold'}} />
                <YAxis hide />
                <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={40}>
                  {hallPopularityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;