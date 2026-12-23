import {
  Bell,
  Building2,
  CalendarDays,
  Camera,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CloudSun,
  Compass,
  Eye,
  FileBarChart2,
  FilePlus2,
  FolderKanban,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  MessageSquare,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  User,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NAGAR_ASSETS, PATNA_LOCATIONS } from '../../lib/assets';
import type { AlertNotification, AuthUser, DashboardModule } from '../../types';
import { NagarLogo } from '../NagarLogo';

interface PortalShellProps {
  user: AuthUser;
  activeModule: DashboardModule;
  onSelectModule: (mod: DashboardModule) => void;
  onBackHome: () => void;
  onLogout: () => void;
  selectedCity: string;
  onSelectCity: (city: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  notifications: AlertNotification[];
  isSyncing?: boolean;
  lastSyncedAt?: Date | null;
  onManualSync?: () => void;
  adminBadges?: {
    verification?: number;
    sla?: number;
    issues?: number;
  };
  fieldBadges?: {
    pendingTasks?: number;
    rework?: number;
  };
  children: ReactNode;
}

type NavItem = { id: DashboardModule; label: string; icon: typeof LayoutDashboard };

const ADMIN_NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Operations',
    items: [
      { id: 'dashboard', label: 'Command Overview', icon: LayoutDashboard },
      { id: 'gis', label: 'GIS Operations & Heatmaps', icon: MapIcon },
      { id: 'issues', label: 'Civic Issues Register', icon: MessageSquareWarning },
      { id: 'sla', label: 'SLA & Escalations', icon: Clock },
      { id: 'verification', label: 'Work Verification', icon: ClipboardCheck },
    ],
  },
  {
    heading: 'Assets & Field',
    items: [
      { id: 'field-team', label: 'Field Team Ops', icon: Users },
      { id: 'waste', label: 'Waste Management', icon: Trash2 },
      { id: 'infrastructure', label: 'Infrastructure', icon: Route },
      { id: 'projects', label: 'Projects & Budget', icon: FolderKanban },
    ],
  },
  {
    heading: 'Governance',
    items: [
      { id: 'notifications', label: 'Alerts & Broadcasts', icon: Bell },
      { id: 'analytics', label: 'Reports & Analytics', icon: FileBarChart2 },
      { id: 'transparency-admin', label: 'Transparency Portal', icon: Eye },
      { id: 'departments', label: 'Departments', icon: Building2 },
      { id: 'users', label: 'User Management', icon: UserCog },
    ],
  },
  {
    heading: 'System',
    items: [
      { id: 'audit', label: 'Audit Logs & Security', icon: ShieldCheck },
      { id: 'settings', label: 'Platform Settings', icon: Settings },
      { id: 'help', label: 'Admin Support Guide', icon: HelpCircle },
    ],
  },
];

const CITIZEN_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'report', label: 'Report an Issue', icon: FilePlus2 },
  { id: 'my-complaints', label: 'My Complaints', icon: MessageSquare },
  { id: 'track', label: 'Track Complaint', icon: Search },
  { id: 'reopen', label: 'History & Reopening', icon: RotateCcw },
  { id: 'public-map', label: 'Public GIS Map', icon: MapIcon },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'feedback', label: 'Feedback & Ratings', icon: Star },
  { id: 'transparency', label: 'Transparency Portal', icon: Eye },
  { id: 'assistant', label: 'NAGAR360 Assistant', icon: Compass },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'help', label: 'Help & Support', icon: HelpCircle },
];

const FIELD_NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Field Work',
    items: [
      { id: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard },
      { id: 'my-tasks', label: 'My Assigned Tasks', icon: ClipboardList },
      { id: 'schedule', label: 'Daily Task Schedule', icon: CalendarDays },
      { id: 'task-map', label: 'Task Map & Navigation', icon: MapIcon },
    ],
  },
  {
    heading: 'Execution & Quality',
    items: [
      { id: 'update-status', label: 'Update Work Status', icon: ClipboardCheck },
      { id: 'upload-evidence', label: 'Upload Evidence', icon: Camera },
      { id: 'checklist', label: 'Completion Checklist', icon: CheckSquare },
      { id: 'approvals', label: 'Supervisor Approvals', icon: ShieldCheck },
    ],
  },
  {
    heading: 'Shift & Account',
    items: [
      { id: 'attendance', label: 'Attendance', icon: Users },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'profile', label: 'My Profile', icon: User },
      { id: 'help', label: 'Help & Support', icon: HelpCircle },
    ],
  },
];

