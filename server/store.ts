import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ActivityLog,
  AlertNotification,
  AttendanceRecord,
  AuthUser,
  CityProject,
  CitySettings,
  Complaint,
  Department,
  FieldStaff,
  FieldTask,
  InfrastructureAsset,
  LoginHistoryEntry,
  ManagedUser,
  UserRole,
  WardBoundary,
  WastePoint,
  WasteVehicle,
} from '../src/types.ts';

export interface StoredUser {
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
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface PasswordResetRecord {
  id: string;
  userId: string;
  email: string;
  tokenHash: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

export interface DataStore {
  users: StoredUser[];
  adminClaimed: boolean;
  passwordResets?: PasswordResetRecord[];
  departments: Department[];
  complaints: Complaint[];
  wasteVehicles: WasteVehicle[];
  wastePoints: WastePoint[];
  assets: InfrastructureAsset[];
  projects: CityProject[];
  fieldStaff: FieldStaff[];
  fieldTasks: FieldTask[];
  attendance: AttendanceRecord[];
  notifications: AlertNotification[];
  activityLogs: ActivityLog[];
  loginHistory: LoginHistoryEntry[];
  settings: CitySettings;
  wards: WardBoundary[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'nagar360-store.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const revokedTokenIds = new Map<string, number>();

export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function revokeSessionToken(token: string | undefined): void {
  if (!token || typeof token !== 'string') return;
  const parts = token.split('.');
  if (parts.length !== 2) return;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (payload?.jti && payload?.exp) {
      revokedTokenIds.set(String(payload.jti), Number(payload.exp));
    }
    const now = Date.now();
    for (const [id, exp] of revokedTokenIds.entries()) {
      if (now > exp) revokedTokenIds.delete(id);
    }
  } catch {
    // ignore malformed token
  }
}

export function createSessionToken(
  user: AuthUser,
  options?: { rememberMe?: boolean }
): string {
  const ttlMs = options?.rememberMe ? 1000 * 60 * 60 * 24 * 7 : 1000 * 60 * 60 * 24;
  const payload = {
    jti: crypto.randomBytes(12).toString('hex'),
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    designation: user.designation,
    phone: user.phone,
    address: user.address,
    ward: user.ward,
    staffId: user.staffId,
    department: user.department,
    isActive: user.isActive ?? true,
    isDemo: Boolean(user.isDemo),
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): AuthUser | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (payload.jti && revokedTokenIds.has(String(payload.jti))) return null;
    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      designation: payload.designation,
      phone: payload.phone,
      address: payload.address,
      ward: payload.ward,
      staffId: payload.staffId,
      department: payload.department,
      isActive: payload.isActive,
      isDemo: payload.isDemo,
    };
  } catch {
    return null;
  }
}

export function toManagedUser(u: StoredUser): ManagedUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    designation: u.designation,
    phone: u.phone,
    address: u.address,
    ward: u.ward,
    department: u.department,
    staffId: u.staffId,
    isActive: u.isActive ?? true,
    createdAt: u.createdAt,
  };
}

const IMG_WATERLOGGING = '/src/assets/images/patna_waterlogging_road_1797942767428.jpg';
const IMG_POTHOLE = '/src/assets/images/patna_road_pothole_1797942765893.jpg';
const IMG_WASTE = '/src/assets/images/patna_waste_truck_1797942767201.jpg';
const IMG_BRIDGE = '/src/assets/images/patna_bridge_mobility_1797942767090.jpg';
const IMG_HERITAGE = '/src/assets/images/patna_heritage_building_1797942766356.jpg';

