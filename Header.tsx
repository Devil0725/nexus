import React, { useState, useMemo } from 'react';
import { User, AppNotification } from '../types';
import { getStore, saveStore } from '../store';
import { LogOut, Bell, Search, Mail, Moon, Sun, X } from 'lucide-react';

interface HeaderProps {
  user: User;
  onLogout: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
}

const Header: React.FC<HeaderProps> = ({ user, onLogout, isDarkMode, onToggleTheme }) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const store = getStore();
  
  const userNotifications = useMemo(() => 
    store.notifications.filter(n => n.userId === user.id), 
    [store.notifications, user.id]
  );

  const unreadCount = userNotifications.filter(n => !n.isRead).length;

  const markAllRead = () => {
    const data = getStore();
    data.notifications = data.notifications.map(n => 
      n.userId === user.id ? { ...n, isRead: true } : n
    );
    saveStore(data);
    setShowNotifications(false);
  };

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between px-6 shrink-0 sticky top-0 z-10 shadow-sm transition-colors">
      <div className="flex items-center space-x-4 w-1/3">
        <div className="relative group hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search tickets, bookings..." 
            className="pl-10 pr-4 py-2 bg-gray-100 dark:bg-slate-800 border-none rounded-full text-sm focus:ring-2 focus:ring-blue-500 transition-all w-64 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <button 
          onClick={onToggleTheme}
          className="p-2 text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-all"
          title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <div className="relative">
          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full relative transition-colors"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-500 text-white text-[8px] font-bold rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-slate-700 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="p-4 bg-gray-50 dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 flex justify-between items-center">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Email Notifications</h3>
                <button onClick={markAllRead} className="text-[10px] text-blue-600 dark:text-blue-400 font-bold hover:underline">Mark all read</button>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {userNotifications.length > 0 ? (
                  userNotifications.map(n => (
                    <div key={n.id} className={`p-4 border-b dark:border-slate-700 last:border-b-0 flex space-x-3 hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors ${!n.isRead ? 'bg-blue-50/30 dark:bg-blue-900/10' : ''}`}>
                      <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${!n.isRead ? 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400' : 'bg-gray-100 text-gray-400 dark:bg-slate-700 dark:text-slate-500'}`}>
                        <Mail size={14} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">{n.subject}</p>
                        <p className="text-[11px] text-gray-600 dark:text-slate-400 mt-1 line-clamp-2">{n.message}</p>
                        <p className="text-[9px] text-gray-400 dark:text-slate-500 mt-2">{new Date(n.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-gray-400 text-sm">No new notifications</div>
                )}
              </div>
            </div>
          )}
        </div>
        
        <div className="flex items-center space-x-3 border-l dark:border-slate-700 pl-4 border-gray-200">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-gray-900 dark:text-white leading-none">{user.name}</p>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 capitalize">{user.department} • {user.role.toLowerCase().replace('_', ' ')}</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold border-2 border-blue-50 dark:border-blue-800 transition-transform hover:scale-105">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <button 
            onClick={onLogout}
            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-all"
            title="Sign out"
          >
            <LogOut size={20} />
          </button>
        </div>
      </div>
      {showNotifications && (
        <div className="fixed inset-0 z-40" onClick={() => setShowNotifications(false)}></div>
      )}
    </header>
  );
};

export default Header;