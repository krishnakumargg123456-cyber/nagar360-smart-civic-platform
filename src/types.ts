export type UserRole = 'admin' | 'citizen' | 'field';

export type AdminModule =
  | 'dashboard'
  | 'gis'
  | 'issues'
  | 'sla'
  | 'waste'
  | 'infrastructure'
  | 'projects'
  | 'field-team'
  | 'verification'
  | 'notifications'
  | 'analytics'
  | 'transparency-admin'
  | 'users'
  | 'departments'
  | 'audit'
  | 'settings'
  | 'help';

export type CitizenModule =
  | 'dashboard'
  | 'report'
  | 'my-complaints'
  | 'track'
  | 'reopen'
  | 'public-map'
  | 'notifications'
  | 'feedback'
  | 'transparency'
  | 'assistant'
  | 'profile'
  | 'help';

export type FieldModule =
  | 'dashboard'
  | 'my-tasks'
  | 'schedule'
  | 'task-map'
  | 'update-status'
  | 'upload-evidence'
  | 'checklist'
  | 'approvals'
  | 'attendance'
  | 'notifications'
  | 'profile'
  | 'help';

export type DashboardModule = AdminModule | CitizenModule | FieldModule;

export type AppView = 'home' | 'login' | 'register' | 'reset-password' | 'transparency' | 'portal';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  designation: string;
  phone?: string;
  address?: string;
  ward?: string;
  staffId?: string;
  department?: string;
  isActive?: boolean;
  isDemo?: boolean;
}

export interface ManagedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  designation: string;
  phone?: string;
  address?: string;
  ward?: string;
  department?: string;
  staffId?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  headName: string;
  contactEmail: string;
  staffCount: number;
  activeIssues: number;
  resolvedRate: number;
}

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Work Completed'
  | 'Resolved'
  | 'Rejected';

export type ComplaintPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type ComplaintCategory =
  | 'Waterlogging'
  | 'Drainage Problems'
  | 'Garbage Overflow'
  | 'Road Damage'
  | 'Streetlight Failure'
  | 'Public Infrastructure'
  | 'Other Issues';