function buildInitialStore(): DataStore {
  const now = new Date();
  const isoAgo = (mins: number) => new Date(now.getTime() - mins * 60000).toISOString();
  const today = now.toISOString().slice(0, 10);

  return {
    users: [],
    adminClaimed: false,
    departments: [
      { id: 'DEP-PWD', code: 'PWD', name: 'Public Works Department', headName: 'Er. Arvind Kumar', contactEmail: 'pwd@nagar360.in', staffCount: 34, activeIssues: 18, resolvedRate: 93 },
      { id: 'DEP-WATER', code: 'WATER', name: 'Water & Drainage Cell', headName: 'Er. Rajesh Prasad', contactEmail: 'drainage@nagar360.in', staffCount: 28, activeIssues: 22, resolvedRate: 89 },
      { id: 'DEP-WASTE', code: 'WASTE', name: 'Solid Waste Management', headName: 'Dr. Sunita Verma', contactEmail: 'waste@nagar360.in', staffCount: 38, activeIssues: 12, resolvedRate: 96 },
      { id: 'DEP-ELEC', code: 'ELEC', name: 'Electrical & Streetlights', headName: 'Er. Manoj Tiwari', contactEmail: 'electrical@nagar360.in', staffCount: 15, activeIssues: 6, resolvedRate: 91 },
      { id: 'DEP-URBAN', code: 'URBAN', name: 'Urban Development & Parks', headName: 'Ms. Kavita Singh', contactEmail: 'urban@nagar360.in', staffCount: 10, activeIssues: 4, resolvedRate: 90 },
    ],
    wards: [
      {
        wardNumber: 1,
        name: 'Gandhi Maidan Central',
        zone: 'Central Zone',
        center: [25.6194, 85.1445],
        polygon: [
          [25.614, 85.136],
          [25.614, 85.154],
          [25.626, 85.154],
          [25.626, 85.136],
        ],
        issuesCount: 28,
        wasteEfficiency: 94,
        population: 42500,
      },
      {
        wardNumber: 9,
        name: 'Fraser Road & Dak Bungalow',
        zone: 'Central Zone',
        center: [25.6085, 85.1369],
        polygon: [
          [25.603, 85.128],
          [25.603, 85.146],
          [25.614, 85.146],
          [25.614, 85.128],
        ],
        issuesCount: 19,
        wasteEfficiency: 92,
        population: 38200,
      },
      {
        wardNumber: 12,
        name: 'East Boring Road',
        zone: 'West Zone',
        center: [25.6152, 85.1188],
        polygon: [
          [25.608, 85.107],
          [25.608, 85.128],
          [25.623, 85.128],
          [25.623, 85.107],
        ],
        issuesCount: 34,
        wasteEfficiency: 88,
        population: 45100,
      },
      {
        wardNumber: 14,
        name: 'Kankarbagh Main',
        zone: 'South Zone',
        center: [25.5978, 85.1578],
        polygon: [
          [25.589, 85.144],
          [25.589, 85.171],
          [25.606, 85.171],
          [25.606, 85.144],
        ],
        issuesCount: 41,
        wasteEfficiency: 91,
        population: 62800,
      },
      {
        wardNumber: 18,
        name: 'Bailey Road & Rajbansi Nagar',
        zone: 'West Zone',
        center: [25.6079, 85.0985],
        polygon: [
          [25.599, 85.086],
          [25.599, 85.108],
          [25.616, 85.108],
          [25.616, 85.086],
        ],
        issuesCount: 24,
        wasteEfficiency: 95,
        population: 51400,
      },
    ],
    complaints: [
      {
        id: 'NGR-2026-1042',
        title: 'Waterlogging at Gandhi Maidan',
        category: 'Waterlogging',
        description: 'Heavy stormwater accumulation blocking south-west exit near JP Golambar causing slow traffic during peak hours.',
        ward: 'Ward 14',
        wardNumber: 14,
        locationName: 'Near Gandhi Maidan South Gate',
        address: 'South Gate Road, Gandhi Maidan, Patna',
        lat: 25.6184,
        lng: 85.1435,
        priority: 'Critical',
        status: 'In Progress',
        department: 'Water & Drainage Cell',
        assignedStaffId: 'STF-01',
        assignedStaffName: 'Rohit Kumar',
        reportedById: 'DEMO-CITIZEN',
        reportedBy: 'Ankit Raj',
        imageUrl: IMG_WATERLOGGING,
        beforeImageUrl: IMG_WATERLOGGING,
        history: [
          { status: 'Submitted', note: 'Complaint filed by citizen with GPS photo.', at: isoAgo(120), by: 'Ankit Raj' },
          { status: 'Under Review', note: 'Verified by municipal control desk.', at: isoAgo(95), by: 'Admin Desk' },
          { status: 'Assigned', note: 'Assigned to Rohit Kumar (Alpha Drainage Team).', at: isoAgo(70), by: 'Admin Desk' },
          { status: 'In Progress', note: 'Dewatering pump unit dispatched to site.', at: isoAgo(30), by: 'Rohit Kumar' },
        ],
        createdAt: isoAgo(120),
        updatedAt: isoAgo(30),
      },
      {
        id: 'NGR-2026-1041',
        title: 'Road Damage – Fraser Road',
        category: 'Road Damage',
        description: 'Deep asphalt pothole along the main lane marker near Dak Bungalow crossing affecting two-wheelers.',
        ward: 'Ward 9',
        wardNumber: 9,
        locationName: 'Fraser Road, Dak Bungalow',
        address: 'Dak Bungalow Crossing, Fraser Road, Patna',
        lat: 25.6095,
        lng: 85.1372,
        priority: 'High',
        status: 'Assigned',
        department: 'Public Works Department',
        assignedStaffId: 'STF-03',
        assignedStaffName: 'Amit Sharma',
        reportedById: 'CIT-OTHER-1',
        reportedBy: 'Meera Kumari',
        imageUrl: IMG_POTHOLE,
        history: [
          { status: 'Submitted', note: 'Pothole report submitted.', at: isoAgo(240), by: 'Meera Kumari' },
          { status: 'Assigned', note: 'Assigned to PWD Rapid Unit.', at: isoAgo(110), by: 'Admin Desk' },
        ],
        createdAt: isoAgo(240),
        updatedAt: isoAgo(110),
      },
      {
        id: 'NGR-2026-1040',
        title: 'Garbage Overflow – Boring Road',
        category: 'Garbage Overflow',
        description: 'Secondary collection bin near East Boring Road crossing has overflowed since morning shift.',
        ward: 'Ward 12',
        wardNumber: 12,
        locationName: 'East Boring Road Crossing',
        address: 'East Boring Canal Crossing, Patna',
        lat: 25.6162,
        lng: 85.1185,
        priority: 'High',
        status: 'Work Completed',
        department: 'Solid Waste Management',
        assignedStaffId: 'STF-02',
        assignedStaffName: 'Priya Singh',
        reportedById: 'CIT-OTHER-2',
        reportedBy: 'Suresh Verma',
        imageUrl: IMG_WASTE,
        beforeImageUrl: IMG_WASTE,
        afterImageUrl: IMG_WASTE,
        resolutionNotes: 'Bin cleared and compactor route completed — awaiting Admin verification.',
        history: [
          { status: 'Submitted', note: 'Garbage overflow reported.', at: isoAgo(200), by: 'Suresh Verma' },
          { status: 'Assigned', note: 'Assigned to Priya Singh.', at: isoAgo(140), by: 'Admin Desk' },
          { status: 'Work Completed', note: 'Site cleared, evidence uploaded.', at: isoAgo(20), by: 'Priya Singh' },
        ],
        createdAt: isoAgo(200),
        updatedAt: isoAgo(20),
      },
      {
        id: 'NGR-2026-1039',
        title: 'Drainage Work – Kankarbagh',
        category: 'Drainage Problems',
        description: 'Stormwater drain desilting completed near Lohia Nagar park corridor and water flow restored.',
        ward: 'Ward 14',
        wardNumber: 14,
        locationName: 'Kankarbagh Main Road',
        address: 'Near Lohia Nagar Park, Kankarbagh, Patna',
        lat: 25.5965,
        lng: 85.1584,
        priority: 'Medium',
        status: 'Resolved',
        department: 'Water & Drainage Cell',
        assignedStaffId: 'STF-01',
        assignedStaffName: 'Rohit Kumar',
        reportedById: 'DEMO-CITIZEN',
        reportedBy: 'Ankit Raj',
        imageUrl: IMG_WATERLOGGING,
        afterImageUrl: IMG_BRIDGE,
        resolutionNotes: 'Sump pump cleared obstruction and drain slab replaced.',
        citizenRating: 5,
        citizenFeedback: 'Resolved quickly before evening rain.',
        history: [
          { status: 'Submitted', note: 'Drain blockage filed.', at: isoAgo(500), by: 'Ankit Raj' },
          { status: 'Assigned', note: 'Assigned to Rohit Kumar.', at: isoAgo(380), by: 'Admin Desk' },
          { status: 'Work Completed', note: 'Drain cleared and photo attached.', at: isoAgo(120), by: 'Rohit Kumar' },
          { status: 'Resolved', note: 'Evidence verified and approved by Admin.', at: isoAgo(40), by: 'Admin Desk' },
        ],
        createdAt: isoAgo(500),
        updatedAt: isoAgo(40),
      },
      {
        id: 'NGR-2026-1038',
        title: 'Streetlight Failure – Bailey Road',
        category: 'Streetlight Failure',
        description: 'Four consecutive LED poles near Rajbansi Nagar flyover ramp are non-functional after sunset.',
        ward: 'Ward 18',
        wardNumber: 18,
        locationName: 'Bailey Road Flyover Stretch',
        address: 'Rajbansi Nagar Flyover, Bailey Road, Patna',
        lat: 25.6088,
        lng: 85.0992,
        priority: 'Medium',
        status: 'Assigned',
        department: 'Electrical & Streetlights',
        assignedStaffId: 'STF-05',
        assignedStaffName: 'Sanjeev Yadav',
        reportedById: 'CIT-OTHER-3',
        reportedBy: 'Pooja Sinha',
        imageUrl: IMG_BRIDGE,
        history: [
          { status: 'Submitted', note: 'Streetlight outage reported.', at: isoAgo(420), by: 'Pooja Sinha' },
          { status: 'Assigned', note: 'Assigned to Smart Grid Team.', at: isoAgo(150), by: 'Admin Desk' },
        ],
        createdAt: isoAgo(420),
        updatedAt: isoAgo(150),
      },
      {
        id: 'NGR-2026-1037',
        title: 'Open Drain Cover – Boring Canal Rd',
        category: 'Drainage Problems',
        description: 'Concrete manhole slab cracked near pedestrian walkway beside commercial complex.',
        ward: 'Ward 12',
        wardNumber: 12,
        locationName: 'Boring Canal Road',
        address: 'Boring Canal Road, Patna',
        lat: 25.6129,
        lng: 85.1136,
        priority: 'High',
        status: 'Submitted',
        department: 'Water & Drainage Cell',
        reportedById: 'DEMO-CITIZEN',
        reportedBy: 'Ankit Raj',
        imageUrl: IMG_POTHOLE,
        history: [
          { status: 'Submitted', note: 'Awaiting Admin review.', at: isoAgo(52), by: 'Ankit Raj' },
        ],
        createdAt: isoAgo(52),
        updatedAt: isoAgo(52),
      },
      {
        id: 'NGR-2026-1036',
        title: 'Footpath Repair – Patna Museum',
        category: 'Public Infrastructure',
        description: 'Uneven paving tiles near pedestrian crossing along Vidyapati Marg.',
        ward: 'Ward 1',
        wardNumber: 1,
        locationName: 'Vidyapati Marg',
        address: 'Outside Patna Museum, Vidyapati Marg',
        lat: 25.6119,
        lng: 85.1294,
        priority: 'Low',
        status: 'Resolved',
        department: 'Urban Development & Parks',
        assignedStaffId: 'STF-05',
        assignedStaffName: 'Sanjeev Yadav',
        reportedById: 'CIT-OTHER-4',
        reportedBy: 'Nandini Rao',
        imageUrl: IMG_HERITAGE,
        resolutionNotes: 'Interlocking tiles relaid and leveled.',
        citizenRating: 4,
        createdAt: isoAgo(1440),
        updatedAt: isoAgo(180),
      },
    ],
    wasteVehicles: [
      { id: 'BR-01-5678', type: 'Compactor Truck', driver: 'Raju Prasad', phone: '+91 94310 11101', ward: 'Ward 14', wardNumber: 14, status: 'On Route', progressPct: 72, etaMinutes: 12, lat: 25.5992, lng: 85.1558 },
      { id: 'BR-01-5679', type: 'Tipper Van', driver: 'Dinesh Yadav', phone: '+91 94310 11102', ward: 'Ward 12', wardNumber: 12, status: 'Collecting Waste', progressPct: 58, etaMinutes: 18, lat: 25.6148, lng: 85.1199 },
      { id: 'BR-01-5680', type: 'Compactor Truck', driver: 'Santosh Kumar', phone: '+91 94310 11103', ward: 'Ward 1', wardNumber: 1, status: 'On Route', progressPct: 84, etaMinutes: 8, lat: 25.6208, lng: 85.1462 },
      { id: 'BR-01-5681', type: 'E-Cart Collector', driver: 'Babloo Paswan', phone: '+91 94310 11104', ward: 'Ward 9', wardNumber: 9, status: 'Idle', progressPct: 100, etaMinutes: 0, lat: 25.6079, lng: 85.1355 },
    ],
    wastePoints: [
      { id: 'WP-01', name: 'Gandhi Maidan East Point', ward: 'Ward 1', wardNumber: 1, status: 'Collected', tons: 18.4, lat: 25.6201, lng: 85.1489 },
      { id: 'WP-02', name: 'East Boring Rd Transfer', ward: 'Ward 12', wardNumber: 12, status: 'Hotspot', tons: 26.8, lat: 25.6175, lng: 85.1154, since: '2 hours ago' },
      { id: 'WP-03', name: 'Kankarbagh Colony Block C', ward: 'Ward 14', wardNumber: 14, status: 'Pending', tons: 14.2, lat: 25.5952, lng: 85.1631 },
      { id: 'WP-04', name: 'Patna Junction South', ward: 'Ward 9', wardNumber: 9, status: 'Missed', tons: 21.5, lat: 25.6039, lng: 85.1381, since: 'Morning shift' },
      { id: 'WP-05', name: 'Rajbansi Nagar Depot', ward: 'Ward 18', wardNumber: 18, status: 'Collected', tons: 16.0, lat: 25.6061, lng: 85.0954 },
      { id: 'WP-06', name: 'Rajendra Nagar Terminal', ward: 'Ward 14', wardNumber: 14, status: 'Hotspot', tons: 23.1, lat: 25.6041, lng: 85.1665, since: '3 hours ago' },
    ],
    assets: [
      { id: 'AST-RD-01', name: 'Kankarbagh Main Road', type: 'Road', ward: 'Ward 14', status: 'Under Maintenance', alertSeverity: 'High', trafficLevel: 'Heavy Traffic', description: 'Surface damage reported near Kendriya Vidyalaya turn; resurfacing crew assigned.', lat: 25.5985, lng: 85.1541, updatedAt: isoAgo(4) },
      { id: 'AST-DR-02', name: 'Boring Road Sump Station', type: 'Drainage', ward: 'Ward 12', status: 'Operational', alertSeverity: 'Medium', trafficLevel: 'Slow', description: 'All 4 dewatering pumps active at 78% capacity during light rainfall.', lat: 25.6141, lng: 85.1204, updatedAt: isoAgo(12) },
      { id: 'AST-BR-03', name: 'JP Ganga Path Corridor', type: 'Bridge', ward: 'Ward 1', status: 'Operational', trafficLevel: 'Normal', description: 'Riverfront corridor traffic moving smoothly; expansion joints inspected.', lat: 25.6238, lng: 85.1412, updatedAt: isoAgo(30) },
      { id: 'AST-SL-04', name: 'Gandhi Maidan Ring Lights', type: 'Streetlight', ward: 'Ward 1', status: 'Out of Service', alertSeverity: 'Low', description: 'Feeder panel trip affecting 6 poles on north-west corner; electrical team notified.', lat: 25.6212, lng: 85.1401, updatedAt: isoAgo(19) },
      { id: 'AST-BR-05', name: 'Mahatma Gandhi Setu Approach', type: 'Bridge', ward: 'Ward 14', status: 'Operational', trafficLevel: 'Slow', description: 'Moderate freight congestion on southern approach lane.', lat: 25.6148, lng: 85.1825, updatedAt: isoAgo(15) },
      { id: 'AST-RD-06', name: 'Bailey Road Smart Stretch', type: 'Road', ward: 'Ward 18', status: 'Operational', trafficLevel: 'Normal', description: 'Intelligent traffic signal synchronization active.', lat: 25.6079, lng: 85.1021, updatedAt: isoAgo(25) },
    ],
    projects: [
      {
        id: 'PRJ-01',
        name: 'Smart Drainage System',
        department: 'Water & Drainage Cell',
        ward: 'Ward 14',
        location: 'Kankarbagh – Rajendra Nagar',
        contractor: 'Ganga Civic Works Pvt. Ltd.',
        budgetCr: 120,
        utilizedCr: 94,
        startDate: '2025-11-10',
        deadline: '2026-06-30',
        progress: 78,
        status: 'On Track',
        description: 'Upgrading stormwater box drains, automated sump monitoring, and silt-trap chambers across South Patna.',
        lat: 25.5968,
        lng: 85.1612,
        milestones: [
          { id: 'M1', title: 'DGPS Elevation Survey', dueDate: '2025-12-20', completed: true },
          { id: 'M2', title: 'Phase 1 Box Drain Laying', dueDate: '2026-03-15', completed: true },
          { id: 'M3', title: 'Drainage Project – Phase 2', dueDate: '2026-06-15', completed: false },
        ],
      },
      {
        id: 'PRJ-02',
        name: 'Road Widening – Gandhi Maidan',
        department: 'Public Works Department',
        ward: 'Ward 1',
        location: 'Gandhi Maidan West Corridor',
        contractor: 'Bihar Urban Infra Ltd.',
        budgetCr: 150,
        utilizedCr: 98,
        startDate: '2025-09-01',
        deadline: '2026-07-15',
        progress: 62,
        status: 'Delayed',
        description: 'Widening arterial lanes, dedicated pedestrian footpaths, and utility duct shifting around Gandhi Maidan.',
        lat: 25.6189,
        lng: 85.1419,
        milestones: [
          { id: 'M4', title: 'Utility Line Shifting', dueDate: '2026-01-30', completed: true },
          { id: 'M5', title: 'Road Project – Site Handover', dueDate: '2026-06-25', completed: false },
        ],
      },
      {
        id: 'PRJ-03',
        name: 'Solid Waste Processing Plant',
        department: 'Solid Waste Management',
        ward: 'Ward 12',
        location: 'Bairiya Transfer Zone',
        contractor: 'Patna Green Tech Services',
        budgetCr: 200,
        utilizedCr: 174,
        startDate: '2025-04-12',
        deadline: '2026-08-10',
        progress: 90,
        status: 'On Track',
        description: 'Mechanized material recovery facility with composting unit and RDF baling line.',
        lat: 25.5882,
        lng: 85.1665,
        milestones: [
          { id: 'M6', title: 'Civil Shed Construction', dueDate: '2025-11-30', completed: true },
          { id: 'M7', title: 'Machinery Trial Run', dueDate: '2026-05-10', completed: true },
        ],
      },
      {
        id: 'PRJ-04',
        name: 'Smart Streetlights',
        department: 'Electrical & Streetlights',
        ward: 'Ward 18',
        location: 'Bailey Road & Boring Road',
        contractor: 'Patna Green Tech Services',
        budgetCr: 80,
        utilizedCr: 36,
        startDate: '2026-01-15',
        deadline: '2026-09-30',
        progress: 45,
        status: 'In Progress',
        description: 'Energy-efficient LED retrofitting with centralized feeder automation and fault alerts.',
        lat: 25.6095,
        lng: 85.1065,
        milestones: [
          { id: 'M8', title: 'Feeder Box Audit', dueDate: '2026-03-01', completed: true },
          { id: 'M9', title: 'Streetlight Upgrade – Start Work', dueDate: '2026-06-30', completed: false },
        ],
      },
      {
        id: 'PRJ-05',
        name: 'Green Park Development',
        department: 'Urban Development & Parks',
        ward: 'Ward 9',
        location: 'Eco Corridor, West Patna',
        contractor: 'Ganga Civic Works Pvt. Ltd.',
        budgetCr: 75,
        utilizedCr: 15,
        startDate: '2026-03-01',
        deadline: '2026-10-20',
        progress: 20,
        status: 'Upcoming',
        description: 'Neighborhood green pocket park with rainwater recharge pits, walking track, and solar benches.',
        lat: 25.6062,
        lng: 85.1258,
        milestones: [
          { id: 'M10', title: 'Smart Park – DPR Approval', dueDate: '2026-06-20', completed: false },
        ],
      },
    ],
    fieldStaff: [
      { id: 'STF-01', userId: 'DEMO-FIELD', name: 'Rohit Kumar', code: 'PMC-F104', designation: 'Field Inspector', department: 'Water & Drainage Cell', team: 'Alpha Drainage Team', ward: 'Ward 14', status: 'On Duty', attendance: 'Present', phone: '+91 98354 12001', tasksAssigned: 48, tasksCompleted: 44, lat: 25.6168, lng: 85.1452, lastPing: '2 min ago' },
      { id: 'STF-02', name: 'Priya Singh', code: 'PMC-F109', designation: 'Sanitation Supervisor', department: 'Solid Waste Management', team: 'Clean Zone West', ward: 'Ward 12', status: 'On Duty', attendance: 'Present', phone: '+91 98354 12002', tasksAssigned: 52, tasksCompleted: 49, lat: 25.6159, lng: 85.1179, lastPing: '5 min ago' },
      { id: 'STF-03', name: 'Amit Sharma', code: 'PMC-F112', designation: 'Road Inspector', department: 'Public Works Department', team: 'PWD Rapid Unit', ward: 'Ward 9', status: 'On Duty', attendance: 'Present', phone: '+91 98354 12003', tasksAssigned: 41, tasksCompleted: 36, lat: 25.6098, lng: 85.1381, lastPing: '7 min ago' },
      { id: 'STF-04', name: 'Neha Kumari', code: 'PMC-F118', designation: 'Waste Officer', department: 'Solid Waste Management', team: 'South Ward Crew', ward: 'Ward 14', status: 'Idle', attendance: 'Present', phone: '+91 98354 12004', tasksAssigned: 39, tasksCompleted: 37, lat: 25.5968, lng: 85.1569, lastPing: '11 min ago' },
      { id: 'STF-05', name: 'Sanjeev Yadav', code: 'PMC-F124', designation: 'Infrastructure Tech', department: 'Electrical & Streetlights', team: 'Smart Grid Team', ward: 'Ward 18', status: 'On Duty', attendance: 'Present', phone: '+91 98354 12005', tasksAssigned: 36, tasksCompleted: 34, lat: 25.6085, lng: 85.1008, lastPing: '4 min ago' },
    ],
    fieldTasks: [
      {
        id: 'TSK-301',
        complaintId: 'NGR-2026-1042',
        title: 'Clean Waterlogging – Gandhi Maidan',
        location: 'Near Gandhi Maidan South Gate, Ward 14',
        ward: 'Ward 14',
        assignedToId: 'STF-01',
        assignedToName: 'Rohit Kumar',
        priority: 'Critical',
        status: 'In Progress',
        assignedDate: today,
        dueText: 'Due: 2 hrs',
        distanceKm: 2.3,
        lat: 25.6184,
        lng: 85.1435,
        beforeImageUrl: IMG_WATERLOGGING,
        updatedAt: isoAgo(15),
      },
      {
        id: 'TSK-304',
        complaintId: 'NGR-2026-1039',
        title: 'Drainage Desilting Verification',
        location: 'Kankarbagh Main Road, Ward 14',
        ward: 'Ward 14',
        assignedToId: 'STF-01',
        assignedToName: 'Rohit Kumar',
        priority: 'Medium',
        status: 'Verified',
        assignedDate: today,
        dueText: 'Verified by Admin',
        distanceKm: 1.4,
        lat: 25.5965,
        lng: 85.1584,
        beforeImageUrl: IMG_WATERLOGGING,
        afterImageUrl: IMG_BRIDGE,
        notes: 'Drainage cleared and slab verified.',
        updatedAt: isoAgo(45),
      },
      {
        id: 'TSK-302',
        complaintId: 'NGR-2026-1041',
        title: 'Inspect Road Damage – Fraser Road',
        location: 'Fraser Road, Dak Bungalow',
        ward: 'Ward 9',
        assignedToId: 'STF-03',
        assignedToName: 'Amit Sharma',
        priority: 'High',
        status: 'Pending',
        assignedDate: today,
        dueText: 'Due: 4 hrs',
        distanceKm: 3.1,
        lat: 25.6095,
        lng: 85.1372,
        beforeImageUrl: IMG_POTHOLE,
        updatedAt: isoAgo(30),
      },
      {
        id: 'TSK-303',
        complaintId: 'NGR-2026-1040',
        title: 'Check Garbage Overflow – Boring Rd',
        location: 'East Boring Road Crossing',
        ward: 'Ward 12',
        assignedToId: 'STF-02',
        assignedToName: 'Priya Singh',
        priority: 'Medium',
        status: 'Work Completed',
        assignedDate: today,
        dueText: 'Awaiting Admin Approval',
        distanceKm: 1.8,
        lat: 25.6162,
        lng: 85.1185,
        beforeImageUrl: IMG_WASTE,
        afterImageUrl: IMG_WASTE,
        notes: 'Bin cleared and compactor route completed.',
        updatedAt: isoAgo(20),
      },
    ],
    attendance: [
      { id: 'ATT-1', staffId: 'STF-01', staffName: 'Rohit Kumar', date: today, checkIn: '08:45 AM', status: 'Present' },
      { id: 'ATT-2', staffId: 'STF-01', staffName: 'Rohit Kumar', date: new Date(now.getTime() - 86400000).toISOString().slice(0, 10), checkIn: '08:52 AM', checkOut: '05:30 PM', status: 'Present' },
      { id: 'ATT-3', staffId: 'STF-02', staffName: 'Priya Singh', date: today, checkIn: '08:30 AM', status: 'Present' },
      { id: 'ATT-4', staffId: 'STF-03', staffName: 'Amit Sharma', date: today, checkIn: '09:05 AM', status: 'Present' },
    ],
    notifications: [
      { id: 'ALT-501', title: 'Waterlogging Alert – Ward 14', message: 'Heavy waterlogging reported near Gandhi Maidan Road & Kankarbagh low-lying stretches.', severity: 'Critical', category: 'Waterlogging', ward: 'Ward 14', audience: 'All', lat: 25.6184, lng: 85.1435, timeLabel: '2 min ago', createdAt: isoAgo(2), isResolved: false },
      { id: 'ALT-502', title: 'Task Assigned – NGR-2026-1042', message: 'You have been assigned Waterlogging at Gandhi Maidan (Priority: Critical).', severity: 'Important', category: 'Task', ward: 'Ward 14', audience: 'Field Team', targetUserId: 'DEMO-FIELD', lat: 25.6184, lng: 85.1435, timeLabel: '10 min ago', createdAt: isoAgo(10), isResolved: false },
      { id: 'ALT-503', title: 'Work Started on NGR-2026-1042', message: 'Rohit Kumar (Water & Drainage Cell) started dewatering work at Gandhi Maidan South Gate.', severity: 'Info', category: 'Complaint', ward: 'Ward 14', audience: 'Citizens', targetUserId: 'DEMO-CITIZEN', lat: 25.6184, lng: 85.1435, timeLabel: '12 min ago', createdAt: isoAgo(12), isResolved: false },
      { id: 'ALT-504', title: 'Project Update – Smart Park', message: 'DPR approval review scheduled for Green Park Development project.', severity: 'Info', category: 'Project', ward: 'Ward 9', audience: 'Admin', lat: 25.6062, lng: 85.1258, timeLabel: '18 min ago', createdAt: isoAgo(18), isResolved: false },
      { id: 'ALT-505', title: 'Complaint Resolved – NGR-2026-1039', message: 'Your drainage issue at Kankarbagh Main Road has been verified and resolved. Please share feedback!', severity: 'Resolved', category: 'Complaint', ward: 'Ward 14', audience: 'Citizens', targetUserId: 'DEMO-CITIZEN', lat: 25.5965, lng: 85.1584, timeLabel: '40 min ago', createdAt: isoAgo(40), isResolved: true },
    ],
    activityLogs: [
      { id: 'ACT-1', actor: 'Citizen Portal', action: 'New complaint received – Open Drain Cover', detail: 'Ward 12, Boring Canal Rd', category: 'complaint', timeLabel: '5 min ago', createdAt: isoAgo(5) },
      { id: 'ACT-2', actor: 'Priya Singh', action: 'Submitted completion evidence for TSK-303', detail: 'Awaiting Admin approval', category: 'field', timeLabel: '20 min ago', createdAt: isoAgo(20) },
      { id: 'ACT-3', actor: 'Rohit Kumar', action: 'Work started on NGR-2026-1042', detail: 'Gandhi Maidan South Gate', category: 'field', timeLabel: '30 min ago', createdAt: isoAgo(30) },
      { id: 'ACT-4', actor: 'Admin Desk', action: 'Verified & resolved NGR-2026-1039', detail: 'Kankarbagh Main Road', category: 'complaint', timeLabel: '40 min ago', createdAt: isoAgo(40) },
      { id: 'ACT-5', actor: 'Fleet BR-01-5678', action: 'Collection route milestone reached', detail: '72% route complete', category: 'waste', timeLabel: '55 min ago', createdAt: isoAgo(55) },
    ],
    loginHistory: [
      { id: 'LGH-1', email: 'admin@nagar360.in', name: 'Krishna Gupta', role: 'admin', status: 'Demo Session', detail: 'Initial pilot seed', at: isoAgo(60) },
    ],
    settings: {
      cityName: 'Patna',
      stateName: 'Bihar',
      tagline: 'Smarter Cities. Better Tomorrow.',
      mapStyle: 'streets',
      language: 'English',
      theme: 'light',
      refreshRate: 'Real-time',
      departments: [
        'Public Works Department',
        'Water & Drainage Cell',
        'Solid Waste Management',
        'Electrical & Streetlights',
        'Urban Development & Parks',
      ],
      emailAlerts: false,
      smsAlerts: false,
      publicTransparencyEnabled: true,
      transparencyNote: 'Public summary compiled from Patna pilot records. No personal contact details or confidential staff locations are disclosed.',
      lastUpdated: now.toISOString(),
    },
  };
}

