import React, { useState, useRef } from 'react';
import { User } from '../types';
import { getStore, saveStore } from '../store';
import { UserCircle, Mail, Briefcase, Calendar, Activity, ShieldCheck, Hash, Camera, Upload, Trash2 } from 'lucide-react';

interface UserProfileProps {
  user: User;
  onUpdate: (user: User) => void;
}

const UserProfile: React.FC<UserProfileProps> = ({ user, onUpdate }) => {
  const storeData = getStore();
  const [tempPhoto, setTempPhoto] = useState<string | null>(user.profilePhoto || null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const store = getStore();
    const dbUser = store.users.find(u => u.id === user.id);
    
    if (dbUser) {
      dbUser.name = formData.get('name') as string;
      dbUser.department = formData.get('department') as string;
      dbUser.designation = formData.get('designation') as string;
      dbUser.profilePhoto = tempPhoto || undefined;
      saveStore(store);
      onUpdate({ ...dbUser });
      alert('Profile updated successfully!');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        alert("Image size must be less than 1MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-8 animate-in fade-in duration-500">
      <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
        <div className="h-40 bg-gradient-to-r from-blue-600 to-indigo-700 relative">
          <div className="absolute -bottom-16 left-8 p-1.5 bg-white rounded-[2.5rem] shadow-lg">
            <div className="relative group w-32 h-32 rounded-[2rem] bg-blue-100 flex items-center justify-center text-4xl font-bold text-blue-600 border-4 border-white overflow-hidden">
              {tempPhoto ? (
                <img src={tempPhoto} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                user.name.charAt(0).toUpperCase()
              )}
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white"
                title="Change Photo"
              >
                <Camera size={24} />
              </button>
            </div>
          </div>
          <div className="absolute bottom-4 right-8 flex gap-2">
             <button 
               onClick={() => fileInputRef.current?.click()}
               className="bg-white/20 backdrop-blur-md text-white px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-white/30 transition-all flex items-center gap-2 border border-white/20"
             >
               <Upload size={14}/> Upload Avatar
             </button>
             {tempPhoto && (
               <button 
                 onClick={() => setTempPhoto(null)}
                 className="bg-red-500/80 backdrop-blur-md text-white p-2 rounded-xl hover:bg-red-600 transition-all border border-red-400/20"
               >
                 <Trash2 size={14}/>
               </button>
             )}
          </div>
        </div>
        
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          accept="image/*" 
          className="hidden" 
        />

        <div className="pt-20 pb-8 px-8">
          <div className="flex justify-between items-start mb-8 border-b border-gray-50 pb-6">
            <div>
              <h2 className="text-2xl font-black text-gray-900 tracking-tight">{user.name}</h2>
              <p className="text-gray-500 font-bold text-xs uppercase tracking-widest mt-1">Official ID: {user.employeeCode}</p>
            </div>
            <div className="bg-blue-50 text-blue-700 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border border-blue-100">
              {user.role} Authorization
            </div>
          </div>

          <form onSubmit={handleUpdate} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1 flex items-center gap-1.5">
                  <UserCircle size={12} className="text-blue-500" /> Identity Name
                </label>
                <input 
                  name="name" 
                  defaultValue={user.name} 
                  required
                  className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 transition-all font-bold text-gray-800 outline-none shadow-sm" 
                />
              </div>

              <div className="space-y-1.5 opacity-60">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1 flex items-center gap-1.5">
                  <Mail size={12} /> Contact Email
                </label>
                <input 
                  disabled 
                  value={user.email} 
                  className="w-full px-5 py-4 bg-gray-100 border border-gray-200 rounded-2xl font-bold text-gray-400 cursor-not-allowed" 
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1 flex items-center gap-1.5">
                  <Briefcase size={12} className="text-indigo-500" /> Functional Designation
                </label>
                <select 
                  name="designation" 
                  defaultValue={user.designation} 
                  required
                  className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 transition-all font-bold text-gray-800 outline-none appearance-none" 
                >
                  {storeData.designations.map(des => (
                    <option key={des} value={des}>{des}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1 flex items-center gap-1.5">
                  <ShieldCheck size={12} className="text-emerald-500" /> Operational Department
                </label>
                <select 
                  name="department" 
                  defaultValue={user.department}
                  className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 transition-all font-bold text-gray-800 outline-none appearance-none"
                >
                  {storeData.departments.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 opacity-60">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1 flex items-center gap-1.5">
                  <Calendar size={12} /> Tenure Start
                </label>
                <input 
                  disabled 
                  value={new Date(user.createdAt).toLocaleDateString([], {month:'long', day:'numeric', year:'numeric'})} 
                  className="w-full px-5 py-4 bg-gray-100 border border-gray-200 rounded-2xl font-bold text-gray-400 cursor-not-allowed" 
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1 flex items-center gap-1.5">
                  <Activity size={12} className="text-purple-500" /> Ecosystem State
                </label>
                <div className="flex items-center w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl font-black uppercase text-[10px] tracking-widest">
                  <span className={`w-2.5 h-2.5 rounded-full mr-2 shadow-sm ${user.status === 'ACTIVE' ? 'bg-emerald-500 shadow-emerald-200 animate-pulse' : 'bg-red-500 shadow-red-200'}`}></span>
                  <span className={user.status === 'ACTIVE' ? 'text-emerald-700' : 'text-red-700'}>{user.status} AUTHORIZED</span>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <button 
                type="submit" 
                className="w-full bg-slate-900 text-white py-5 rounded-3xl font-black uppercase text-xs tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 active:scale-[0.98]"
              >
                Persist Profile Updates
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;