import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FolderKanban,
  Hourglass,
  Map as MapIcon,
  MessageSquareWarning,
  RotateCcw,
  Route,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NAGAR_ASSETS, PATNA_LOCATIONS } from '../../lib/assets';
import type {
  ActivityLog,
  AlertNotification,
  AttendanceRecord,
  CityProject,
  Complaint,
  DashboardModule,
  Department,
  FieldStaff,
  FieldTask,
  ManagedUser,
  WardBoundary,
  WasteVehicle,
} from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type MapMarkerItem } from '../PatnaMap';

interface OverviewModuleProps {
  adminName?: string;
  complaints: Complaint[];
  fieldTasks?: FieldTask[];
  fieldStaff?: FieldStaff[];
  attendanceHistory?: AttendanceRecord[];
  managedUsers?: ManagedUser[];
  departments?: Department[];
  wasteVehicles?: WasteVehicle[];
  projects?: CityProject[];
  notifications?: AlertNotification[];
  activityLogs: ActivityLog[];
  wards: WardBoundary[];
  selectedCity: string;
  searchQuery: string;
  onSelectModule: (mod: DashboardModule) => void;
}

function isSlaOverdue(c: Complaint): boolean {
  if (c.status === 'Resolved' || c.status === 'Rejected' || !c.slaDeadline) return false;
  return new Date(c.slaDeadline).getTime() < Date.now();
}

