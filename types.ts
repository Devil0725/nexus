export type Role = 'ADMIN' | 'SUPPORT_IT' | 'SUPPORT_EDP' | 'USER' | 'HOD' | 'HR' | 'CEO' | 'SECURITY';

export interface User {
  id: string;
  name: string;
  email: string;
  employeeCode: string;
  department: string;
  role: Role;
  isHOD: boolean;
  isManager?: boolean;
  hasCeoBookingAccess?: boolean;
  designation: string;
  reportingTo?: string;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  password?: string;
  profilePhoto?: string; // New: Base64 encoded profile image
}

export type TicketCategory = 'HARDWARE' | 'SAP' | 'SOFTWARE' | 'NETWORK' | 'OTHER';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface Ticket {
  id: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: 'LOW' | 'MEDIUM' | 'HIGH'; // Priority field
  status: TicketStatus;
  userId: string;
  assignedTo: Role;
  assignedUserId?: string; 
  createdAt: string;
  updatedAt: string;
  comments: Comment[];
}

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: string;
}

export interface Hall {
  id: string;
  name: string;
  capacity: number;
  status: 'AVAILABLE' | 'DISABLED' | 'MAINTENANCE' | 'UNAVAILABLE';
}

export interface HallBooking {
  id: string;
  seriesId?: string;
  hallId: string;
  userId: string;
  userName: string;
  department: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: 'BOOKED' | 'CANCELLED' | 'RELEASED_EARLY';
  cancelReason?: string;
  isRecurring: boolean;
  recurringType?: 'WEEKLY' | 'MONTHLY';
  createdAt: string;
}

export type TravelStatus = 'PENDING_HOD' | 'PENDING_HR' | 'PENDING_CEO' | 'BOOKED' | 'CANCELLED' | 'REJECTED';

export interface TravelRequest {
  id: string;
  userId: string;
  userName: string;
  department: string;
  type: 'FLIGHT' | 'TRAIN' | 'HOTEL' | 'BUS';
  origin: string;
  destination: string;
  travelDate: string;
  returnDate?: string;
  details: string;
  status: TravelStatus;
  rejectionReason?: string;
  approvals: {
    hod?: { approvedBy: string; date: string; remark?: string };
    hr?: { approvedBy: string; date: string; remark?: string };
    ceo?: { approvedBy: string; date: string; remark?: string };
  };
  createdAt: string;
}

export type PassType = 'PERSONAL' | 'OFFICIAL' | 'VISITOR';
export type PassStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CHECKED_OUT' | 'CHECKED_IN' | 'COMPLETED' | 'EXPIRED';
export type ReturningType = 'RETURNING' | 'NON_RETURNING';

export interface GatePass {
  id: string;
  userId: string;
  userName: string;
  type: 'PERSONAL' | 'OFFICIAL';
  returningType: ReturningType;
  expectedOut: string;
  expectedIn: string;
  actualOut?: string;
  actualIn?: string;
  purpose: string;
  status: PassStatus;
  hodId: string;
  approvedBy?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface VisitorPass {
  id: string;
  hostId: string;
  hostName: string;
  visitorName: string;
  visitorCompany: string;
  visitorEmail: string;
  visitorPhone: string;
  purpose: string;
  allowedDevices: string[];
  expectedArrival: string;
  actualArrival?: string;
  actualDeparture?: string;
  status: PassStatus;
  checkInOtp: string;
  exitOtp?: string;
  isMeetingEnded: boolean;
  visitorPhoto?: string;
  idCardPhoto?: string;
  createdAt: string;
}

export interface CeoAppointment {
  id: string;
  userId: string;
  userName: string;
  department: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
  rejectionReason?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  subject: string;
  message: string;
  type: 'EMAIL';
  isRead: boolean;
  timestamp: string;
}