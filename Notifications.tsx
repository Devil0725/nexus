import React, { useState, useMemo } from 'react';
import { User, AppNotification } from '../types';
import { getStore, saveStore } from '../store';
import { 
  Mail, 
  MailOpen, 
  Trash2, 
  CheckCheck, 
  Clock, 
  Search, 
  Inbox, 
  Star,
  ChevronRight,
  Info,
  Calendar,
  Ticket,
  ArrowLeft,
  Circle,
  MoreVertical,
  X,
  ExternalLink,
  CalendarDays
} from 'lucide-react';

interface NotificationsProps {
  user: User;
  triggerRefresh: () => void;
  setActiveTab?: (tab: string) => void;
}

const Notifications: React.FC<NotificationsProps> = ({ user, triggerRefresh, setActiveTab }) => {
  const store = getStore();
  const [search, setSearch] = useState('');
  const [selectedNotificationId, setSelectedNotificationId] = useState<string | null>(null);
  const [isMobileListVisible, setIsMobileListVisible] = useState(true);

  const notifications = useMemo(() => {
    return store.notifications
      .filter(n => n.userId === user.id)
      .filter(n => 
        n.subject.toLowerCase().includes(search.toLowerCase()) || 
        n.message.toLowerCase().includes(search.toLowerCase())
      );
  }, [store.notifications, user.id, search]);

  const selectedNotification = useMemo(() => {
    return notifications.find(n => n.id === selectedNotificationId);
  }, [notifications, selectedNotificationId]);

  const handleMarkAsRead = (id: string) => {
    const data = getStore();
    const notification = data.notifications.find(n => n.id === id);
    if (notification && !notification.isRead) {
      notification.isRead = true;
      saveStore(data);
      triggerRefresh();
    }
    setSelectedNotificationId(id);
    setIsMobileListVisible(false);
  };

  const handleMarkAllRead = () => {
    const data = getStore();
    data.notifications = data.notifications.map(n => 
      n.userId === user.id ? { ...n, isRead: true } : n
    );
    saveStore(data);
    triggerRefresh();
  };

  const handleDelete = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const data = getStore();
    data.notifications = data.notifications.filter(n => n.id !== id);
    saveStore(data);
    if (selectedNotificationId === id) setSelectedNotificationId(null);
    triggerRefresh();
  };

  const handleDeleteAllRead = () => {
    if (!window.confirm("Delete all read notifications?")) return;
    const data = getStore();
    data.notifications = data.notifications.filter(n => !(n.userId === user.id && n.isRead));
    saveStore(data);
    if (selectedNotification?.isRead) setSelectedNotificationId(null);
    triggerRefresh();
  };

  const getIcon = (subject: string) => {
    const sub = subject.toLowerCase();
    if (sub.includes('ticket')) return <Ticket size={18} className="text-blue-500" />;
    if (sub.includes('booking') || sub.includes('hall')) return <Calendar size={18} className="text-emerald-500" />;
    if (sub.includes('appointment') || sub.includes('ceo')) return <CalendarDays size={18} className="text-amber-500" />;
    return <Info size={18} className="text-indigo-500" />;
  };

  const getActionTarget = (subject: string) => {
    const sub = subject.toLowerCase();
    if (sub.includes('ticket')) return 'tickets';
    if (sub.includes('booking') || sub.includes('hall')) return 'halls';
    if (sub.includes('appointment') || sub.includes('ceo')) return 'ceo-appointments';
    return null;
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Official Inbox</h1>
          <p className="text-gray-500">Official system notifications and workflow alerts</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleDeleteAllRead}
            className="hidden sm:flex items-center space-x-2 px-4 py-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl text-sm font-bold transition-all"
          >
            <Trash2 size={18} />
            <span>Clear Read</span>
          </button>
          <button 
            onClick={handleMarkAllRead}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
          >
            <CheckCheck size={18} />
            <span>Mark all read</span>
          </button>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-3xl shadow-sm border border-gray-100 flex overflow-hidden min-h-0">
        {/* Inbox List */}
        <div className={`${isMobileListVisible ? 'w-full' : 'hidden'} md:flex md:w-[400px] flex-col border-r border-gray-100 shrink-0 min-h-0`}>
          <div className="p-4 border-b border-gray-50 bg-gray-50/30">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input 
                type="text" 
                placeholder="Search messages..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-hide">
            {notifications.length > 0 ? (
              notifications.map((n) => (
                <div 
                  key={n.id}
                  onClick={() => handleMarkAsRead(n.id)}
                  className={`p-4 border-b last:border-b-0 cursor-pointer transition-all hover:bg-gray-50 relative group ${
                    selectedNotificationId === n.id ? 'bg-blue-50/60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between mb-1">
                    <div className="flex items-center space-x-2 flex-1 min-w-0">
                      {!n.isRead && (
                        <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0 shadow-[0_0_8px_rgba(59,130,246,0.6)]"></div>
                      )}
                      <span className={`text-sm truncate ${!n.isRead ? 'font-bold text-gray-900' : 'text-gray-600'}`}>
                        {n.subject}
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-400 font-medium whitespace-nowrap ml-2">
                      {new Date(n.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pr-4">
                    <p className={`text-xs line-clamp-1 truncate ${!n.isRead ? 'text-gray-700 font-medium' : 'text-gray-400'}`}>
                      {n.message}
                    </p>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={(e) => handleDelete(n.id, e)} className="p-1.5 text-gray-300 hover:text-red-500">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-12 text-center text-gray-400">
                <Inbox size={48} className="mx-auto mb-4 opacity-10" />
                <p className="font-medium text-sm">No messages found</p>
              </div>
            )}
          </div>
        </div>

        {/* Reading Pane */}
        <div className={`${!isMobileListVisible ? 'flex' : 'hidden'} md:flex flex-1 flex-col bg-white min-h-0`}>
          {selectedNotification ? (
            <div className="flex flex-col h-full animate-in fade-in slide-in-from-right-4 duration-300">
              {/* Header for Mobile Back button */}
              <div className="md:hidden flex items-center p-4 border-b border-gray-100 bg-gray-50/50">
                <button onClick={() => setIsMobileListVisible(true)} className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                  <ArrowLeft size={18} />
                  Back to List
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                <div className="p-6 md:p-10">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
                    <div className="flex items-center space-x-5">
                      <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center border border-blue-100 shadow-sm">
                        {getIcon(selectedNotification.subject)}
                      </div>
                      <div>
                        <h2 className="text-2xl font-black text-gray-900 leading-tight">{selectedNotification.subject}</h2>
                        <div className="flex items-center gap-3 mt-1.5">
                          <span className="flex items-center text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                            <Clock size={12} className="mr-1" />
                            {new Date(selectedNotification.timestamp).toLocaleString()}
                          </span>
                          <span className="w-1 h-1 rounded-full bg-gray-300"></span>
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold uppercase tracking-tighter">System Generated</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 self-end sm:self-center">
                      <button className="p-2.5 text-gray-400 hover:bg-gray-100 rounded-xl transition-colors border border-transparent hover:border-gray-200"><Star size={20}/></button>
                      <button onClick={() => handleDelete(selectedNotification.id)} className="p-2.5 text-gray-400 hover:bg-red-50 hover:text-red-600 rounded-xl transition-colors border border-transparent hover:border-red-100"><Trash2 size={20}/></button>
                    </div>
                  </div>

                  <div className="flex flex-col space-y-2 text-sm text-gray-500 mb-10 p-5 bg-gray-50/50 rounded-2xl border border-gray-100">
                     <div className="flex items-center gap-2">
                       <span className="w-16 font-bold text-gray-400 text-[10px] uppercase">From:</span>
                       <span className="font-semibold text-gray-700">Nexus Hub Automation <span className="text-gray-400">&lt;noreply@nexus-portal.com&gt;</span></span>
                     </div>
                     <div className="flex items-center gap-2">
                       <span className="w-16 font-bold text-gray-400 text-[10px] uppercase">To:</span>
                       <span className="font-semibold text-gray-700">{user.name} <span className="text-gray-400">&lt;{user.email}&gt;</span></span>
                     </div>
                  </div>

                  <div className="prose prose-slate max-w-none mb-10">
                    <div className="text-gray-800 leading-relaxed whitespace-pre-wrap text-base font-medium">
                      {selectedNotification.message}
                    </div>
                  </div>

                  {setActiveTab && getActionTarget(selectedNotification.subject) && (
                    <div className="mt-8 flex justify-start">
                       <button 
                         onClick={() => setActiveTab(getActionTarget(selectedNotification.subject)!)}
                         className="flex items-center gap-3 px-8 py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl hover:bg-slate-800 transition-all active:scale-95"
                       >
                         <ExternalLink size={18} />
                         Navigate to Action Desk
                       </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6 md:p-10 border-t border-gray-50 bg-gray-50/30">
                 <div className="bg-white rounded-2xl p-6 border border-gray-200 border-dashed max-w-2xl">
                   <div className="flex items-center gap-2 mb-3">
                     <Info size={14} className="text-blue-500" />
                     <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Confidential Information</p>
                   </div>
                   <p className="text-xs text-gray-500 leading-relaxed italic">
                     This is an automated workflow notification from the Nexus Enterprise Resource Hub. 
                     The contents of this message may be confidential and intended solely for the recipient. 
                     If you have received this in error, please notify the IT department and delete this record.
                     For further action, please navigate to the relevant module (Tickets/Halls) in your dashboard.
                   </p>
                 </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-300 p-8 text-center">
              <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mb-6">
                <MailOpen size={48} className="opacity-10" />
              </div>
              <h3 className="text-lg font-bold text-gray-400">Your Reading Pane</h3>
              <p className="text-sm max-w-xs mt-1">Select a message from the list to view its contents and full details.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Notifications;