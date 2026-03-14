
import React, { useState } from 'react';
import { User, Role } from '../types';
import { getStore, saveStore } from '../store';
import { ShieldCheck, Mail, Lock, User as UserIcon, Briefcase, Hash } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const storeData = getStore();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState(storeData.designations[0] || 'Staff');
  const [department, setDepartment] = useState(storeData.departments[0] || 'IT');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const store = getStore();

    if (isLogin) {
      const user = store.users.find(u => u.email === email);
      if (user) {
        if (user.status === 'SUSPENDED') {
          alert('Your account is suspended. Please contact admin.');
          return;
        }
        onLogin(user);
      } else {
        alert('User not found. Try john@nexus.com or admin@nexus.com');
      }
    } else {
      const existing = store.users.find(u => u.email === email);
      if (existing) {
        alert('Email already registered');
        return;
      }
      // Fix: Added missing 'isHOD' property to satisfy the User interface
      const newUser: User = {
        id: Math.random().toString(36).substr(2, 9),
        name,
        email,
        employeeCode: employeeCode || `EXT-${Math.floor(Math.random() * 9000) + 1000}`,
        department,
        designation: designation,
        role: 'USER',
        isHOD: false,
        status: 'ACTIVE',
        createdAt: new Date().toISOString()
      };
      store.users.push(newUser);
      saveStore(store);
      onLogin(newUser);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        <div className="p-8 pb-0 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 text-white shadow-xl shadow-blue-900/40 mb-6">
            <ShieldCheck size={32} />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Nexus Hub</h1>
          <p className="text-slate-500">
            {isLogin ? 'Welcome back! Please login to continue.' : 'Create your enterprise account'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-4">
          {!isLogin && (
            <>
              <div className="space-y-1">
                <label className="text-sm font-bold text-slate-700">Full Name</label>
                <div className="relative">
                  <UserIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    required
                    className="w-full pl-10 pr-4 py-2.5 border-slate-200 border rounded-xl focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="John Doe"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-bold text-slate-700">Employee Code</label>
                <div className="relative">
                  <Hash size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    required
                    className="w-full pl-10 pr-4 py-2.5 border-slate-200 border rounded-xl focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold text-blue-600"
                    value={employeeCode}
                    onChange={e => setEmployeeCode(e.target.value)}
                    placeholder="NEX-000"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-bold text-slate-700">Designation</label>
                <div className="relative">
                  <Briefcase size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select 
                    required
                    className="w-full pl-10 pr-4 py-2.5 border-slate-200 border rounded-xl focus:ring-2 focus:ring-blue-500 transition-all outline-none appearance-none"
                    value={designation}
                    onChange={e => setDesignation(e.target.value)}
                  >
                    {storeData.designations.map(des => (
                      <option key={des} value={des}>{des}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div className="space-y-1">
            <label className="text-sm font-bold text-slate-700">Work Email</label>
            <div className="relative">
              <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="email"
                required
                className="w-full pl-10 pr-4 py-2.5 border-slate-200 border rounded-xl focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@nexus.com"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-bold text-slate-700">Password</label>
            <div className="relative">
              <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="password"
                required
                className="w-full pl-10 pr-4 py-2.5 border-slate-200 border rounded-xl focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </div>

          {!isLogin && (
            <div className="space-y-1">
              <label className="text-sm font-bold text-slate-700">Department</label>
              <select 
                className="w-full px-4 py-2.5 border-slate-200 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                value={department}
                onChange={e => setDepartment(e.target.value)}
              >
                {storeData.departments.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
          )}

          <button 
            type="submit"
            className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold shadow-xl shadow-blue-200 hover:bg-blue-700 transition-all active:scale-[0.98] mt-4"
          >
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="p-8 pt-0 text-center">
          <p className="text-slate-500 text-sm">
            {isLogin ? "Don't have an account?" : "Already have an account?"}
            <button 
              onClick={() => setIsLogin(!isLogin)}
              className="ml-2 text-blue-600 font-bold hover:underline"
            >
              {isLogin ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
          {isLogin && (
            <div className="mt-4 p-3 bg-slate-50 rounded-xl text-[10px] text-slate-400 text-left">
              <p className="font-bold mb-1">Demo Access:</p>
              <p>Admin: admin@nexus.com</p>
              <p>Support: it@nexus.com, edp@nexus.com</p>
              <p>User: john@nexus.com</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