export interface Complaint {
  id: string;
  title: string;
  category: ComplaintCategory;
  description: string;
  ward: string;
  wardNumber: number;
  locationName: string;
  address?: string;
  lat: number;
  lng: number;
  priority: ComplaintPriority;
  autoPriorityReason?: string;
  duplicateOfId?: string;
  slaHours?: number;
  slaDeadline?: string;
  status: ComplaintStatus;
  department: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  reportedById: string;
  reportedBy: string;
  imageUrl?: string;
  beforeImageUrl?: string;
  afterImageUrl?: string;
  inspectionImageUrl?: string;
  resolutionNotes?: string;
  citizenRating?: number;
  citizenFeedback?: string;
  reopenRequested?: boolean;
  reopenReason?: string;
  reopenRequestedAt?: string;
  reopenDecision?: 'Pending' | 'Approved' | 'Rejected';
  history?: { status: string; note: string; at: string; by: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicIssuePin {
  id: string;
  title: string;
  category: ComplaintCategory;
  ward: string;
  locationName: string;
  lat: number;
  lng: number;
  status: ComplaintStatus;
  priority: ComplaintPriority;
}

export interface WasteVehicle {
  id: string;
  type: string;
  driver: string;
  phone: string;
  ward: string;
  wardNumber: number;
  status: 'On Route' | 'Collecting Waste' | 'Idle' | 'Maintenance';
  progressPct: number;
  etaMinutes: number;
  lat: number;
  lng: number;
}

export interface WastePoint {
  id: string;
  name: string;
  ward: string;
  wardNumber: number;
  status: 'Collected' | 'Pending' | 'Missed' | 'Hotspot';
  tons: number;
  lat: number;
  lng: number;
  since?: string;
}

export interface InfrastructureAsset {
  id: string;
  name: string;
  type: 'Road' | 'Drainage' | 'Streetlight' | 'Bridge' | 'Asset';
  ward: string;
  status: 'Operational' | 'Under Maintenance' | 'Out of Service';
  alertSeverity?: 'High' | 'Medium' | 'Low';
  trafficLevel?: 'Normal' | 'Slow' | 'Heavy Traffic';
  description: string;
  lat: number;
  lng: number;
  updatedAt: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
}

export interface CityProject {
  id: string;
  name: string;
  department: string;
  ward: string;
  location: string;
  contractor: string;
  budgetCr: number;
  utilizedCr: number;
  startDate: string;
  deadline: string;
  progress: number;
  status: 'On Track' | 'Delayed' | 'In Progress' | 'Completed' | 'Upcoming';
  description: string;
  lat: number;
  lng: number;
  milestones: ProjectMilestone[];
}

export interface FieldStaff {
  id: string;
  userId?: string;
  name: string;
  code: string;
  designation: string;
  department: string;
  team: string;
  ward: string;
  status: 'On Duty' | 'Idle' | 'Off Duty' | 'On Leave';
  attendance: 'Present' | 'Absent' | 'On Leave';
  phone: string;
  tasksAssigned: number;
  tasksCompleted: number;
  lat: number;
  lng: number;
  lastPing: string;
}

export interface AttendanceRecord {
  id: string;
  staffId: string;
  staffName: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: 'Present' | 'Absent' | 'On Leave';
}

export interface TaskChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export type FieldTaskStatus =
  | 'Pending'
  | 'Accepted'
  | 'In Progress'
  | 'Work Completed'
  | 'Unable to Complete'
  | 'Verified'
  | 'Rejected';

export interface FieldTask {
  id: string;
  complaintId?: string;
  title: string;
  location: string;
  ward: string;
  assignedToId: string;
  assignedToName: string;
  priority: ComplaintPriority;
  status: FieldTaskStatus;
  assignedDate: string;
  dueText: string;
  distanceKm: number;
  lat: number;
  lng: number;
  notes?: string;
  adminReviewNote?: string;
  supervisorStatus?: 'Pending Review' | 'Approved' | 'Rejected';
  checklist?: TaskChecklistItem[];
  beforeImageUrl?: string;
  afterImageUrl?: string;
  inspectionImageUrl?: string;
  evidenceGpsLat?: number;
  evidenceGpsLng?: number;
  evidenceSubmittedAt?: string;
  updatedAt: string;
}

export interface AlertNotification {
  id: string;
  title: string;
  message: string;
  severity: 'Critical' | 'Important' | 'Info' | 'Resolved';
  category: string;
  ward: string;
  audience: 'All' | 'Citizens' | 'Field Team' | 'Admin';
  targetUserId?: string;
  lat: number;
  lng: number;
  timeLabel: string;
  createdAt: string;
  isResolved: boolean;
  scheduledFor?: string;
}

export interface ActivityLog {
  id: string;
  actor: string;
  action: string;
  detail: string;
  category: 'complaint' | 'waste' | 'project' | 'field' | 'alert' | 'system';
  timeLabel: string;
  createdAt: string;
}

export interface LoginHistoryEntry {
  id: string;
  email: string;
  name: string;
  role: UserRole | 'unknown';
  status: 'Success' | 'Failed' | 'Logout' | 'Demo Session';
  detail?: string;
  at: string;
}

export interface CitySettings {
  cityName: string;
  stateName: string;
  tagline: string;
  mapStyle: 'streets' | 'satellite';
  language: 'English' | 'Hindi';
  theme: 'light' | 'dark';
  refreshRate: 'Real-time' | '30 sec' | '1 min' | '5 min';
  departments: string[];
  emailAlerts: boolean;
  smsAlerts: boolean;
  publicTransparencyEnabled?: boolean;
  transparencyNote?: string;
  lastUpdated: string;
}

export interface SupportMessage {
  id: string;
  sender: 'user' | 'support';
  text: string;
  time: string;
  quickLink?: { label: string; module: DashboardModule };
}

export interface WardBoundary {
  wardNumber: number;
  name: string;
  zone: string;
  center: [number, number];
  polygon: [number, number][];
  issuesCount: number;
  wasteEfficiency: number;
  population: number;
}

export interface PublicTransparencyPayload {
  enabled: boolean;
  note: string;
  isDemoData: boolean;
  generatedAt: string;
  summary: {
    totalComplaints: number;
    resolvedComplaints: number;
    inProgressComplaints: number;
    resolutionRatePct: number;
    activeProjects: number;
    completedProjects: number;
    avgWasteEfficiencyPct: number;
  };
  wardStats: {
    wardNumber: number;
    name: string;
    zone: string;
    total: number;
    resolved: number;
    pending: number;
    wasteEfficiency: number;
  }[];
  departmentStats: {
    name: string;
    code: string;
    activeIssues: number;
    resolvedRate: number;
  }[];
  publicProjects: {
    id: string;
    name: string;
    department: string;
    ward: string;
    location: string;
    progress: number;
    status: string;
    deadline: string;
  }[];
  completedWorks: {
    id: string;
    title: string;
    category: string;
    ward: string;
    department: string;
    resolvedAt: string;
  }[];
  publicInfrastructure: {
    type: string;
    total: number;
    operational: number;
  }[];
}

export interface PublicOverviewPayload {
  wards: WardBoundary[];
  publicIssues: PublicIssuePin[];
  publicProjects: { id: string; name: string; location: string; status: string; department: string }[];
  stats: {
    resolvedCount: number;
    activeWards: number;
    cleanlinessPct: number;
  };
}

export interface BootstrapPayload {
  role: UserRole;
  complaints: Complaint[];
  publicIssues: PublicIssuePin[];
  wasteVehicles: WasteVehicle[];
  wastePoints: WastePoint[];
  assets: InfrastructureAsset[];
  projects: CityProject[];
  fieldStaff: FieldStaff[];
  fieldTasks: FieldTask[];
  attendanceHistory: AttendanceRecord[];
  notifications: AlertNotification[];
  activityLogs: ActivityLog[];
  loginHistory: LoginHistoryEntry[];
  departments: Department[];
  managedUsers: ManagedUser[];
  settings: CitySettings;
  wards: WardBoundary[];
  isIllustrativeDemoData: boolean;
}