let cachedStore: DataStore | null = null;

function defaultSlaHours(priority: Complaint['priority']): number {
  if (priority === 'Critical') return 6;
  if (priority === 'High') return 24;
  if (priority === 'Medium') return 48;
  return 72;
}

function defaultChecklist() {
  return [
    { id: 'chk-1', label: 'Inspect site and verify reported issue', done: false },
    { id: 'chk-2', label: 'Follow safety barricading & protocol', done: false },
    { id: 'chk-3', label: 'Capture before-and-after photo evidence', done: false },
    { id: 'chk-4', label: 'Clear debris / restore public access', done: false },
  ];
}

function ensureMigrations(s: DataStore): DataStore {
  if (!Array.isArray(s.departments)) s.departments = buildInitialStore().departments;
  if (!Array.isArray(s.attendance)) s.attendance = buildInitialStore().attendance;
  if (!Array.isArray(s.loginHistory)) s.loginHistory = [];
  if (s.settings) {
    if (s.settings.publicTransparencyEnabled === undefined) s.settings.publicTransparencyEnabled = true;
    if (!s.settings.transparencyNote) {
      s.settings.transparencyNote = 'Public summary compiled from Patna pilot records. No personal contact details or confidential staff locations are disclosed.';
    }
  }
  s.users = (s.users || []).map((u) => ({ ...u, isActive: u.isActive ?? true }));
  s.complaints = (s.complaints || []).map((c) => {
    const slaHrs = c.slaHours ?? defaultSlaHours(c.priority);
    const createdMs = Date.parse(c.createdAt) || Date.now();
    return {
      ...c,
      reportedById: c.reportedById || 'DEMO-CITIZEN',
      slaHours: slaHrs,
      slaDeadline: c.slaDeadline || new Date(createdMs + slaHrs * 3600_000).toISOString(),
      history: c.history || [{ status: c.status, note: 'Record loaded.', at: c.createdAt, by: 'System' }],
    };
  });
  s.fieldStaff = (s.fieldStaff || []).map((st) => ({
    ...st,
    department: st.department || 'Public Works Department',
    userId: st.userId || (st.id === 'STF-01' ? 'DEMO-FIELD' : undefined),
  }));
  s.fieldTasks = (s.fieldTasks || []).map((t) => ({
    ...t,
    assignedDate: t.assignedDate || new Date().toISOString().slice(0, 10),
    checklist: Array.isArray(t.checklist) && t.checklist.length > 0 ? t.checklist : defaultChecklist(),
    supervisorStatus:
      t.supervisorStatus ||
      (t.status === 'Verified'
        ? 'Approved'
        : t.status === 'Rejected'
        ? 'Rejected'
        : 'Pending Review'),
  }));
  return s;
}

