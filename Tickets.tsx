import React, { useState, useMemo, useRef } from 'react';
import { User, Ticket, TicketCategory, TicketStatus, Role } from '../types';
import { getStore, saveStore, sendNotification, addAuditLog, bulkUploadTickets } from '../store';
import { 
  Plus, Search, Tag, Clock, ChevronLeft, AlertCircle, 
  MessageSquare, Info, ShieldCheck, Cpu, Database,
  UserPlus, X, Check, RotateCcw, UserCircle, Calendar, 
  AlertTriangle, Send, UserSquare2, ChevronRight, 
  TrendingUp, ArrowUp, FileDown, FileUp, AlertOctagon
} from 'lucide-react';

interface TicketsProps {
  user: User;
  triggerRefresh: () => void;
}

const Tickets: React.FC<TicketsProps> = ({ user, triggerRefresh }) => {
  const store = getStore();
  const [showNewModal, setShowNewModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  
  const [formCategory, setFormCategory] = useState<TicketCategory>('HARDWARE');
  const [requesterId, setRequesterId] = useState<string>(user.id);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAdmin = user.role === 'ADMIN' || user.role === 'HR';

  const handleExport = () => {
    if (filteredTickets.length === 0) return;
    const headers = "id,title,category,priority,status,userId,createdAt,updatedAt\n";
    const rows = filteredTickets.map(t => `"${t.id}","${t.title}","${t.category}","${t.priority}","${t.status}","${t.userId}","${t.createdAt}","${t.updatedAt}"`).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexus_tickets_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const rows = text.split('\n').filter(r => r.trim() !== '');
      const newTickets: Ticket[] = rows.slice(1).map(row => {
        const v = row.split(',').map(s => s.trim().replace(/"/g, ''));
        return {
          id: v[0] || `TIC-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
          title: v[1],
          description: "Bulk imported record",
          category: (v[2] as any) || 'OTHER',
          priority: (v[3] as any) || 'LOW',
          status: (v[4] as any) || 'OPEN',
          userId: v[5] || user.id,
          assignedTo: 'SUPPORT_IT',
          createdAt: v[6] || new Date().toISOString(),
          updatedAt: v[7] || new Date().toISOString(),
          comments: []
        };
      });
      bulkUploadTickets(newTickets);
      addAuditLog(user, 'BULK_TICKET_IMPORT', `Imported ${newTickets.length} tickets.`);
      triggerRefresh();
    };
    reader.readAsText(file);
  };

  const getAutoAssignment = (category: TicketCategory): 'SUPPORT_IT' | 'SUPPORT_EDP' => {
    switch (category) {
      case 'HARDWARE': return 'SUPPORT_IT';
      case 'SAP': return 'SUPPORT_EDP';
      default: return 'SUPPORT_IT';
    }
  };

  const assignmentPreview = useMemo(() => {
    const role = getAutoAssignment(formCategory);
    return {
      role,
      label: role === 'SUPPORT_IT' ? 'IT Support Team' : 'EDP Specialist Team',
      icon: role === 'SUPPORT_IT' ? Cpu : Database,
      color: role === 'SUPPORT_IT' ? 'text-blue-600 bg-blue-50 border-blue-100' : 'text-purple-600 bg-purple-50 border-purple-100'
    };
  }, [formCategory]);

  const filteredTickets = useMemo(() => {
    let list = store.tickets;
    if (user.role === 'ADMIN') { /* See all */ }
    else if (user.role === 'SUPPORT_IT') list = list.filter(t => t.assignedTo === 'SUPPORT_IT' || t.userId === user.id);
    else if (user.role === 'SUPPORT_EDP') list = list.filter(t => t.assignedTo === 'SUPPORT_EDP' || t.userId === user.id);
    else list = list.filter(t => t.userId === user.id);
    
    return list.filter(t => 
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.id.toLowerCase().includes(search.toLowerCase())
    ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [store.tickets, user, search]);

  const allUsers = store.users;
  const isStaff = ['ADMIN', 'SUPPORT_IT', 'SUPPORT_EDP'].includes(user.role);

  const handleCreateTicket = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const category = formData.get('category') as TicketCategory;
    const assignedRole = getAutoAssignment(category);
    const newTicket: Ticket = {
      id: `TIC-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      title: formData.get('title') as string,
      description: formData.get('description') as string,
      category: category,
      priority: formData.get('priority') as any,
      status: 'OPEN',
      userId: requesterId,
      assignedTo: assignedRole,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      comments: []
    };
    store.tickets.push(newTicket);
    addAuditLog(user, 'CREATE_TICKET', `Ticket: ${newTicket.id} - Priority: ${newTicket.priority}`);
    saveStore(store);
    setShowNewModal(false);
    triggerRefresh();
  };

  const updateTicketStatus = (id: string, newStatus: TicketStatus) => {
    const data = getStore();
    const ticket = data.tickets.find(t => t.id === id);
    if (ticket) {
      ticket.status = newStatus;
      ticket.updatedAt = new Date().toISOString();
      saveStore(data);
      setSelectedTicket({ ...ticket });
      triggerRefresh();
    }
  };

  const addComment = (text: string) => {
    if (!selectedTicket || !text.trim()) return;
    const data = getStore();
    const ticket = data.tickets.find(t => t.id === selectedTicket.id);
    if (ticket) {
      ticket.comments.push({ id: Math.random().toString(36).substr(2, 9), userId: user.id, userName: user.name, text, timestamp: new Date().toISOString() });
      ticket.updatedAt = new Date().toISOString();
      saveStore(data);
      setSelectedTicket({ ...ticket });
      triggerRefresh();
    }
  };

  return (
    <div className="space-y-6 h-full flex flex-col animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Support Desk</h1>
          <p className="text-gray-500 font-medium">Enterprise IT & ERP resolution portal</p>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <>
              <button onClick={handleExport} className="p-3 bg-white border border-gray-200 text-gray-600 rounded-2xl hover:bg-gray-50 transition-all shadow-sm" title="Export to CSV"><FileDown size={20} /></button>
              <button onClick={() => fileInputRef.current?.click()} className="p-3 bg-white border border-gray-200 text-gray-600 rounded-2xl hover:bg-gray-50 transition-all shadow-sm" title="Import from CSV"><FileUp size={20} /></button>
              <input type="file" ref={fileInputRef} onChange={handleImport} accept=".csv" className="hidden" />
            </>
          )}
          <button onClick={() => setShowNewModal(true)} className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all active:scale-95">
            <Plus size={20} /> Create Ticket
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-0">
        <div className={`flex-1 flex flex-col space-y-4 min-w-0 ${selectedTicket ? 'hidden lg:flex' : 'flex'}`}>
          <div className="relative shrink-0">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input type="text" placeholder="Filter by ID or Subject..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-12 pr-4 py-3.5 bg-white border border-gray-200 rounded-2xl shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"/>
          </div>
          <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-hide">
            {filteredTickets.map((ticket) => (
              <div key={ticket.id} onClick={() => setSelectedTicket(ticket)} className={`group p-5 bg-white rounded-[2rem] border transition-all cursor-pointer hover:shadow-xl hover:translate-y-[-2px] ${selectedTicket?.id === ticket.id ? 'border-blue-500 ring-2 ring-blue-50 bg-blue-50/10' : 'border-gray-100'}`}>
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-1 rounded-lg uppercase">{ticket.id}</span>
                    <span className={`text-[10px] font-black px-2 py-1 rounded-lg uppercase flex items-center gap-1 ${ticket.priority === 'HIGH' ? 'bg-red-50 text-red-600' : ticket.priority === 'MEDIUM' ? 'bg-amber-50 text-amber-600' : 'bg-gray-50 text-gray-500'}`}>{ticket.priority}</span>
                  </div>
                  <span className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest ${ticket.status === 'OPEN' ? 'bg-blue-100 text-blue-700' : ticket.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{ticket.status.replace('_', ' ')}</span>
                </div>
                <h3 className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2">{ticket.title}</h3>
              </div>
            ))}
          </div>
        </div>

        {selectedTicket && (
          <div className="w-full lg:w-[500px] bg-white rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col min-h-0 animate-in slide-in-from-right-4 duration-300">
            <div className="p-6 border-b border-gray-50 shrink-0">
              <div className="flex items-center justify-between mb-4">
                <button onClick={() => setSelectedTicket(null)} className="lg:hidden flex items-center gap-2 text-blue-600 font-bold text-sm"><ChevronLeft size={20} /> Back</button>
                <button onClick={() => setSelectedTicket(null)} className="hidden lg:block text-gray-300 hover:text-gray-500 transition-colors"><X size={20}/></button>
              </div>
              <h2 className="text-xl font-black text-gray-900 leading-tight mb-6">{selectedTicket.title}</h2>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-hide">
              <div className="bg-slate-50/50 p-5 rounded-3xl border border-dashed border-slate-200">
                <p className="text-sm text-slate-600 leading-relaxed font-medium">{selectedTicket.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(user.role === 'ADMIN' || user.role === selectedTicket.assignedTo) && (
                  <>
                    {selectedTicket.status === 'OPEN' && <button onClick={() => updateTicketStatus(selectedTicket.id, 'IN_PROGRESS')} className="bg-amber-100 text-amber-700 py-3 rounded-2xl font-bold text-sm hover:bg-amber-200 transition-all flex items-center justify-center gap-2"><Clock size={16}/> Claim Case</button>}
                    {(selectedTicket.status === 'IN_PROGRESS' || selectedTicket.status === 'OPEN') && <button onClick={() => updateTicketStatus(selectedTicket.id, 'RESOLVED')} className="bg-emerald-100 text-emerald-700 py-3 rounded-2xl font-bold text-sm hover:bg-emerald-200 transition-all flex items-center justify-center gap-2"><Check size={16}/> Resolve</button>}
                  </>
                )}
              </div>
            </div>
            <div className="p-6 border-t border-gray-50 bg-gray-50/30 shrink-0">
               <div className="relative">
                  <textarea placeholder="Provide additional details..." className="w-full pl-5 pr-14 py-4 bg-white border border-gray-200 rounded-[2rem] text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500 resize-none shadow-sm transition-all h-24" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const target = e.target as HTMLTextAreaElement; if (target.value.trim()) { addComment(target.value); target.value = ''; } } }}></textarea>
                  <button className="absolute right-3 bottom-3 p-3 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-all shadow-lg active:scale-90"><Send size={18} /></button>
               </div>
            </div>
          </div>
        )}
      </div>

      {showNewModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 shrink-0">
              <div className="flex items-center gap-4">
                 <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-100"><Cpu size={24} /></div>
                 <div><h2 className="text-xl font-black text-gray-900 tracking-tight leading-none">New Support Ticket</h2><p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1.5">Enterprise Triage Active</p></div>
              </div>
              <button onClick={() => setShowNewModal(false)} className="text-slate-400 p-2"><X size={24} /></button>
            </div>
            <form onSubmit={handleCreateTicket} className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Issue Subject</label>
                <input required name="title" className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700" placeholder="Summary..." />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Department Route</label>
                  <div className="relative">
                    <select name="category" value={formCategory} onChange={(e) => setFormCategory(e.target.value as TicketCategory)} className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700 appearance-none shadow-sm">
                      <option value="HARDWARE">Hardware Support</option>
                      <option value="SAP">SAP / ERP Query</option>
                      <option value="SOFTWARE">Software Deployment</option>
                      <option value="NETWORK">Network Infrastructure</option>
                      <option value="OTHER">Other Technical Issue</option>
                    </select>
                    <ChevronRight size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 rotate-90 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Criticality Level</label>
                  <div className="relative">
                    <select name="priority" defaultValue="LOW" className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-700 appearance-none shadow-sm">
                      <option value="LOW">Low - General Inquiry</option>
                      <option value="MEDIUM">Medium - Non-Blocking Issue</option>
                      <option value="HIGH">High - Critical Blocker</option>
                    </select>
                    <AlertOctagon size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Investigation Details</label>
                <textarea required name="description" rows={4} className="w-full px-6 py-5 bg-gray-50 border border-gray-100 rounded-3xl focus:ring-2 focus:ring-blue-500 outline-none resize-none font-medium text-gray-700 leading-relaxed shadow-sm" placeholder="Provide as much detail as possible to speed up resolution..."></textarea>
              </div>

              <div className="pt-4 flex gap-4 sticky bottom-0 bg-white/50 backdrop-blur-md">
                <button type="button" onClick={() => setShowNewModal(false)} className="flex-1 py-4 text-gray-500 bg-gray-100 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-gray-200 transition-colors">Discard</button>
                <button type="submit" className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all active:scale-[0.98]">Initialize Ticket</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Tickets;