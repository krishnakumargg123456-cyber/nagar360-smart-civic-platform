import {
  CheckCircle2,
  ClipboardList,
  Download,
  MapPin,
  Plus,
  Search,
  Upload,
  UserCheck,
  Users,
  X,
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
import { api } from '../../lib/api';
import { NAGAR_ASSETS } from '../../lib/assets';
import { downloadCsv } from '../../lib/export';
import { PATNA_WARD_OPTIONS } from '../../lib/patnaWards';
import type { AttendanceRecord, AuthUser, Complaint, FieldStaff, FieldTask } from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type MapMarkerItem } from '../PatnaMap';

interface FieldTeamModuleProps {
  user: AuthUser;
  staff: FieldStaff[];
  tasks: FieldTask[];
  complaints?: Complaint[];
  attendanceHistory?: AttendanceRecord[];
  onRefresh: () => Promise<void>;
}

const ALL_WARDS = PATNA_WARD_OPTIONS;

export function FieldTeamModule({
  user,
  staff,
  tasks,
  complaints = [],
  attendanceHistory = [],
  onRefresh,
}: FieldTeamModuleProps) {
  const [selectedStaffId, setSelectedStaffId] = useState<string>(staff[0]?.id || '');
  const [search, setSearch] = useState('');
  const [taskFilter, setTaskFilter] = useState<'All' | FieldTask['status']>('All');
  const [showAssign, setShowAssign] = useState(false);
  const [activeTask, setActiveTask] = useState<FieldTask | null>(null);
  const [taskNotes, setTaskNotes] = useState('');
  const [afterPhoto, setAfterPhoto] = useState<string | undefined>(undefined);
  const [newTask, setNewTask] = useState({
    title: '',
    location: 'Kankarbagh, Ward 14',
    ward: 'Ward 14',
    assignedToId: staff[0]?.id || '',
    complaintId: '',
    priority: 'High',
  });
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedStaff = staff.find((s) => s.id === selectedStaffId) || staff[0];
  const openComplaints = complaints.filter(
    (c) => c.status !== 'Resolved' && c.status !== 'Rejected'
  );

  const metrics = useMemo(() => {
    const onDuty = staff.filter((s) => s.status === 'On Duty').length;
    const completed = tasks.filter(
      (t) => t.status === 'Work Completed' || t.status === 'Verified'
    ).length;
    const pendingReview = tasks.filter((t) => t.status === 'Work Completed').length;
    const presentCount = staff.filter((s) => s.attendance === 'Present').length;
    const absentCount = staff.filter((s) => s.attendance === 'Absent').length;
    const leaveCount = staff.filter((s) => s.attendance === 'On Leave').length;
    return { onDuty, completed, pendingReview, presentCount, absentCount, leaveCount };
  }, [staff, tasks]);

  const attendanceDonut = useMemo(() => {
    const rows = [
      { name: 'Present', value: metrics.presentCount, color: '#159447' },
      { name: 'Absent', value: metrics.absentCount, color: '#D97706' },
      { name: 'On Leave', value: metrics.leaveCount, color: '#2563EB' },
    ].filter((r) => r.value > 0);
    return rows.length > 0 ? rows : [{ name: 'No Data', value: 1, color: '#CBD5E1' }];
  }, [metrics]);

  const workloadData = useMemo(() => {
    return staff.slice(0, 8).map((s) => ({
      name: s.name.split(' ')[0],
      assigned: s.tasksAssigned,
      completed: s.tasksCompleted,
    }));
  }, [staff]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (taskFilter !== 'All' && t.status !== taskFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q) ||
        t.assignedToName.toLowerCase().includes(q) ||
        (t.complaintId || '').toLowerCase().includes(q)
      );
    });
  }, [tasks, taskFilter, search]);

  const markers: MapMarkerItem[] = useMemo(
    () => [
      ...staff.map((s) => ({
        id: s.id,
        lat: s.lat,
        lng: s.lng,
        title: `${s.name} (${s.designation})`,
        subtitle: `${s.team} · ${s.lastPing}`,
        badge: s.status,
        color: 'blue' as const,
        symbol: s.name[0],
      })),
      ...filteredTasks.map((t) => ({
        id: t.id,
        lat: t.lat,
        lng: t.lng,
        title: t.title,
        subtitle: `${t.location} · ${t.assignedToName}`,
        badge: t.status,
        color:
          t.status === 'Work Completed' || t.status === 'Verified'
            ? ('green' as const)
            : t.priority === 'Critical'
            ? ('red' as const)
            : ('orange' as const),
        symbol: '!',
      })),
    ],
    [staff, filteredTasks]
  );

  const handleAssignTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    try {
      await api.createFieldTask({
        ...newTask,
        assignedToId: newTask.assignedToId || staff[0]?.id,
        complaintId: newTask.complaintId || undefined,
      });
      await onRefresh();
      setShowAssign(false);
      setNewTask({ ...newTask, title: '', complaintId: '' });
      setToast({ type: 'ok', text: 'Task dispatched to field team member.' });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to assign task.',
      });
    }
  };

  const handleUpdateTask = async (status: FieldTask['status']) => {
    if (!activeTask) return;
    setToast(null);
    try {
      await api.updateFieldTask(activeTask.id, {
        status,
        notes: taskNotes || undefined,
        adminReviewNote: status === 'Verified' || status === 'Rejected' ? taskNotes || undefined : undefined,
        afterImageUrl: afterPhoto,
      });
      await onRefresh();
      setActiveTask(null);
      setTaskNotes('');
      setAfterPhoto(undefined);
      setToast({ type: 'ok', text: `Task ${activeTask.id} updated to ${status}.` });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update task.',
      });
    }
  };

  const handleToggleDuty = async (s: FieldStaff) => {
    const nextStatus = s.status === 'On Duty' ? 'Idle' : 'On Duty';
    try {
      await api.updateAttendance(s.id, { status: nextStatus });
      await onRefresh();
      setToast({ type: 'ok', text: `${s.name} marked ${nextStatus}.` });
    } catch {
      setToast({ type: 'err', text: 'Unable to update duty status.' });
    }
  };

  const handleEvidenceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setToast({ type: 'err', text: 'Please select a PNG, JPG, or WEBP image.' });
      return;
    }
    if (file.size > 1_800_000) {
      setToast({ type: 'err', text: 'Image must be smaller than 1.8 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAfterPhoto(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleExport = () => {
    downloadCsv(
      `nagar360-field-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Task ID', 'Linked Complaint', 'Title', 'Ward', 'Location', 'Assigned Staff', 'Priority', 'Status', 'Due'],
      filteredTasks.map((t) => [
        t.id,
        t.complaintId || '',
        t.title,
        t.ward,
        t.location,
        t.assignedToName,
        t.priority,
        t.status,
        t.dueText,
      ])
    );
  };

  const presentPct = staff.length > 0 ? Math.round((metrics.presentCount / staff.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Field Team Operations
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track live Patna field personnel, dispatch linked complaint tasks, and review completion submissions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-[#0D213B] dark:text-white whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Export Tasks CSV
          </button>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => setShowAssign(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#117a3a] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" /> Assign Task
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            toast.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-[#159447] dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="underline">Dismiss</button>
        </div>
      )}

      {/* Honest Live KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard title="Field Staff" value={staff.length} icon={Users} tone="blue" />
        <KpiCard title="On Duty Now" value={metrics.onDuty} icon={UserCheck} tone="green" />
        <KpiCard title="Total Tasks" value={tasks.length} icon={ClipboardList} tone="orange" />
        <KpiCard title="Completed / Verified" value={metrics.completed} trend={metrics.pendingReview > 0 ? `${metrics.pendingReview} to review` : undefined} trendPositive={metrics.pendingReview === 0} icon={CheckCircle2} tone="purple" />
      </div>

      {/* Main 3-Column Row */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Field Team Directory */}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-3 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Staff Directory
            </h2>
            <span className="text-[11px] font-semibold text-[#159447] tabular-nums">{staff.length} Total</span>
          </div>
          <div className="space-y-2">
            {staff.map((s) => (
              <div
                key={s.id}
                onClick={() => setSelectedStaffId(s.id)}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 transition-colors ${
                  selectedStaff?.id === s.id
                    ? 'border-[#159447] bg-emerald-50/50 dark:bg-emerald-950/30'
                    : 'border-slate-100 hover:bg-[#F8FAFC] dark:border-slate-800'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#071B35] text-xs font-bold text-white dark:bg-[#159447]">
                    {s.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#071B35] dark:text-white">{s.name}</p>
                    <p className="truncate text-[10.5px] text-slate-500">{s.ward} · {s.tasksCompleted}/{s.tasksAssigned} done</p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleDuty(s);
                      }}
                      className="mt-0.5 text-[10.5px] font-semibold text-[#159447] hover:underline"
                    >
                      {s.status} · Toggle
                    </button>
                  </div>
                </div>
                <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
              </div>
            ))}
            {staff.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">No field staff records found.</p>
            )}
          </div>
        </div>

        {/* Live Field Map */}
        <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Operations Map
            </h2>
            <span className="truncate text-[11px] font-medium text-[#159447]">
              Focus: {selectedStaff?.name || 'Patna'}
            </span>
          </div>
          <PatnaMap
            center={selectedStaff ? [selectedStaff.lat, selectedStaff.lng] : [25.6093, 85.1376]}
            zoom={14}
            markers={markers}
            styleMode="satellite"
            heightClass="h-[360px]"
          />
        </div>

        {/* Tasks List */}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                Assigned Tasks
              </h2>
              <span className="text-[11px] text-slate-500 tabular-nums">{filteredTasks.length} shown</span>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter tasks..."
                  className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-1.5 pr-2.5 pl-8 text-[11px] focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <select
                value={taskFilter}
                onChange={(e) => setTaskFilter(e.target.value as 'All' | FieldTask['status'])}
                aria-label="Filter task status"
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="All">All</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Work Completed">Work Completed</option>
                <option value="Verified">Verified</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
            {filteredTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTask(t);
                  setTaskNotes(t.adminReviewNote || t.notes || '');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-2.5 text-left transition-colors hover:border-[#159447] dark:border-slate-800 dark:bg-slate-900/60"
              >
                <img
                  src={t.beforeImageUrl || NAGAR_ASSETS.waterloggingRoad}
                  alt={t.title}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 shrink-0 rounded-lg object-cover bg-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#071B35] dark:text-white">{t.title}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {t.assignedToName} · {t.ward}
                  </p>
                  <p className="mt-0.5 text-[10.5px] font-medium">
                    <span
                      className={
                        t.status === 'Verified' || t.status === 'Work Completed'
                          ? 'text-[#159447]'
                          : t.status === 'Rejected'
                          ? 'text-red-600'
                          : 'text-amber-600'
                      }
                    >
                      {t.status}
                    </span>
                    <span className="text-slate-400"> · {t.priority} · {t.dueText}</span>
                  </p>
                </div>
              </button>
            ))}
            {filteredTasks.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">No tasks match your filter.</p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Charts (Live Data) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Staff Task Workload
          </h3>
          <div className="h-[200px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
              <BarChart data={workloadData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                <Bar dataKey="assigned" name="Assigned" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#159447" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Staff Attendance Status
          </h3>
          <div className="flex items-center gap-6">
            <div className="relative h-36 w-36 shrink-0 min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={144}>
                <PieChart>
                  <Pie data={attendanceDonut} dataKey="value" innerRadius={42} outerRadius={62} strokeWidth={0}>
                    {attendanceDonut.map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-bold tabular-nums">{presentPct}%</span>
                <span className="text-[10px] text-slate-500">Present</span>
              </div>
            </div>
            <div className="flex-1 space-y-2.5 text-xs">
              <div className="flex justify-between"><span>Present</span><span className="font-bold text-[#159447] tabular-nums">{metrics.presentCount}</span></div>
              <div className="flex justify-between"><span>Absent</span><span className="font-bold text-amber-600 tabular-nums">{metrics.absentCount}</span></div>
              <div className="flex justify-between"><span>On Leave</span><span className="font-bold text-blue-600 tabular-nums">{metrics.leaveCount}</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Field Attendance Check-In / Check-Out Log */}
      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Live Field Attendance Log
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Automatically recorded whenever any Field Team member checks in or checks out ({attendanceHistory.length} total logs)
            </p>
          </div>
          {attendanceHistory.length > 0 && (
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `nagar360-attendance-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Record ID', 'Staff Name', 'Date', 'Check In', 'Check Out', 'Status'],
                  attendanceHistory.map((r) => [r.id, r.staffName, r.date, r.checkIn || '', r.checkOut || '', r.status])
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#071B35] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <Download className="h-3.5 w-3.5" /> Export Attendance CSV
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 font-semibold">Staff Member</th>
                <th className="py-2 font-semibold">Date</th>
                <th className="py-2 font-semibold">Check In</th>
                <th className="py-2 font-semibold">Check Out</th>
                <th className="py-2 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {attendanceHistory.slice(0, 20).map((r) => (
                <tr key={r.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                  <td className="py-2.5 font-semibold text-[#071B35] dark:text-white">{r.staffName}</td>
                  <td className="py-2.5 tabular-nums text-slate-600 dark:text-slate-300">{r.date}</td>
                  <td className="py-2.5 tabular-nums text-[#159447] font-medium">{r.checkIn || '—'}</td>
                  <td className="py-2.5 tabular-nums text-slate-600 dark:text-slate-300">{r.checkOut || 'On Duty'}</td>
                  <td className="py-2.5 text-right">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                      r.status === 'Present'
                        ? 'bg-emerald-50 text-[#159447] dark:bg-emerald-950/40 dark:text-emerald-300'
                        : r.status === 'Absent'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-blue-50 text-blue-700'
                    }`}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
              {attendanceHistory.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No field attendance records yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Task Action & Evidence Modal */}
      {activeTask && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#159447]">{activeTask.id}</p>
                <h3 className="font-display text-base font-bold">{activeTask.title}</h3>
              </div>
              <button type="button" onClick={() => setActiveTask(null)} aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                {activeTask.location} · Assigned to <strong>{activeTask.assignedToName}</strong>
              </p>
              {(activeTask.beforeImageUrl || activeTask.afterImageUrl || activeTask.inspectionImageUrl) && (
                <div className="grid grid-cols-3 gap-2">
                  {activeTask.beforeImageUrl && (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold text-slate-500">Before</p>
                      <img src={activeTask.beforeImageUrl} alt="Before evidence" className="h-16 w-full rounded-lg object-cover" />
                    </div>
                  )}
                  {activeTask.afterImageUrl && (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold text-[#159447]">After</p>
                      <img src={activeTask.afterImageUrl} alt="After evidence" className="h-16 w-full rounded-lg object-cover" />
                    </div>
                  )}
                  {activeTask.inspectionImageUrl && (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold text-blue-600">Inspection</p>
                      <img src={activeTask.inspectionImageUrl} alt="Inspection evidence" className="h-16 w-full rounded-lg object-cover" />
                    </div>
                  )}
                </div>
              )}
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-3 text-center dark:border-slate-700 dark:bg-slate-900">
                {afterPhoto ? (
                  <img src={afterPhoto} alt="Uploaded evidence" className="h-24 w-full rounded-lg object-cover" />
                ) : (
                  <>
                    <Upload className="h-5 w-5 text-[#159447]" />
                    <span className="mt-1 font-semibold">Attach After / Inspection Photo</span>
                  </>
                )}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleEvidenceFile} className="hidden" />
              </label>
              <textarea
                rows={2}
                placeholder="Admin review note or remarks..."
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => handleUpdateTask('Work Completed')} className="rounded-xl bg-blue-600 py-2 font-semibold text-white">Completed</button>
                <button type="button" onClick={() => handleUpdateTask('Verified')} className="rounded-xl bg-[#159447] py-2 font-semibold text-white">Verify</button>
                <button type="button" onClick={() => handleUpdateTask('Rejected')} className="rounded-xl bg-red-600 py-2 font-semibold text-white">Reject</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assign Task Modal */}
      {showAssign && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                Assign Field Task
              </h3>
              <button type="button" onClick={() => setShowAssign(false)} aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAssignTask} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Link Open Complaint (Optional)</label>
                <select
                  value={newTask.complaintId}
                  onChange={(e) => {
                    const c = openComplaints.find((item) => item.id === e.target.value);
                    setNewTask({
                      ...newTask,
                      complaintId: e.target.value,
                      title: c ? c.title : newTask.title,
                      location: c ? `${c.locationName}, ${c.ward}` : newTask.location,
                      ward: c ? c.ward : newTask.ward,
                      priority: c ? c.priority : newTask.priority,
                    });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">Standalone task (no complaint link)</option>
                  {openComplaints.map((c) => (
                    <option key={c.id} value={c.id}>{c.id} · {c.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Task Title</label>
                <input type="text" required value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold">Ward</label>
                  <select value={newTask.ward} onChange={(e) => setNewTask({ ...newTask, ward: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                    {ALL_WARDS.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Priority</label>
                  <select value={newTask.priority} onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <option>Critical</option>
                    <option>High</option>
                    <option>Medium</option>
                    <option>Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Patna Location</label>
                <input type="text" required value={newTask.location} onChange={(e) => setNewTask({ ...newTask, location: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Assign To</label>
                <select value={newTask.assignedToId} onChange={(e) => setNewTask({ ...newTask, assignedToId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.ward})</option>)}
                </select>
              </div>
              <button type="submit" className="w-full rounded-xl bg-[#159447] py-2.5 font-semibold text-white hover:bg-[#117a3a]">
                Dispatch Task
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