export function buildDemoSnapshot(): DataStore {
  return buildInitialStore();
}

function ensureDefaultAccounts(store: DataStore): boolean {
  let changed = false;
  if (!store.users.some((u) => u.role === 'admin')) {
    const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@Nagar360';
    const { salt, hash } = hashPassword(adminPassword);
    store.users.push({
      id: 'USR-ADMIN-DEFAULT',
      email: 'admin@nagar360.in',
      name: 'Krishna Gupta',
      role: 'admin',
      designation: 'Municipal Administrator',
      phone: '+91 98350 10001',
      address: 'Maurya Lok Complex, Patna',
      ward: 'All Wards',
      department: 'Municipal Administration',
      isActive: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    });
    store.adminClaimed = true;
    changed = true;
  }
  if (!store.users.some((u) => u.role === 'field')) {
    const fieldPassword = process.env.DEFAULT_FIELD_PASSWORD || 'Field@Nagar360';
    const { salt, hash } = hashPassword(fieldPassword);
    const fieldUserId = 'USR-FIELD-DEFAULT';
    store.users.push({
      id: fieldUserId,
      email: 'field@nagar360.in',
      name: 'Rohit Kumar',
      role: 'field',
      designation: 'Field Inspector',
      phone: '+91 98354 12001',
      address: 'Kankarbagh Main Road, Patna',
      ward: 'Ward 14',
      department: 'Water & Drainage Cell',
      staffId: 'STF-01',
      isActive: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    });
    const stf = store.fieldStaff.find((s) => s.id === 'STF-01');
    if (stf) stf.userId = fieldUserId;
    changed = true;
  }
  return changed;
}