export function OverviewModule({
  adminName = 'Administrator',
  complaints,
  fieldTasks = [],
  fieldStaff = [],
  attendanceHistory = [],
  managedUsers = [],
  departments = [],
  wasteVehicles = [],
  projects = [],
  notifications = [],
  activityLogs,
  wards,
  selectedCity,
  searchQuery,
  onSelectModule,
}: OverviewModuleProps) {
  const [mapFilter, setMapFilter] = useState('All Issues');
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('streets');

  const loc = PATNA_LOCATIONS.find((l) => l.name === selectedCity) || PATNA_LOCATIONS[0];

  const metrics = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const inProgress = complaints.filter((c) =>
      ['Assigned', 'In Progress', 'Work Completed'].includes(c.status)
    ).length;
    const pending = complaints.filter((c) =>
      ['Submitted', 'Under Review'].includes(c.status)
    ).length;
    const criticalOpen = complaints.filter(
      (c) => c.priority === 'Critical' && c.status !== 'Resolved' && c.status !== 'Rejected'
    ).length;
    const overdue = complaints.filter(isSlaOverdue).length;
    const reopenRequests = complaints.filter(
      (c) => c.reopenRequested && c.reopenDecision === 'Pending'
    ).length;
    const pendingVerification = fieldTasks.filter(
      (t) => t.status === 'Work Completed' || t.supervisorStatus === 'Pending Review'
    ).length;
    const onDutyStaff = fieldStaff.filter((s) => s.status === 'On Duty').length;
    const activeVehicles = wasteVehicles.filter(
      (v) => v.status === 'On Route' || v.status === 'Collecting Waste'
    ).length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    const unreadAlerts = notifications.filter((n) => !n.isResolved).length;
    const ratedComplaints = complaints.filter((c) => typeof c.citizenRating === 'number');
    const avgRating =
      ratedComplaints.length > 0
        ? (ratedComplaints.reduce((sum, c) => sum + (c.citizenRating || 0), 0) / ratedComplaints.length).toFixed(1)
        : null;
    const citizenUsers = managedUsers.filter((u) => u.role === 'citizen').length;
    const todayStr = new Date().toISOString().slice(0, 10);
    const checkInsToday = attendanceHistory.filter((a) => a.date === todayStr).length;

    return {
      total,
      resolved,
      inProgress,
      pending,
      criticalOpen,
      overdue,
      reopenRequests,
      pendingVerification,
      onDutyStaff,
      activeVehicles,
      resolutionRate,
      unreadAlerts,
      ratedCount: ratedComplaints.length,
      avgRating,
      citizenUsers,
      checkInsToday,
    };
  }, [complaints, fieldTasks, fieldStaff, wasteVehicles, notifications, managedUsers, attendanceHistory]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { category: string; open: number; resolved: number }>();
    complaints.forEach((c) => {
      const key =
        c.category === 'Waterlogging' || c.category === 'Drainage Problems'
          ? 'Water & Drain'
          : c.category === 'Garbage Overflow'
          ? 'Waste'
          : c.category === 'Road Damage'
          ? 'Roads'
          : c.category === 'Streetlight Failure'
          ? 'Lights'
          : 'Other';
      const entry = map.get(key) || { category: key, open: 0, resolved: 0 };
      if (c.status === 'Resolved') entry.resolved += 1;
      else entry.open += 1;
      map.set(key, entry);
    });
    return Array.from(map.values());
  }, [complaints]);

  const statusDonut = useMemo(() => {
    const rows = [
      { name: 'Resolved', value: metrics.resolved, color: '#159447' },
      { name: 'In Progress', value: metrics.inProgress, color: '#2563EB' },
      { name: 'Pending', value: metrics.pending, color: '#D97706' },
    ].filter((r) => r.value > 0);
    return rows.length > 0 ? rows : [{ name: 'No Data', value: 1, color: '#CBD5E1' }];
  }, [metrics]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      const matchesSearch =
        !q ||
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.ward.toLowerCase().includes(q) ||
        c.locationName.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (mapFilter === 'All Issues') return true;
      if (mapFilter === 'Waterlogging')
        return c.category === 'Waterlogging' || c.category === 'Drainage Problems';
      if (mapFilter === 'Waste') return c.category === 'Garbage Overflow';
      if (mapFilter === 'Road Damage') return c.category === 'Road Damage';
      return (
        c.category === 'Streetlight Failure' ||
        c.category === 'Public Infrastructure' ||
        c.category === 'Other Issues'
      );
    });
  }, [complaints, searchQuery, mapFilter]);

  const markers: MapMarkerItem[] = useMemo(
    () =>
      filteredComplaints.map((c) => ({
        id: c.id,
        lat: c.lat,
        lng: c.lng,
        title: c.title,
        subtitle: `${c.ward} · ${c.locationName}`,
        badge: c.priority,
        meta: c.status,
        color:
          c.status === 'Resolved'
            ? 'green'
            : c.priority === 'Critical'
            ? 'red'
            : c.priority === 'High'
            ? 'orange'
            : 'blue',
        symbol: c.status === 'Resolved' ? '✓' : '!',
      })),
    [filteredComplaints]
  );

  const recentFeedback = useMemo(
    () =>
      complaints
        .filter((c) => typeof c.citizenRating === 'number' || c.citizenFeedback)
        .slice(0, 3),
    [complaints]
  );

  const priorityQueue = useMemo(() => {
    const score = (c: Complaint) => {
      if (c.status === 'Resolved' || c.status === 'Rejected') return 0;
      if (isSlaOverdue(c)) return 5;
      if (c.priority === 'Critical') return 4;
      if (c.reopenRequested && c.reopenDecision === 'Pending') return 4;
      if (c.priority === 'High') return 3;
      return 2;
    };
    return [...complaints].sort((a, b) => score(b) - score(a)).slice(0, 4);
  }, [complaints]);

  const urgentItems = [
    {
      label: 'Pending Work Verifications',
      count: metrics.pendingVerification,
      detail: 'Field evidence ready for review',
      mod: 'verification' as DashboardModule,
      icon: ClipboardCheck,
      tone: 'text-amber-700 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-300',
    },
    {
      label: 'SLA Overdue Issues',
      count: metrics.overdue,
      detail: 'Exceeded target resolution deadline',
      mod: 'sla' as DashboardModule,
      icon: Clock,
      tone: 'text-red-700 bg-red-50 dark:bg-red-950/30 dark:text-red-300',
    },
    {
      label: 'Citizen Reopen Requests',
      count: metrics.reopenRequests,
      detail: 'Awaiting administrator decision',
      mod: 'sla' as DashboardModule,
      icon: RotateCcw,
      tone: 'text-blue-700 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-300',
    },
    {
      label: 'Open Critical Alerts',
      count: metrics.unreadAlerts,
      detail: 'Active notifications across wards',
      mod: 'notifications' as DashboardModule,
      icon: AlertTriangle,
      tone: 'text-[#071B35] bg-slate-100 dark:bg-slate-800 dark:text-slate-200',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Executive Command Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#071B35] text-white">
        <img
          src={NAGAR_ASSETS.heroAerial}
          alt="Patna aerial city command view"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071B35] via-[#071B35]/90 to-[#071B35]/55" />
        <div className="relative z-10 flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#4ADE80]">
              Patna Municipal Command Center · {wards.length} Pilot Wards · Live Records
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-3xl">
              Welcome back, {adminName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-200">
              Monitor live civic reports, verify field evidence, manage SLA escalations, and coordinate Patna departments from one workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onSelectModule('verification')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#159447] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#117a3a] whitespace-nowrap"
            >
              <ClipboardCheck className="h-4 w-4" />
              Review Queue ({metrics.pendingVerification})
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('issues')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 whitespace-nowrap"
            >
              <MessageSquareWarning className="h-4 w-4" />
              Manage Issues
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('gis')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 whitespace-nowrap"
            >
              <MapIcon className="h-4 w-4" />
              Open GIS
            </button>
          </div>
        </div>
      </section>

      {/* Primary KPI Row (100% live counts from current store) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Complaints"
          value={metrics.total}
          trend={metrics.criticalOpen > 0 ? `${metrics.criticalOpen} critical` : 'Nominal'}
          trendPositive={metrics.criticalOpen === 0}
          icon={AlertTriangle}
          tone="blue"
          onClick={() => onSelectModule('issues')}
        />
        <KpiCard
          title="Resolved Issues"
          value={metrics.resolved}
          trend={`${metrics.resolutionRate}% rate`}
          trendPositive
          icon={CheckCircle2}
          tone="green"
          onClick={() => onSelectModule('issues')}
        />
        <KpiCard
          title="In Progress / Assigned"
          value={metrics.inProgress}
          trend={`${metrics.onDutyStaff}/${fieldStaff.length || 0} on duty`}
          trendPositive={metrics.onDutyStaff > 0}
          icon={Clock}
          tone="orange"
          onClick={() => onSelectModule('field-team')}
        />
        <KpiCard
          title="Awaiting Review"
          value={metrics.pending}
          trend={metrics.overdue > 0 ? `${metrics.overdue} overdue` : 'On SLA'}
          trendPositive={metrics.overdue === 0}
          icon={Hourglass}
          tone="purple"
          onClick={() => onSelectModule('sla')}
        />
      </div>

      {/* Actionable Attention Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {urgentItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelectModule(item.mod)}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#E8EDF4] bg-white p-4 text-left transition-colors hover:border-[#159447]/50 hover:bg-[#F8FAFC] dark:border-slate-800 dark:bg-[#0D213B] dark:hover:bg-slate-800/60"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#071B35] dark:text-white">
                    {item.label}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {item.detail}
                  </p>
                </div>
              </div>
              <span className="font-display text-xl font-bold text-[#071B35] tabular-nums dark:text-white">
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Operations Row: GIS Map + Priority Queue + Activity Feed */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                City GIS Operations Map
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Showing {filteredComplaints.length} mapped complaints · {loc.label}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F5F8FC] p-1 dark:bg-slate-900">
              {['All Issues', 'Waterlogging', 'Waste', 'Road Damage', 'Others'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setMapFilter(tab)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    mapFilter === tab
                      ? 'bg-[#159447] text-white'
                      : 'text-slate-600 hover:text-[#071B35] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <PatnaMap
              center={[loc.lat, loc.lng]}
              zoom={loc.zoom}
              styleMode={mapStyle}
              markers={markers}
              wards={wards}
              showWards
              heightClass="h-[340px]"
            />
            <div className="absolute top-3 right-3 z-[400] flex overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setMapStyle('streets')}
                className={`px-3 py-1.5 text-[11px] font-semibold ${
                  mapStyle === 'streets'
                    ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                    : 'text-[#071B35] dark:text-slate-200'
                }`}
              >
                Street
              </button>
              <button
                type="button"
                onClick={() => setMapStyle('satellite')}
                className={`px-3 py-1.5 text-[11px] font-semibold ${
                  mapStyle === 'satellite'
                    ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                    : 'text-[#071B35] dark:text-slate-200'
                }`}
              >
                Satellite
              </button>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
            Click any ward pin to inspect status and priority across Patna pilot records.
          </p>
        </div>

        {/* Priority Queue */}
        <div className="flex flex-col rounded-2xl bg-[#071B35] p-4 text-white xl:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">Priority Queue</h2>
            <button
              type="button"
              onClick={() => onSelectModule('sla')}
              className="text-[11px] font-semibold text-[#4ADE80] hover:underline whitespace-nowrap"
            >
              SLA View →
            </button>
          </div>
          <div className="flex-1 divide-y divide-white/10">
            {priorityQueue.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-300">
                No complaints currently in queue.
              </p>
            ) : (
              priorityQueue.map((item) => {
                const overdue = isSlaOverdue(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectModule('issues')}
                    className="flex w-full items-start gap-3 py-3 text-left transition-opacity hover:opacity-90"
                  >
                    <img
                      src={item.imageUrl || NAGAR_ASSETS.waterloggingRoad}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-lg object-cover bg-slate-800"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-300">
                        <span className="font-mono text-[#4ADE80]">{item.id}</span> · {item.ward}
                      </p>
                      <p className="mt-0.5 text-[10.5px] font-medium text-slate-300">
                        <span className={overdue || item.priority === 'Critical' ? 'text-red-300' : 'text-amber-300'}>
                          {overdue ? 'SLA Overdue' : item.priority}
                        </span>
                        {' · '}
                        {item.status}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
          <button
            type="button"
            onClick={() => onSelectModule('issues')}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
          >
            Open Full Register <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Recent Operational Activity */}
        <div className="flex flex-col rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-3 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => onSelectModule('audit')}
              className="text-[11px] font-semibold text-[#159447] hover:underline whitespace-nowrap"
            >
              Audit Log →
            </button>
          </div>
          <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
            {activityLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="py-2.5">
                <p className="truncate text-xs font-semibold text-[#071B35] dark:text-white">
                  {log.action}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {log.actor} · {log.detail}
                </p>
                <p className="mt-0.5 text-[10.5px] text-slate-400 tabular-nums">
                  {log.category} · {log.timeLabel}
                </p>
              </div>
            ))}
            {activityLogs.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">
                No recent operational events recorded.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Analytics Row: Category Breakdown + Status Distribution + Command Shortcuts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                Complaints by Category
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Open vs. resolved records from current database
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectModule('analytics')}
              className="text-[11px] font-semibold text-[#159447] hover:underline whitespace-nowrap"
            >
              Analytics →
            </button>
          </div>
          <div className="h-[210px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={210}>
              <BarChart data={categoryBreakdown} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                <Bar dataKey="open" name="Open" fill="#D97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#159447" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-3 dark:border-slate-800 dark:bg-[#0D213B]">
          <div>
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Resolution Mix
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {metrics.activeVehicles}/{wasteVehicles.length || 0} waste vehicles active
            </p>
          </div>
          <div className="my-2 flex items-center gap-4">
            <div className="relative h-32 w-32 shrink-0 min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={128}>
                <PieChart>
                  <Pie data={statusDonut} dataKey="value" innerRadius={40} outerRadius={58} strokeWidth={0}>
                    {statusDonut.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-bold text-[#071B35] tabular-nums dark:text-white">
                  {metrics.resolutionRate}%
                </span>
                <span className="text-[10px] text-slate-500">Resolved</span>
              </div>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Resolved</span>
                <span className="font-bold text-[#159447] tabular-nums">{metrics.resolved}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">In Progress</span>
                <span className="font-bold text-blue-600 tabular-nums dark:text-blue-400">{metrics.inProgress}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Pending</span>
                <span className="font-bold text-amber-600 tabular-nums dark:text-amber-400">{metrics.pending}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectModule('transparency-admin')}
            className="w-full rounded-xl border border-slate-200 py-2 text-[11px] font-semibold text-[#071B35] transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
          >
            Manage Public Transparency →
          </button>
        </div>

        {/* Admin Quick Modules */}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <h2 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Admin Command Modules
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'User Access', desc: 'Roles & passwords', icon: UserCog, mod: 'users' as DashboardModule },
              { label: 'Departments', desc: `${departments.length} active units`, icon: Building2, mod: 'departments' as DashboardModule },
              { label: 'Waste Fleet', desc: `${wasteVehicles.length} vehicles`, icon: Trash2, mod: 'waste' as DashboardModule },
              { label: 'Infrastructure', desc: 'Roads & drains', icon: Route, mod: 'infrastructure' as DashboardModule },
              { label: 'Projects', desc: `${projects.length} tracked`, icon: FolderKanban, mod: 'projects' as DashboardModule },
              { label: 'Audit & Security', desc: 'Logs & backups', icon: ShieldCheck, mod: 'audit' as DashboardModule },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onSelectModule(item.mod)}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-[#F8FAFC] p-2.5 text-left transition-colors hover:border-[#159447]/40 hover:bg-emerald-50/40 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:bg-slate-800"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#071B35] dark:bg-slate-800 dark:text-[#4ADE80]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#071B35] dark:text-white">
                      {item.label}
                    </p>
                    <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Department Resolution Health + Active Projects Snapshot */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Department Performance Overview
            </h2>
            <button
              type="button"
              onClick={() => onSelectModule('departments')}
              className="text-[11px] font-semibold text-[#159447] hover:underline whitespace-nowrap"
            >
              Manage All →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 font-semibold">Department</th>
                  <th className="py-2 text-right font-semibold">Staff</th>
                  <th className="py-2 text-right font-semibold">Active</th>
                  <th className="py-2 pl-4 font-semibold">Resolution Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {departments.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                    <td className="py-2.5">
                      <p className="font-semibold text-[#071B35] dark:text-white">{d.name}</p>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        {d.code} · {d.headName}
                      </p>
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {d.staffCount}
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                      {d.activeIssues}
                    </td>
                    <td className="py-2.5 pl-4">
                      <div className="flex items-center gap-2.5">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              d.resolvedRate >= 80
                                ? 'bg-[#159447]'
                                : d.resolvedRate >= 60
                                ? 'bg-amber-500'
                                : 'bg-red-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, d.resolvedRate))}%` }}
                          />
                        </div>
                        <span className="w-9 text-right font-semibold tabular-nums text-[#071B35] dark:text-white">
                          {d.resolvedRate}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
                {departments.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      No departments configured yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Active Municipal Projects
            </h2>
            <button
              type="button"
              onClick={() => onSelectModule('projects')}
              className="text-[11px] font-semibold text-[#159447] hover:underline whitespace-nowrap"
            >
              View Projects →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {projects.slice(0, 4).map((p) => (
              <div key={p.id} className="py-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <p className="truncate font-semibold text-[#071B35] dark:text-white">{p.name}</p>
                  <span className="shrink-0 font-semibold tabular-nums text-[#071B35] dark:text-white">
                    {p.progress}%
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {p.department} · {p.ward} · ₹{p.budgetCr} Cr · {p.status}
                </p>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      p.status === 'Delayed' ? 'bg-amber-500' : 'bg-[#159447]'
                    }`}
                    style={{ width: `${p.progress}%` }}
                  />
                </div>
              </div>
            ))}
            {projects.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">
                No municipal projects added yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Live Citizen & Field Pulse */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500 fill-amber-400" />
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                Latest Citizen Ratings &amp; Feedback
              </h2>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#159447] dark:bg-emerald-950/40 dark:text-emerald-300">
              {metrics.avgRating ? `★ ${metrics.avgRating} (${metrics.ratedCount})` : 'No ratings yet'}
            </span>
          </div>
          {recentFeedback.length === 0 ? (
            <p className="rounded-xl bg-[#F8FAFC] p-4 text-xs text-slate-500 dark:bg-slate-900">
              Citizen ratings and feedback comments automatically appear here once resolved complaints are rated.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentFeedback.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectModule('issues')}
                  className="w-full rounded-xl border border-slate-100 bg-[#F8FAFC] p-3 text-left text-xs transition-colors hover:border-[#159447]/40 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-[#071B35] dark:text-white">
                      {c.reportedBy} · <span className="font-mono text-[#159447]">{c.id}</span>
                    </span>
                    <span className="shrink-0 font-bold text-amber-500">
                      {'★'.repeat(c.citizenRating || 0)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-[11px] text-slate-600 dark:text-slate-300">
                    {c.citizenFeedback || c.title}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#159447]" />
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                Field Attendance &amp; Citizen Accounts
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectModule('field-team')}
              className="text-[11px] font-semibold text-[#159447] hover:underline whitespace-nowrap"
            >
              Attendance Log →
            </button>
          </div>
          <div className="mb-3 grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="rounded-xl bg-[#F5F8FC] p-2.5 dark:bg-slate-900">
              <p className="font-display text-lg font-bold text-[#071B35] tabular-nums dark:text-white">
                {metrics.citizenUsers || managedUsers.length}
              </p>
              <p className="text-[10.5px] text-slate-500">
                {metrics.citizenUsers ? 'Registered Citizens' : 'Demo Mode'}
              </p>
            </div>
            <div className="rounded-xl bg-[#F5F8FC] p-2.5 dark:bg-slate-900">
              <p className="font-display text-lg font-bold text-[#159447] tabular-nums">
                {metrics.checkInsToday}
              </p>
              <p className="text-[10.5px] text-slate-500">Check-Ins Today</p>
            </div>
            <div className="rounded-xl bg-[#F5F8FC] p-2.5 dark:bg-slate-900">
              <p className="font-display text-lg font-bold text-blue-600 tabular-nums dark:text-blue-400">
                {attendanceHistory.length}
              </p>
              <p className="text-[10.5px] text-slate-500">Total Logs</p>
            </div>
          </div>
          <div className="space-y-1.5 text-xs">
            {attendanceHistory.slice(0, 3).map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2 dark:bg-slate-900/60"
              >
                <span className="truncate font-semibold text-[#071B35] dark:text-white">
                  {rec.staffName}
                </span>
                <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
                  {rec.date} · In {rec.checkIn || '—'}{rec.checkOut ? ` / Out ${rec.checkOut}` : ''}
                </span>
              </div>
            ))}
            {attendanceHistory.length === 0 && (
              <p className="py-2 text-center text-[11px] text-slate-500">
                No field check-ins recorded yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Subtle footer helper link */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8EDF4] pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" />
          Field workforce: {metrics.onDutyStaff} on duty of {fieldStaff.length} staff ·{' '}
          {fieldTasks.length} total tasks
        </span>
        <button
          type="button"
          onClick={() => onSelectModule('analytics')}
          className="inline-flex items-center gap-1 font-semibold text-[#159447] hover:underline"
        >
          <BarChart3 className="h-3.5 w-3.5" /> Open Full Reports &amp; Exports
        </button>
      </div>
    </div>
  );
}
