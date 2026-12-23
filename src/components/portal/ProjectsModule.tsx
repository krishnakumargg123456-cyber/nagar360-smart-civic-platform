import {
  CheckCircle2,
  Download,
  FolderKanban,
  Hourglass,
  IndianRupee,
  Plus,
  Search,
  Trash2,
  Trophy,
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
import { DEPARTMENTS } from '../../lib/assets';
import { downloadCsv } from '../../lib/export';
import { PATNA_WARD_OPTIONS } from '../../lib/patnaWards';
import type { AuthUser, CityProject } from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type MapMarkerItem } from '../PatnaMap';

interface ProjectsModuleProps {
  user: AuthUser;
  projects: CityProject[];
  onRefresh: () => Promise<void>;
}

const PROJECT_STATUSES: CityProject['status'][] = [
  'On Track',
  'In Progress',
  'Delayed',
  'Upcoming',
  'Completed',
];

const DEPT_COLORS = ['#159447', '#2563EB', '#F59E0B', '#7C3AED', '#06B6D4', '#DC2626'];
const WARDS = PATNA_WARD_OPTIONS;

function statusBadgeClass(status: CityProject['status']): string {
  switch (status) {
    case 'Delayed':
      return 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300';
    case 'On Track':
    case 'Completed':
      return 'bg-emerald-100 text-[#159447] dark:bg-emerald-900/40 dark:text-emerald-300';
    case 'Upcoming':
      return 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300';
    default:
      return 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300';
  }
}

