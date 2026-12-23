import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  LocateFixed,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { api } from '../../lib/api';
import { DEPARTMENTS, NAGAR_ASSETS, PATNA_LOCATIONS } from '../../lib/assets';
import { downloadCsv } from '../../lib/export';
import { PATNA_WARD_OPTIONS } from '../../lib/patnaWards';
import type {
  AuthUser,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  FieldStaff,
} from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type MapMarkerItem } from '../PatnaMap';

interface CivicIssuesModuleProps {
  user: AuthUser;
  complaints: Complaint[];
  fieldStaff: FieldStaff[];
  searchQuery: string;
  onRefresh: () => Promise<void>;
}

const CATEGORIES: ComplaintCategory[] = [
  'Waterlogging',
  'Garbage Overflow',
  'Road Damage',
  'Drainage Problems',
  'Streetlight Failure',
  'Public Infrastructure',
  'Other Issues',
];

const STATUS_OPTIONS: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Work Completed',
  'Resolved',
  'Rejected',
];

const STEP_ORDER: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
];

const CATEGORY_COLORS = ['#2563EB', '#159447', '#D97706', '#0D9488', '#6366F1', '#DC2626', '#64748B'];

export function CivicIssuesModule({
  user,
  complaints,
  fieldStaff,
  searchQuery,
  onRefresh,
}: CivicIssuesModuleProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | ComplaintPriority>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ComplaintCategory>('All');
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('streets');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [inspector, setInspector] = useState<Complaint | null>(null);
  const [inspectorNote, setInspectorNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create form state
  const [category, setCategory] = useState<ComplaintCategory>('Waterlogging');
  const [priority, setPriority] = useState<ComplaintPriority>('High');
  const [wardNumber, setWardNumber] = useState(14);
  const [locationName, setLocationName] = useState('Kankarbagh Main Road');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 25.5978, lng: 85.1578 });
  const [description, setDescription] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  const combinedSearch = (localSearch || searchQuery).trim().toLowerCase();

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter((c) => c.status === 'Submitted' || c.status === 'Under Review').length;
    const active = complaints.filter((c) => c.status === 'Assigned' || c.status === 'In Progress').length;
    const awaitingVerify = complaints.filter((c) => c.status === 'Work Completed').length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const critical = complaints.filter(
      (c) => c.priority === 'Critical' && c.status !== 'Resolved' && c.status !== 'Rejected'
    ).length;
    return { total, pending, active, awaitingVerify, resolved, critical };
  }, [complaints]);

  const categoryChartData = useMemo(() => {
    const counts = new Map<string, number>();
    complaints.forEach((c) => {
      counts.set(c.category, (counts.get(c.category) || 0) + 1);
    });
    const rows = Array.from(counts.entries())
      .map(([name, value], i) => ({ name, value, color: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }))
      .sort((a, b) => b.value - a.value);
    return rows.length > 0 ? rows : [{ name: 'No Records', value: 1, color: '#CBD5E1' }];
  }, [complaints]);

  const filteredRows = useMemo(() => {
    return complaints.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false;
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (!combinedSearch) return true;
      return (
        c.id.toLowerCase().includes(combinedSearch) ||
        c.title.toLowerCase().includes(combinedSearch) ||
        c.ward.toLowerCase().includes(combinedSearch) ||
        c.category.toLowerCase().includes(combinedSearch) ||
        c.department.toLowerCase().includes(combinedSearch) ||
        (c.assignedStaffName || '').toLowerCase().includes(combinedSearch) ||
        c.reportedBy.toLowerCase().includes(combinedSearch)
      );
    });
  }, [complaints, statusFilter, priorityFilter, categoryFilter, combinedSearch]);

  const mapMarkers: MapMarkerItem[] = useMemo(
    () =>
      filteredRows.map((c) => ({
        id: c.id,
        lat: c.lat,
        lng: c.lng,
        title: c.title,
        subtitle: `${c.ward} · ${c.id}`,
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
    [filteredRows]
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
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
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setToast({ type: 'err', text: 'Device geolocation is unavailable in this browser.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setCoords({ lat, lng });
        setLocationName(`GPS ${lat}, ${lng}`);
        setToast({ type: 'ok', text: 'Device GPS coordinates captured.' });
      },
      () => {
        setToast({
          type: 'err',
          text: 'Location permission denied. Enter the Patna address or ward manually.',
        });
      }
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setToast({ type: 'err', text: 'Please describe the civic issue.' });
      return;
    }
    setSubmitting(true);
    setToast(null);
    try {
      const res = await api.createComplaint({
        category,
        priority,
        wardNumber,
        locationName,
        lat: coords.lat,
        lng: coords.lng,
        description,
        imageUrl: photoPreview,
      });
      await onRefresh();
      setDescription('');
      setPhotoPreview(undefined);
      setShowCreateModal(false);
      setInspector(res.complaint);
      setToast({
        type: 'ok',
        text: res.duplicateWarning
          ? `Logged ${res.complaint.id}. Note: ${res.duplicateWarning}`
          : `Complaint ${res.complaint.id} logged successfully.`,
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Submission failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminUpdate = async (id: string, patch: Record<string, unknown>, okText?: string) => {
    setBusyId(id);
    setToast(null);
    try {
      const res = await api.updateComplaint(id, patch);
      await onRefresh();
      if (inspector?.id === id) setInspector(res.complaint);
      setToast({ type: 'ok', text: okText || `Updated ${id}.` });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setToast(null);
    try {
      await api.deleteComplaint(id);
      await onRefresh();
      if (inspector?.id === id) setInspector(null);
      setConfirmDeleteId(null);
      setToast({ type: 'ok', text: `Deleted ${id} from register.` });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `nagar360-civic-issues-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Title', 'Category', 'Ward', 'Location', 'Priority', 'Status', 'Department', 'Assigned Staff', 'Reported By', 'Created At'],
      filteredRows.map((c) => [
        c.id,
        c.title,
        c.category,
        c.ward,
        c.locationName,
        c.priority,
        c.status,
        c.department,
        c.assignedStaffName || 'Unassigned',
        c.reportedBy,
        c.createdAt,
      ])
    );
  };

  const inspectorStep = inspector
    ? Math.max(
        0,
        inspector.status === 'Work Completed' ? 3 : STEP_ORDER.indexOf(inspector.status)
      )
    : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Civic Issues Register
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Triage Patna complaints, assign departments and field staff, verify completion evidence, and export records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-[#0D213B] dark:text-white whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#117a3a] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> Log New Issue
          </button>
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
          <button type="button" onClick={() => setToast(null)} className="ml-4 underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Live KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard title="Total Records" value={stats.total} icon={AlertTriangle} tone="blue" onClick={() => setStatusFilter('All')} />
        <KpiCard title="Pending Triage" value={stats.pending} icon={Clock} tone="orange" onClick={() => setStatusFilter('Submitted')} />
        <KpiCard title="Awaiting Verify" value={stats.awaitingVerify} icon={Eye} tone="purple" onClick={() => setStatusFilter('Work Completed')} />
        <KpiCard title="Resolved" value={stats.resolved} icon={CheckCircle2} tone="green" onClick={() => setStatusFilter('Resolved')} />
      </div>

      {/* Map + Category Distribution */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-8 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                Filtered Issues Map
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {filteredRows.length} complaints plotted · Click any pin to inspect
              </p>
            </div>
            <div className="flex overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setMapStyle('streets')}
                className={`px-3 py-1 text-[11px] font-semibold ${
                  mapStyle === 'streets'
                    ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                    : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Street
              </button>
              <button
                type="button"
                onClick={() => setMapStyle('satellite')}
                className={`px-3 py-1 text-[11px] font-semibold ${
                  mapStyle === 'satellite'
                    ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                    : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Satellite
              </button>
            </div>
          </div>
          <PatnaMap
            markers={mapMarkers}
            styleMode={mapStyle}
            heightClass="h-[300px]"
            onMarkerClick={(m) => {
              const found = complaints.find((c) => c.id === m.id);
              if (found) {
                setInspector(found);
                setInspectorNote(found.resolutionNotes || '');
              }
            }}
          />
        </div>

        <div className="flex flex-col rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
            Category Breakdown
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Live share across {stats.total} records
          </p>
          <div className="mt-3 flex flex-1 items-center gap-4">
            <div className="relative h-36 w-36 shrink-0 min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={144}>
                <PieChart>
                  <Pie
                    data={categoryChartData}
                    dataKey="value"
                    innerRadius={42}
                    outerRadius={62}
                    strokeWidth={0}
                  >
                    {categoryChartData.map((s) => (
                      <Cell key={s.name} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-bold text-[#071B35] tabular-nums dark:text-white">
                  {stats.total}
                </span>
                <span className="text-[10px] text-slate-500">Total</span>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5 text-[11px]">
              {categoryChartData.slice(0, 6).map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-slate-600 dark:text-slate-300">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="font-bold tabular-nums text-[#071B35] dark:text-white">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
          {stats.critical > 0 && (
            <button
              type="button"
              onClick={() => setPriorityFilter('Critical')}
              className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-left text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:bg-red-950/30 dark:text-red-300"
            >
              {stats.critical} open critical issue{stats.critical > 1 ? 's' : ''} — Click to filter
            </button>
          )}
        </div>
      </div>

      {/* Full-width Complaints Management Table */}
      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search ID, title, ward, citizen, staff..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pr-3 pl-9 text-xs text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | ComplaintPriority)}
              aria-label="Filter by priority"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="All">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | ComplaintCategory)}
              aria-label="Filter by category"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {(statusFilter !== 'All' || priorityFilter !== 'All' || categoryFilter !== 'All' || localSearch) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('All');
                  setPriorityFilter('All');
                  setCategoryFilter('All');
                  setLocalSearch('');
                }}
                className="text-xs font-semibold text-[#159447] hover:underline whitespace-nowrap"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Status segmented tabs */}
        <div className="mt-3 flex flex-wrap gap-1 rounded-xl bg-[#F5F8FC] p-1 dark:bg-slate-900">
          {(['All', ...STATUS_OPTIONS] as const).map((st) => {
            const count =
              st === 'All' ? complaints.length : complaints.filter((c) => c.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                    : 'text-slate-600 hover:text-[#071B35] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {st} <span className="ml-0.5 tabular-nums opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[940px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 font-semibold">Complaint</th>
                <th className="py-2.5 font-semibold">Priority</th>
                <th className="py-2.5 font-semibold">Department</th>
                <th className="py-2.5 font-semibold">Assigned Staff</th>
                <th className="py-2.5 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.map((c) => (
                <tr key={c.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => {
                        setInspector(c);
                        setInspectorNote(c.resolutionNotes || '');
                      }}
                      className="text-left hover:underline"
                    >
                      <p className="font-semibold text-[#071B35] dark:text-white">{c.title}</p>
                    </button>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono text-[#159447]">{c.id}</span> · {c.category} · {c.ward} · {c.reportedBy}
                    </p>
                    {c.duplicateOfId && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-amber-700 dark:text-amber-400">
                        <Copy className="h-3 w-3" /> Possible duplicate of {c.duplicateOfId}
                      </p>
                    )}
                    {typeof c.citizenRating === 'number' && (
                      <p className="mt-0.5 text-[10.5px] font-semibold text-amber-600 dark:text-amber-400">
                        {'★'.repeat(c.citizenRating)} ({c.citizenRating}/5)
                        {c.citizenFeedback ? ` · "${c.citizenFeedback.slice(0, 42)}${c.citizenFeedback.length > 42 ? '…' : ''}"` : ''}
                      </p>
                    )}
                  </td>
                  <td className="py-3 pr-2">
                    <select
                      value={c.priority}
                      disabled={busyId === c.id || user.role !== 'admin'}
                      onChange={(e) =>
                        handleAdminUpdate(
                          c.id,
                          { priority: e.target.value as ComplaintPriority },
                          `Priority set to ${e.target.value} for ${c.id}.`
                        )
                      }
                      aria-label={`Priority for ${c.id}`}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </td>
                  <td className="py-3 pr-2">
                    <select
                      value={c.department}
                      disabled={busyId === c.id || user.role !== 'admin'}
                      onChange={(e) =>
                        handleAdminUpdate(c.id, { department: e.target.value }, `Assigned ${c.id} to ${e.target.value}.`)
                      }
                      aria-label={`Department for ${c.id}`}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 pr-2">
                    <select
                      value={c.assignedStaffId || ''}
                      disabled={busyId === c.id || user.role !== 'admin'}
                      onChange={(e) => {
                        const staffObj = fieldStaff.find((s) => s.id === e.target.value);
                        if (!staffObj) return;
                        handleAdminUpdate(
                          c.id,
                          { assignedStaffId: staffObj.id },
                          `Assigned ${c.id} to ${staffObj.name} and synced field task.`
                        );
                      }}
                      aria-label={`Staff for ${c.id}`}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="">Unassigned</option>
                      {fieldStaff.map((s) => (
                        <option key={s.id} value={s.id}>{s.name} ({s.ward})</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 pr-2">
                    <select
                      value={c.status}
                      disabled={busyId === c.id || user.role !== 'admin'}
                      onChange={(e) =>
                        handleAdminUpdate(c.id, { status: e.target.value }, `${c.id} marked ${e.target.value}.`)
                      }
                      aria-label={`Status for ${c.id}`}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {c.status === 'Work Completed' && (
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() =>
                            handleAdminUpdate(
                              c.id,
                              {
                                status: 'Resolved',
                                resolutionNotes: c.resolutionNotes || 'Evidence verified and approved by Admin.',
                              },
                              `${c.id} verified and resolved.`
                            )
                          }
                          className="rounded-lg bg-[#159447] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#117a3a] whitespace-nowrap"
                        >
                          Verify
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setInspector(c);
                          setInspectorNote(c.resolutionNotes || '');
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#071B35] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                      >
                        Inspect
                      </button>
                      {confirmDeleteId === c.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => handleDelete(c.id)}
                            className="rounded-lg bg-red-600 px-2 py-1 text-[10.5px] font-semibold text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[10.5px] font-semibold dark:border-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Delete ${c.id}`}
                          onClick={() => setConfirmDeleteId(c.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No complaints match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Complaint Detail Inspector Modal */}
      {inspector && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <p className="font-mono text-xs font-semibold text-[#159447]">
                  {inspector.id} · {inspector.ward} · {inspector.category}
                </p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-[#071B35] dark:text-white">
                  {inspector.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspector(null)}
                aria-label="Close inspector"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 5-step progress rail */}
            <div className="mt-4 grid grid-cols-5 gap-1">
              {STEP_ORDER.map((st, idx) => {
                const done = idx <= inspectorStep;
                return (
                  <div key={st} className="flex flex-col items-center text-center">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${
                        done
                          ? idx === inspectorStep
                            ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                            : 'bg-[#159447] text-white'
                          : 'bg-slate-200 text-slate-500 dark:bg-slate-800'
                      }`}
                    >
                      {idx < inspectorStep ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                    </div>
                    <span className="mt-1 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      {st}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-xl bg-[#F5F8FC] p-3.5 dark:bg-slate-900">
                <p className="font-semibold text-[#071B35] dark:text-white">Description</p>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                  {inspector.description}
                </p>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Reported by <strong>{inspector.reportedBy}</strong> · Location: {inspector.locationName} ·{' '}
                  <span className="font-mono tabular-nums">
                    {inspector.lat.toFixed(4)}, {inspector.lng.toFixed(4)}
                  </span>
                </p>
              </div>

              {(inspector.imageUrl || inspector.beforeImageUrl || inspector.afterImageUrl) && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(inspector.beforeImageUrl || inspector.imageUrl) && (
                    <div>
                      <p className="mb-1 text-[11px] font-semibold text-slate-500">Citizen / Before Photo</p>
                      <img
                        src={inspector.beforeImageUrl || inspector.imageUrl}
                        alt="Before evidence"
                        referrerPolicy="no-referrer"
                        className="h-40 w-full rounded-xl object-cover bg-slate-100"
                      />
                    </div>
                  )}
                  {inspector.afterImageUrl && (
                    <div>
                      <p className="mb-1 text-[11px] font-semibold text-[#159447]">After / Resolution Photo</p>
                      <img
                        src={inspector.afterImageUrl}
                        alt="After evidence"
                        referrerPolicy="no-referrer"
                        className="h-40 w-full rounded-xl object-cover bg-slate-100"
                      />
                    </div>
                  )}
                </div>
              )}

              {(typeof inspector.citizenRating === 'number' || inspector.citizenFeedback) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-900 dark:text-amber-200">Citizen Resolution Feedback</span>
                    {typeof inspector.citizenRating === 'number' && (
                      <span className="font-bold text-amber-600">
                        {'★'.repeat(inspector.citizenRating)} ({inspector.citizenRating}/5)
                      </span>
                    )}
                  </div>
                  {inspector.citizenFeedback && (
                    <p className="mt-1 text-amber-900/90 dark:text-amber-100">{inspector.citizenFeedback}</p>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-[#071B35] dark:text-slate-200">
                  Admin Resolution / Review Note
                </label>
                <textarea
                  rows={2}
                  value={inspectorNote}
                  onChange={(e) => setInspectorNote(e.target.value)}
                  placeholder="Enter official remark saved with status update..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === inspector.id}
                    onClick={() =>
                      handleAdminUpdate(
                        inspector.id,
                        { status: 'In Progress', resolutionNotes: inspectorNote },
                        `${inspector.id} set to In Progress.`
                      )
                    }
                    className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-[#071B35] hover:bg-slate-50 dark:border-slate-700 dark:text-white"
                  >
                    Mark In Progress
                  </button>
                  <button
                    type="button"
                    disabled={busyId === inspector.id}
                    onClick={() =>
                      handleAdminUpdate(
                        inspector.id,
                        {
                          status: 'Resolved',
                          resolutionNotes: inspectorNote || 'Verified and resolved by Admin.',
                        },
                        `${inspector.id} verified and marked Resolved.`
                      )
                    }
                    className="rounded-xl bg-[#159447] px-4 py-2 font-semibold text-white hover:bg-[#117a3a]"
                  >
                    Approve &amp; Resolve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === inspector.id}
                    onClick={() =>
                      handleAdminUpdate(
                        inspector.id,
                        { status: 'Rejected', resolutionNotes: inspectorNote || 'Rejected by Admin.' },
                        `${inspector.id} marked Rejected.`
                      )
                    }
                    className="rounded-xl bg-red-600 px-3.5 py-2 font-semibold text-white hover:bg-red-700"
                  >
                    Reject
                  </button>
                </div>
              </div>

              {inspector.history && inspector.history.length > 0 && (
                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="mb-2 font-semibold text-[#071B35] dark:text-white">Activity Timeline</p>
                  <div className="space-y-2">
                    {inspector.history.map((h, i) => (
                      <div key={`${h.at}-${i}`} className="flex items-start justify-between gap-3 text-[11px]">
                        <div>
                          <span className="font-semibold text-[#071B35] dark:text-white">{h.status}</span>
                          <span className="text-slate-500"> · {h.note}</span>
                          <span className="block text-[10px] text-slate-400">By {h.by}</span>
                        </div>
                        <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
                          {new Date(h.at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Log New Issue Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                  Log Civic Issue (Admin Entry)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Register phone, walk-in, or control-room reports directly into the ward map.
                </p>
              </div>
              <button type="button" onClick={() => setShowCreateModal(false)} aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Initial Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Patna Ward</label>
                  <select
                    value={wardNumber}
                    onChange={(e) => {
                      const nextW = Number(e.target.value);
                      setWardNumber(nextW);
                      const found = PATNA_WARD_OPTIONS.find((w) => w.number === nextW);
                      if (found) setCoords({ lat: found.lat, lng: found.lng });
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    {PATNA_WARD_OPTIONS.map((w) => (
                      <option key={w.number} value={w.number}>{w.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Landmark / Area</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      required
                      value={locationName}
                      onChange={(e) => setLocationName(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleCaptureGps}
                      title="Capture device GPS"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#159447] hover:bg-emerald-50 dark:border-slate-700"
                    >
                      <LocateFixed className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Description</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe exact location, severity, and safety impact..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-4 text-center hover:border-[#159447] dark:border-slate-700 dark:bg-slate-900">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Uploaded complaint preview"
                    className="h-28 w-full rounded-lg object-cover"
                  />
                ) : (
                  <>
                    <Upload className="h-5 w-5 text-[#159447]" />
                    <span className="mt-1 font-semibold">Attach Photo Evidence (Optional)</span>
                    <span className="text-[10.5px] text-slate-500">PNG, JPG, WEBP up to 1.8 MB</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#159447] py-2.5 text-xs font-semibold text-white hover:bg-[#117a3a] disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Issue to Register'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