export function PortalShell({
  user,
  activeModule,
  onSelectModule,
  onBackHome,
  onLogout,
  selectedCity,
  onSelectCity,
  searchQuery,
  onSearchChange,
  notifications,
  isSyncing = false,
  lastSyncedAt = null,
  onManualSync,
  adminBadges,
  fieldBadges,
  children,
}: PortalShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const headerMenusRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerMenusRef.current && !headerMenusRef.current.contains(e.target as Node)) {
        setBellOpen(false);
        setProfileOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBellOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const unreadAlerts = notifications.filter((n) => !n.isResolved).length;

  const getBadgeCount = (id: DashboardModule): number => {
    if (id === 'notifications') return unreadAlerts;
    if (user.role === 'admin' && adminBadges) {
      if (id === 'verification') return adminBadges.verification || 0;
      if (id === 'sla') return adminBadges.sla || 0;
      if (id === 'issues') return adminBadges.issues || 0;
    }
    if (user.role === 'field' && fieldBadges) {
      if (id === 'my-tasks') return fieldBadges.pendingTasks || 0;
      if (id === 'approvals') return fieldBadges.rework || 0;
    }
    return 0;
  };

  const renderNavButton = (item: NavItem) => {
    const Icon = item.icon;
    const active = activeModule === item.id;
    const badgeCount = getBadgeCount(item.id);
    const badgeTone =
      item.id === 'notifications' || item.id === 'sla' || (user.role === 'field' && item.id === 'approvals')
        ? 'bg-red-500 text-white'
        : 'bg-amber-400 text-[#071B35]';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectModule(item.id);
          setMobileOpen(false);
        }}
        className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-[13px] font-medium transition-all ${
          active
            ? 'bg-[#159447] text-white shadow-sm'
            : 'text-slate-300 hover:bg-white/10 hover:text-white'
        }`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <Icon className="h-[17px] w-[17px] shrink-0" />
          <span className="truncate whitespace-nowrap">{item.label}</span>
        </span>
        {badgeCount > 0 && (
          <span
            className={`ml-2 inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums ${badgeTone}`}
          >
            {badgeCount}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#071B35] text-white">
      <div className="px-4 pt-5 pb-4">
        <NagarLogo variant="dark" compact onClick={onBackHome} />
      </div>

      {/* Role label */}
      <div className="mx-3 mb-3 flex items-center justify-between rounded-xl bg-white/8 px-3 py-2 text-[11px]">
        <span className="font-semibold text-[#4ADE80]">
          {user.role === 'admin'
            ? 'Admin Command'
            : user.role === 'citizen'
            ? 'Citizen Portal'
            : 'Field Team Portal'}
        </span>
        {user.isDemo && <span className="text-[10px] text-slate-300">Demo</span>}
      </div>

      <nav className="custom-scrollbar flex-1 overflow-y-auto px-3 pb-3">
        {user.role === 'admin' ? (
          <div className="space-y-4">
            {ADMIN_NAV_GROUPS.map((group) => (
              <div key={group.heading}>
                <p className="mb-1.5 px-3 text-[10.5px] font-semibold tracking-wide text-slate-400">
                  {group.heading}
                </p>
                <div className="space-y-0.5">{group.items.map(renderNavButton)}</div>
              </div>
            ))}
          </div>
        ) : user.role === 'field' ? (
          <div className="space-y-4">
            {FIELD_NAV_GROUPS.map((group) => (
              <div key={group.heading}>
                <p className="mb-1.5 px-3 text-[10.5px] font-semibold tracking-wide text-slate-400">
                  {group.heading}
                </p>
                <div className="space-y-0.5">{group.items.map(renderNavButton)}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1">{CITIZEN_NAV.map(renderNavButton)}</div>
        )}

        {/* Dedicated Logout item */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onLogout();
          }}
          className="mt-2 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-red-300 transition-all hover:bg-red-500/15 hover:text-red-200"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          <span>Logout</span>
        </button>
      </nav>

      {/* Atmospheric Patna Footer Card */}
      <div className="relative mt-auto h-28 overflow-hidden border-t border-white/10">
        <img
          src={NAGAR_ASSETS.heritageBuilding}
          alt="Patna landmark"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071B35] via-[#071B35]/55 to-[#071B35]/80" />
        <div className="absolute inset-x-0 bottom-0 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <MapPin className="h-3.5 w-3.5 text-[#4ADE80]" />
            <span>Patna, Bihar</span>
          </div>
          <p className="mt-0.5 pl-5 text-[10px] text-slate-300">Team CipherNova</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F8FC] text-[#071B35] dark:bg-[#061529] dark:text-slate-100">
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden w-[244px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[90] flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 z-20 rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-40 flex h-[66px] items-center justify-between gap-3 border-b border-[#E8EDF4] bg-white/95 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-[#091A31]/95">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#071B35] lg:hidden dark:border-slate-700 dark:text-white"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <select
              value={selectedCity}
              onChange={(e) => onSelectCity(e.target.value)}
              aria-label="Select Patna ward or zone"
              className="hidden max-w-[210px] truncate rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#071B35] focus:border-[#159447] focus:outline-none sm:block dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {PATNA_LOCATIONS.map((loc) => (
                <option key={loc.name} value={loc.name}>
                  {loc.label}
                </option>
              ))}
            </select>

            <div className="hidden items-center gap-2 rounded-xl bg-amber-50/80 px-3 py-1.5 text-xs xl:flex dark:bg-amber-950/30">
              <CloudSun className="h-4 w-4 text-amber-500" />
              <span className="font-bold text-[#071B35] tabular-nums dark:text-white">32°C</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Partly Cloudy</span>
            </div>

            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={
                  user.role === 'citizen'
                    ? 'Search my complaints or areas...'
                    : user.role === 'field'
                    ? 'Search assigned tasks...'
                    : 'Search by location, issue or ward...'
                }
                className="w-full rounded-full border border-[#E8EDF4] bg-[#F5F8FC] py-2 pr-4 pl-9 text-xs text-[#071B35] placeholder:text-slate-400 focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div ref={headerMenusRef} className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Live Sync Indicator & Manual Refresh */}
            {onManualSync && (
              <button
                type="button"
                onClick={onManualSync}
                title="Refresh live records"
                className="hidden items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-[#159447] transition-colors hover:bg-emerald-100 md:inline-flex dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#159447]" />
                <span className="tabular-nums">
                  {isSyncing
                    ? 'Syncing...'
                    : lastSyncedAt
                    ? `Live · ${lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'Live'}
                </span>
                <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
            )}
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setBellOpen(!bellOpen);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#071B35] transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <Bell className="h-4 w-4" />
                {unreadAlerts > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white tabular-nums">
                    {unreadAlerts}
                  </span>
                )}
              </button>
              {bellOpen && (
                <div className="absolute top-full right-0 mt-2 w-80 rounded-2xl border border-[#E8EDF4] bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-[#0D213B]">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="text-xs font-bold">Recent Alerts</span>
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        onSelectModule('notifications');
                      }}
                      className="text-[11px] font-semibold text-[#159447]"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {notifications.slice(0, 4).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setBellOpen(false);
                          onSelectModule('notifications');
                        }}
                        className="w-full rounded-xl bg-[#F8FAFC] p-2.5 text-left text-xs transition-colors hover:bg-emerald-50/60 dark:bg-slate-800/70 dark:hover:bg-slate-800"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold">{n.title}</span>
                          <span className="shrink-0 text-[10px] text-slate-400">{n.timeLabel}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-300">
                          {n.message}
                        </p>
                      </button>
                    ))}
                    {notifications.length === 0 && (
                      <p className="py-3 text-center text-xs text-slate-400">No recent alerts.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Strictly Isolated User Profile Dropdown (No cross-role switcher) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setBellOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#071B35] text-xs font-bold text-white dark:bg-[#159447]">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="hidden leading-tight sm:block">
                  <p className="text-xs font-bold text-[#071B35] dark:text-white">{user.name}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">{user.designation}</p>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
              </button>

              {profileOpen && (
                <div className="absolute top-full right-0 mt-2 w-56 rounded-2xl border border-[#E8EDF4] bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-[#0D213B]">
                  <div className="px-3 py-2">
                    <p className="truncate text-xs font-bold text-[#071B35] dark:text-white">{user.name}</p>
                    <p className="truncate text-[10.5px] text-slate-500">{user.email}</p>
                    <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-semibold text-[#159447] capitalize">
                      Role: {user.role === 'field' ? 'Field Team' : user.role}
                    </span>
                  </div>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  {user.role !== 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onSelectModule('profile');
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#F5F8FC] dark:hover:bg-slate-800"
                    >
                      <User className="h-4 w-4 text-slate-500" />
                      My Profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onBackHome();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#F5F8FC] dark:hover:bg-slate-800"
                  >
                    <Home className="h-4 w-4 text-slate-500" />
                    Public Homepage
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Showcase Demo Mode Notice Banner */}
        {user.isDemo && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11.5px] font-semibold text-amber-900 sm:px-6">
            <span>
              SHOWCASE DEMO PREVIEW (Read-Only Sample Data) — Changes made in real Citizen, Field, or Admin accounts never appear here.
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-lg bg-[#071B35] px-3 py-1 text-[10.5px] font-bold text-white hover:bg-[#159447]"
            >
              Exit Demo &amp; Sign In
            </button>
          </div>
        )}

        {/* Scrollable Workspace Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-5 lg:p-6">
          {children}
          <footer className="no-print mt-8 flex flex-col items-center justify-between gap-1 border-t border-slate-200/80 pt-4 text-[11px] text-slate-500 sm:flex-row dark:border-slate-800 dark:text-slate-400">
            <p>
              Created by <strong className="text-[#159447]">Team CipherNova</strong> · Designed by{' '}
              <strong className="text-[#071B35] dark:text-slate-200">Krishna Kumar Gupta &amp; Minakshi Mishra</strong>
            </p>
            <p>© 2026 NAGAR360 · Patna Smart Civic Platform</p>
          </footer>
        </main>
      </div>
    </div>
  );
}
