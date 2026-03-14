import { User, Ticket, Hall, HallBooking, TravelRequest, AuditLog, AppNotification, GatePass, VisitorPass, CeoAppointment } from './types';

const STORAGE_KEY = 'nexus_app_data';

interface AppData {
  users: User[];
  tickets: Ticket[];
  halls: Hall[];
  bookings: HallBooking[];
  travelRequests: TravelRequest[];
  gatePasses: GatePass[];
  visitorPasses: VisitorPass[];
  ceoAppointments: CeoAppointment[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
  departments: string[];
  designations: string[];
}

const INITIAL_DATA: AppData = {
  users: [
    { id: '1', name: 'System Admin', email: 'admin@nexus.com', employeeCode: 'NEX-001', department: 'IT', role: 'ADMIN', isHOD: true, designation: 'IT Director', status: 'ACTIVE', createdAt: new Date().toISOString(), password: 'Emp@123' },
    { id: '2', name: 'IT Support Agent', email: 'it@nexus.com', employeeCode: 'NEX-002', department: 'IT', role: 'SUPPORT_IT', isHOD: false, designation: 'Support Lead', reportingTo: '1', status: 'ACTIVE', createdAt: new Date().toISOString(), password: 'Emp@123' },
    { id: '3', name: 'Security Chief', email: 'security@nexus.com', employeeCode: 'NEX-SEC', department: 'Security', role: 'SECURITY', isHOD: false, designation: 'Security Head', status: 'ACTIVE', createdAt: new Date().toISOString(), password: 'Emp@123' },
    { id: '4', name: 'John Doe', email: 'john@nexus.com', employeeCode: 'NEX-004', department: 'Sales', role: 'USER', isHOD: false, designation: 'Sales Manager', reportingTo: '5', status: 'ACTIVE', createdAt: new Date().toISOString(), password: 'Emp@123' },
    { id: '5', name: 'Sarah HOD', email: 'hod@nexus.com', employeeCode: 'NEX-005', department: 'Sales', role: 'HOD', isHOD: true, designation: 'Dept Head', reportingTo: '6', status: 'ACTIVE', createdAt: new Date().toISOString(), password: 'Emp@123' },
    { id: '6', name: 'Michael HR', email: 'hr@nexus.com', employeeCode: 'NEX-006', department: 'HR', role: 'HR', isHOD: true, designation: 'HR Manager', reportingTo: '7', status: 'ACTIVE', createdAt: new Date().toISOString(), password: 'Emp@123' },
    { id: '7', name: 'CEO Office', email: 'ceo@nexus.com', employeeCode: 'NEX-007', department: 'Management', role: 'CEO', isHOD: true, designation: 'Chief Executive', status: 'ACTIVE', createdAt: new Date().toISOString(), password: 'Emp@123' },
  ],
  tickets: [],
  halls: [
    { id: 'h1', name: 'Conference Hall A', capacity: 20, status: 'AVAILABLE' },
    { id: 'h2', name: 'Board Room 1', capacity: 10, status: 'AVAILABLE' },
    { id: 'h3', name: 'Seminar Room', capacity: 50, status: 'AVAILABLE' },
    { id: 'h4', name: 'Mini Hall', capacity: 8, status: 'AVAILABLE' },
  ],
  bookings: [],
  travelRequests: [],
  gatePasses: [
    { id: 'GP-8821', userId: '4', userName: 'John Doe', type: 'PERSONAL', returningType: 'RETURNING', expectedOut: '14:00', expectedIn: '15:30', purpose: 'Personal Errand', status: 'APPROVED', hodId: '5', createdAt: new Date().toISOString() },
    { id: 'GP-9102', userId: '2', userName: 'IT Support Agent', type: 'OFFICIAL', returningType: 'NON_RETURNING', expectedOut: '17:00', expectedIn: '18:00', purpose: 'Client Onsite Support', status: 'CHECKED_OUT', hodId: '1', actualOut: new Date().toISOString(), createdAt: new Date().toISOString() }
  ],
  visitorPasses: [
    { id: 'VP-2210', hostId: '1', hostName: 'System Admin', visitorName: 'Alice Smith', visitorCompany: 'Tech Corp', visitorEmail: 'alice@tech.com', visitorPhone: '9876543210', purpose: 'Software Demo', allowedDevices: ['Laptop'], expectedArrival: '10:00', status: 'APPROVED', checkInOtp: '4421', isMeetingEnded: false, createdAt: new Date().toISOString() },
    { id: 'VP-3341', hostId: '4', hostName: 'John Doe', visitorName: 'Bob Vendor', visitorCompany: 'Supplies Inc', visitorEmail: 'bob@supplies.com', visitorPhone: '8877665544', purpose: 'Delivery', allowedDevices: [], expectedArrival: '11:30', status: 'CHECKED_IN', actualArrival: new Date().toISOString(), checkInOtp: '1109', isMeetingEnded: false, createdAt: new Date().toISOString() }
  ],
  ceoAppointments: [],
  auditLogs: [],
  notifications: [],
  departments: ['IT', 'EDP', 'Sales', 'HR', 'Finance', 'Admin', 'Management', 'Security'],
  designations: ['IT Director', 'Support Lead', 'SAP Consultant', 'Sales Manager', 'Dept Head', 'HR Manager', 'Chief Executive', 'Security Head', 'Staff', 'Developer'],
};

export const getStore = (): AppData => {
  const raw = localStorage.getItem(STORAGE_KEY);
  let data: AppData = raw ? JSON.parse(raw) : INITIAL_DATA;
  
  const now = new Date();
  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
  
  let changed = false;
  
  data.gatePasses = data.gatePasses.map(p => {
    const creationTime = new Date(p.createdAt).getTime();
    const isExpiredCandidate = p.status === 'PENDING' || p.status === 'APPROVED';
    const isOverdue = (now.getTime() - creationTime) > TWENTY_FOUR_HOURS_MS;
    if (isExpiredCandidate && isOverdue) { changed = true; return { ...p, status: 'EXPIRED' as const }; }
    return p;
  });

  data.visitorPasses = data.visitorPasses.map(p => {
    const creationTime = new Date(p.createdAt).getTime();
    const isExpiredCandidate = p.status === 'PENDING' || p.status === 'APPROVED';
    const isOverdue = (now.getTime() - creationTime) > TWENTY_FOUR_HOURS_MS;
    if (isExpiredCandidate && isOverdue) { changed = true; return { ...p, status: 'EXPIRED' as const }; }
    return p;
  });

  if (changed) saveStore(data);
  return data;
};

export const saveStore = (data: AppData) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

export const addAuditLog = (admin: User, action: string, details: string) => {
  const store = getStore();
  const newLog: AuditLog = {
    id: Math.random().toString(36).substr(2, 9),
    adminId: admin.id,
    adminName: admin.name,
    action,
    details,
    timestamp: new Date().toISOString(),
  };
  store.auditLogs.unshift(newLog);
  saveStore(store);
};

export const sendNotification = (userId: string, subject: string, message: string) => {
  const store = getStore();
  const notification: AppNotification = {
    id: Math.random().toString(36).substr(2, 9),
    userId,
    subject,
    message,
    type: 'EMAIL',
    isRead: false,
    timestamp: new Date().toISOString(),
  };
  store.notifications.unshift(notification);
  saveStore(store);
};

export const bulkUploadUsers = (users: User[]) => {
  const store = getStore();
  const existingEmails = new Set(store.users.map(u => u.email));
  const newUsers = users.filter(u => !existingEmails.has(u.email));
  store.users.push(...newUsers);
  saveStore(store);
  return newUsers.length;
};

export const bulkUploadHalls = (halls: Hall[]) => {
  const store = getStore();
  const existingIds = new Set(store.halls.map(h => h.id));
  const newHalls = halls.filter(h => !existingIds.has(h.id));
  store.halls.push(...newHalls);
  saveStore(store);
  return newHalls.length;
};

export const bulkUploadTickets = (tickets: Ticket[]) => {
  const store = getStore();
  store.tickets.push(...tickets);
  saveStore(store);
  return tickets.length;
};

export const bulkUploadTravel = (requests: TravelRequest[]) => {
  const store = getStore();
  store.travelRequests.push(...requests);
  saveStore(store);
  return requests.length;
};

export const addDepartment = (name: string) => {
  const store = getStore();
  if (!store.departments.includes(name)) { store.departments.push(name); saveStore(store); }
};

export const removeDepartment = (name: string) => {
  const store = getStore();
  store.departments = store.departments.filter(d => d !== name);
  saveStore(store);
};

export const addDesignation = (name: string) => {
  const store = getStore();
  if (!store.designations.includes(name)) { store.designations.push(name); saveStore(store); }
};

export const removeDesignation = (name: string) => {
  const store = getStore();
  store.designations = store.designations.filter(d => d !== name);
  saveStore(store);
};