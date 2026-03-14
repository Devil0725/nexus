import React, { useState, useEffect, useMemo } from 'react';
import { User, Role } from './types';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import Tickets from './components/Tickets';
import Halls from './components/Halls';
import Travel from './components/Travel';
import GatePassModule from './components/GatePassModule';
import CeoAppointments from './components/CeoAppointments';
import AdminPanel from './components/AdminPanel';
import UserProfile from './components/UserProfile';
import Notifications from './components/Notifications';
import Login from './components/Login';
import { getStore } from './store';
import { 
  LayoutDashboard, 
  Ticket, 
  Building2, 
  Plane, 
  ShieldAlert, 
  UserCircle,
  Mail,
  ShieldCheck,
  CalendarDays
} from 'lucide-react';

export interface MenuItem {
  id: string;
  label: string;
  icon: any;
  badge?: number;
}

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem('nexus_auth_user');
    if (savedUser) {
      setCurrentUser(JSON.parse(savedUser));
    }
    const savedTheme = localStorage.getItem('nexus_theme');
    if (savedTheme === 'dark') setIsDarkMode(true);
  }, []);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('nexus_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('nexus_theme', 'light');
    }
  }, [isDarkMode]);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem('nexus_auth_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('nexus_auth_user');
  };

  const triggerRefresh = () => setRefreshTrigger(prev => prev + 1);

  // Dynamically calculate navigation items based on role
  const menuItems = useMemo<MenuItem[]>(() => {
    if (!currentUser) return [];
    const store = getStore();
    const unreadCount = store.notifications.filter(n => n.userId === currentUser.id && !n.isRead).length;

    const items: MenuItem[] = [];

    if (currentUser.role === 'SECURITY') {
      return [
        { id: 'gatepass', label: 'Gate Pass', icon: ShieldCheck },
        { id: 'notifications', label: 'Inbox', icon: Mail, badge: unreadCount },
        { id: 'profile', label: 'My Profile', icon: UserCircle },
      ];
    }

    // Standard items
    items.push(
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'tickets', label: 'IT Tickets', icon: Ticket },
      { id: 'halls', label: 'Hall Booking', icon: Building2 },
      { id: 'travel', label: 'Travel Desk', icon: Plane },
      { id: 'gatepass', label: 'Gate Pass', icon: ShieldCheck },
    );

    // Conditional CEO Access
    if (currentUser.role === 'CEO' || currentUser.role === 'ADMIN' || currentUser.role === 'HR' || currentUser.hasCeoBookingAccess) {
      items.push({ id: 'ceo-appointments', label: 'CEO Connect', icon: CalendarDays });
    }

    items.push(
      { id: 'notifications', label: 'Inbox', icon: Mail, badge: unreadCount },
      { id: 'profile', label: 'My Profile', icon: UserCircle }
    );

    // Admin/HR specific
    if (currentUser.role === 'ADMIN' || currentUser.role === 'HR') {
      items.push({ id: 'admin', label: 'Admin Panel', icon: ShieldAlert });
    }

    return items;
  }, [currentUser, refreshTrigger]);

  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard user={currentUser} key={refreshTrigger} />;
      case 'tickets':
        return <Tickets user={currentUser} triggerRefresh={triggerRefresh} />;
      case 'halls':
        return <Halls user={currentUser} triggerRefresh={triggerRefresh} />;
      case 'travel':
        return <Travel user={currentUser} triggerRefresh={triggerRefresh} />;
      case 'gatepass':
        return <GatePassModule user={currentUser} triggerRefresh={triggerRefresh} />;
      case 'ceo-appointments':
        return <CeoAppointments user={currentUser} triggerRefresh={triggerRefresh} />;
      case 'notifications':
        return <Notifications user={currentUser} triggerRefresh={triggerRefresh} setActiveTab={setActiveTab} />;
      case 'admin':
        return (currentUser.role === 'ADMIN' || currentUser.role === 'HR') ? (
          <AdminPanel user={currentUser} triggerRefresh={triggerRefresh} />
        ) : (
          <div className="p-8 text-center text-red-500 font-semibold">Access Denied</div>
        );
      case 'profile':
        return <UserProfile user={currentUser} onUpdate={(u) => {
          setCurrentUser(u);
          localStorage.setItem('nexus_auth_user', JSON.stringify(u));
        }} />;
      default:
        return <Dashboard user={currentUser} />;
    }
  };

  return (
    <div className={`flex h-screen overflow-hidden ${isDarkMode ? 'dark bg-slate-950' : 'bg-gray-50'}`}>
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        menuItems={menuItems} 
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          user={currentUser} 
          onLogout={handleLogout} 
          isDarkMode={isDarkMode} 
          onToggleTheme={() => setIsDarkMode(!isDarkMode)} 
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 dark:text-slate-100">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default App;