export function getStore(): DataStore {
  if (cachedStore) return cachedStore;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const loaded = ensureMigrations(JSON.parse(raw) as DataStore);
      const seeded = ensureDefaultAccounts(loaded);
      cachedStore = loaded;
      if (seeded) saveStore(cachedStore);
      return cachedStore;
    }
  } catch (err) {
    console.warn('Could not load saved store, initializing fresh seed:', err);
  }
  cachedStore = buildInitialStore();
  ensureDefaultAccounts(cachedStore);
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: DataStore): void {
  cachedStore = store;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_FILE);
  } catch (err) {
    console.warn('Failed to persist store to disk:', err);
  }
}

export function sanitizeImageDataUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const trimmed = value.trim();
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/aistudio/')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 2_500_000) {
    return trimmed;
  }
  return undefined;
}

export function appendActivity(
  store: DataStore,
  actor: string,
  action: string,
  detail: string,
  category: ActivityLog['category']
): void {
  const entry: ActivityLog = {
    id: `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actor,
    action,
    detail,
    category,
    timeLabel: 'Just now',
    createdAt: new Date().toISOString(),
  };
  store.activityLogs = [entry, ...store.activityLogs].slice(0, 80);
}

export function resolveFieldStaffIdForUser(store: DataStore, user: AuthUser): string | undefined {
  if (user.staffId) return user.staffId;
  const linked = store.fieldStaff.find((s) => s.userId === user.id || s.name.toLowerCase() === user.name.toLowerCase());
  return linked?.id;
}

export function appendLoginHistory(
  store: DataStore,
  entry: Omit<LoginHistoryEntry, 'id' | 'at'>
): void {
  store.loginHistory = [
    {
      ...entry,
      id: `LGH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      at: new Date().toISOString(),
    },
    ...(store.loginHistory || []),
  ].slice(0, 100);
}