export function ProjectsModule({ user, projects, onRefresh }: ProjectsModuleProps) {
  const [tab, setTab] = useState<'All Projects' | 'Ongoing' | 'Delayed' | 'Upcoming' | 'Completed'>('All Projects');
  const [deptFilter, setDeptFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CityProject | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    department: DEPARTMENTS[0] as string,
    ward: 'Ward 14',
    location: 'Patna Central',
    contractor: 'Bihar Urban Infra Ltd.',
    budgetCr: 65,
    deadline: '2026-12-31',
    description: '',
  });
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const metrics = useMemo(() => {
    const ongoing = projects.filter(
      (p) => p.status === 'On Track' || p.status === 'In Progress' || p.status === 'Delayed'
    ).length;
    const delayed = projects.filter((p) => p.status === 'Delayed').length;
    const upcoming = projects.filter((p) => p.status === 'Upcoming').length;
    const completed = projects.filter((p) => p.status === 'Completed').length;
    const totalBudget = projects.reduce((sum, p) => sum + p.budgetCr, 0);
    const totalUtilized = projects.reduce((sum, p) => sum + p.utilizedCr, 0);
    const utilizedPct = totalBudget > 0 ? Math.round((totalUtilized / totalBudget) * 100) : 0;
    return { total: projects.length, ongoing, delayed, upcoming, completed, totalBudget, totalUtilized, utilizedPct };
  }, [projects]);

  const deptBars = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach((p) => {
      const short = p.department.length > 14 ? `${p.department.split(' ')[0]}` : p.department;
      counts.set(short, (counts.get(short) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count], idx) => ({ name, count, color: DEPT_COLORS[idx % DEPT_COLORS.length] }))
      .sort((a, b) => b.count - a.count);
  }, [projects]);

  const uniqueDepartments = useMemo(
    () => Array.from(new Set(projects.map((p) => p.department))).sort(),
    [projects]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (tab === 'Ongoing' && !['On Track', 'In Progress', 'Delayed'].includes(p.status)) return false;
      if (tab === 'Delayed' && p.status !== 'Delayed') return false;
      if (tab === 'Upcoming' && p.status !== 'Upcoming') return false;
      if (tab === 'Completed' && p.status !== 'Completed') return false;
      if (deptFilter !== 'All' && p.department !== deptFilter) return false;
      if (q) {
        const hay = `${p.id} ${p.name} ${p.department} ${p.ward} ${p.location} ${p.contractor}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, tab, deptFilter, search]);

  const markers: MapMarkerItem[] = useMemo(
    () =>
      filtered.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        title: p.name,
        subtitle: `${p.department} · ${p.ward} · ₹${p.budgetCr} Cr`,
        badge: `${p.progress}% · ${p.status}`,
        color: p.status === 'Delayed' ? 'red' : p.status === 'Upcoming' ? 'orange' : p.status === 'Completed' ? 'blue' : 'green',
        symbol: 'P',
      })),
    [filtered]
  );

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createProject(form);
      await onRefresh();
      setShowAdd(false);
      setForm({
        name: '',
        department: DEPARTMENTS[0] as string,
        ward: 'Ward 14',
        location: 'Patna Central',
        contractor: 'Bihar Urban Infra Ltd.',
        budgetCr: 65,
        deadline: '2026-12-31',
        description: '',
      });
      setToast({ kind: 'ok', text: 'Municipal project added to Patna register.' });
    } catch (err) {
      setToast({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to add project.' });
    }
  };

  const handleUpdateProject = async (id: string, patch: { progress?: number; status?: CityProject['status'] }) => {
    setBusyId(id);
    try {
      const res = await api.updateProject(id, patch);
      setSelected(res.project);
      await onRefresh();
    } catch (err) {
      setToast({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to update project.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProject = async (id: string) => {
    setBusyId(id);
    try {
      await api.deleteProject(id);
      setConfirmDeleteId(null);
      if (selected?.id === id) setSelected(null);
      await onRefresh();
      setToast({ kind: 'ok', text: `Project ${id} removed from register.` });
    } catch (err) {
      setToast({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to delete project.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'nagar360-projects.csv',
      ['ID', 'Name', 'Department', 'Ward', 'Location', 'Contractor', 'Budget (Cr)', 'Utilized (Cr)', 'Progress (%)', 'Status', 'Deadline'],
      filtered.map((p) => [
        p.id,
        p.name,
        p.department,
        p.ward,
        p.location,
        p.contractor,
        p.budgetCr,
        p.utilizedCr,
        p.progress,
        p.status,
        p.deadline,
      ])
    );
  };

  const milestones = useMemo(
    () =>
      projects
        .flatMap((p) => p.milestones.map((m) => ({ ...m, projectName: p.name })))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 5),
    [projects]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
            Municipal Projects Portfolio
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live tracking of active capital works, budgets, contractors, and ward milestones
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF4] bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0D213B] dark:text-white dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B35] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0E294D] dark:bg-[#159447] dark:hover:bg-[#117a3a]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Project
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            toast.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-[#159447] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard title="Total Projects" value={metrics.total} subtitle="Tracked in Patna" icon={FolderKanban} tone="blue" />
        <KpiCard title="Ongoing" value={metrics.ongoing} subtitle={`${metrics.delayed} delayed`} icon={CheckCircle2} tone="green" />
        <KpiCard title="Upcoming" value={metrics.upcoming} subtitle="Scheduled start" icon={Hourglass} tone="orange" />
        <KpiCard title="Completed" value={metrics.completed} subtitle="Delivered works" icon={Trophy} tone="purple" />
        <KpiCard title="Total Budget" value={`₹ ${metrics.totalBudget} Cr`} subtitle={`${metrics.utilizedPct}% utilized`} icon={IndianRupee} tone="green" />
      </div>

      {/* Register + Map */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Projects Register
              <span className="ml-2 text-xs font-medium text-slate-400 tabular-nums">
                ({filtered.length})
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F5F8FC] p-1 dark:bg-slate-800/70">
              {(['All Projects', 'Ongoing', 'Delayed', 'Upcoming', 'Completed'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    tab === t
                      ? 'bg-[#159447] text-white'
                      : 'text-slate-600 hover:text-[#071B35] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search project, ward, contractor..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#071B35] focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="All">All Departments</option>
              {uniqueDepartments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 font-semibold">Project</th>
                  <th className="py-2 font-semibold">Department</th>
                  <th className="py-2 font-semibold">Budget</th>
                  <th className="py-2 font-semibold">Progress</th>
                  <th className="py-2 font-semibold">Status</th>
                  {user.role === 'admin' && <th className="py-2 text-right font-semibold">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      No projects match the current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setSelected(p)}
                      className="cursor-pointer transition-colors hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 pr-2">
                        <p className="font-semibold text-[#071B35] dark:text-white">{p.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {p.id} · {p.ward} · Due {p.deadline}
                        </p>
                      </td>
                      <td className="py-3 pr-2 text-slate-600 dark:text-slate-300">{p.department}</td>
                      <td className="py-3 pr-2 font-semibold text-[#071B35] tabular-nums dark:text-white">
                        ₹ {p.budgetCr} Cr
                      </td>
                      <td className="py-3 pr-2">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                            <div
                              className={`h-full rounded-full ${
                                p.status === 'Delayed' ? 'bg-red-500' : p.status === 'Upcoming' ? 'bg-amber-500' : 'bg-[#159447]'
                              }`}
                              style={{ width: `${p.progress}%` }}
                            />
                          </div>
                          <span className="font-bold tabular-nums text-[#071B35] dark:text-white">{p.progress}%</span>
                        </div>
                      </td>
                      <td className="py-3 pr-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${statusBadgeClass(p.status)}`}>
                          {p.status}
                        </span>
                      </td>
                      {user.role === 'admin' && (
                        <td
                          className="py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {confirmDeleteId === p.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => handleDeleteProject(p.id)}
                                className="rounded-lg bg-red-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Delete ${p.name}`}
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Spatial Project Sites
            </h2>
            <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
              {markers.length} sites plotted
            </span>
          </div>
          <PatnaMap
            markers={markers}
            styleMode="satellite"
            heightClass="h-[340px]"
            onMarkerClick={(m) => {
              const found = projects.find((p) => p.id === m.id);
              if (found) setSelected(found);
            }}
          />
          <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#159447]" />On Track / Active</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-600" />Delayed</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />Upcoming</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" />Completed</span>
          </div>
        </div>
      </div>

      {/* Bottom Analytics Row */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Projects by Department
          </h3>
          {deptBars.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">No project data available.</p>
          ) : (
            <div className="h-[190px] min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={190}>
                <BarChart data={deptBars}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {deptBars.map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Budget Utilization
          </h3>
          <div className="flex items-center gap-4">
            <div className="relative h-36 w-36 shrink-0 min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={144}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Utilized', value: metrics.utilizedPct, color: '#159447' },
                      { name: 'Remaining', value: Math.max(0, 100 - metrics.utilizedPct), color: '#CBD5E1' },
                    ]}
                    dataKey="value"
                    innerRadius={42}
                    outerRadius={60}
                    strokeWidth={0}
                  >
                    <Cell fill="#159447" />
                    <Cell fill="#CBD5E1" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-bold tabular-nums text-[#071B35] dark:text-white">
                  {metrics.utilizedPct}%
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Utilized</span>
              </div>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Used</span>
                <span className="font-bold tabular-nums text-[#071B35] dark:text-white">₹ {metrics.totalUtilized} Cr</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Remaining</span>
                <span className="font-bold tabular-nums text-[#071B35] dark:text-white">
                  ₹ {Math.max(0, metrics.totalBudget - metrics.totalUtilized)} Cr
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                <span className="font-semibold text-[#071B35] dark:text-white">Total</span>
                <span className="font-bold tabular-nums text-[#071B35] dark:text-white">₹ {metrics.totalBudget} Cr</span>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Upcoming Milestones
          </h3>
          {milestones.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">No milestones scheduled yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 dark:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#071B35] dark:text-white">{m.title}</p>
                    <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">{m.projectName}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] font-semibold tabular-nums text-slate-500 dark:text-slate-300">
                    {m.dueDate}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Project Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#E8EDF4] bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0D213B]">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#159447]">{selected.id}</p>
                <h3 className="font-display text-lg font-bold text-[#071B35] dark:text-white">{selected.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selected.department} · {selected.ward}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close project details"
                onClick={() => {
                  setSelected(null);
                  setConfirmDeleteId(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#071B35] dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4 text-xs">
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {selected.description || 'No description recorded for this project.'}
              </p>
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F8FAFC] p-3 dark:bg-slate-800/60">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Contractor</span>
                  <strong className="mt-0.5 block text-[#071B35] dark:text-white">{selected.contractor}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Budget / Utilized</span>
                  <strong className="mt-0.5 block tabular-nums text-[#071B35] dark:text-white">
                    ₹ {selected.budgetCr} Cr · ₹ {selected.utilizedCr} Cr
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Location</span>
                  <strong className="mt-0.5 block text-[#071B35] dark:text-white">{selected.location}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Deadline</span>
                  <strong className="mt-0.5 block tabular-nums text-[#071B35] dark:text-white">{selected.deadline}</strong>
                </div>
              </div>

              {user.role === 'admin' && (
                <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex items-center justify-between gap-3">
                    <label className="font-semibold text-[#071B35] dark:text-white" htmlFor="project-status-select">
                      Project Status
                    </label>
                    <select
                      id="project-status-select"
                      disabled={busyId === selected.id}
                      value={selected.status}
                      onChange={(e) =>
                        handleUpdateProject(selected.id, { status: e.target.value as CityProject['status'] })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {PROJECT_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between font-semibold text-[#071B35] dark:text-white">
                      <span>Completion Progress</span>
                      <span className="tabular-nums">{selected.progress}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      disabled={busyId === selected.id}
                      value={selected.progress}
                      onChange={(e) => handleUpdateProject(selected.id, { progress: Number(e.target.value) })}
                      className="w-full accent-[#159447]"
                    />
                  </div>
                </div>
              )}

              {selected.milestones.length > 0 && (
                <div>
                  <p className="mb-2 font-semibold text-[#071B35] dark:text-white">Milestones</p>
                  <div className="space-y-1.5">
                    {selected.milestones.map((m) => (
                      <div key={m.id} className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2 dark:bg-slate-800/60">
                        <span className="text-[#071B35] dark:text-white">{m.title}</span>
                        <span className="font-mono text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
                          {m.dueDate}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {user.role === 'admin' && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  {confirmDeleteId === selected.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-red-600">Remove this project?</span>
                      <button
                        type="button"
                        disabled={busyId === selected.id}
                        onClick={() => handleDeleteProject(selected.id)}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selected.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Project
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-xl bg-[#071B35] px-4 py-2 text-xs font-semibold text-white dark:bg-[#159447]"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Project Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                Add Municipal Project
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowAdd(false)}
                className="text-slate-400 hover:text-[#071B35] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddProject} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Project Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Kankarbagh Storm Drain Upgrade"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Department</label>
                  <select
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Ward</label>
                  <select
                    value={form.ward}
                    onChange={(e) => setForm({ ...form, ward: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {WARDS.map((w) => (
                      <option key={w.value} value={w.value}>{w.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Location</label>
                  <input
                    type="text"
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Contractor</label>
                  <input
                    type="text"
                    required
                    value={form.contractor}
                    onChange={(e) => setForm({ ...form, contractor: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Budget (₹ Cr)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.budgetCr}
                    onChange={(e) => setForm({ ...form, budgetCr: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[#071B35] tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Target Deadline</label>
                  <input
                    type="date"
                    required
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Scope Description</label>
                <textarea
                  rows={2}
                  placeholder="Summary of civil works and expected outcome..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#159447] py-2.5 font-semibold text-white transition-colors hover:bg-[#117a3a]"
              >
                Save Project
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
