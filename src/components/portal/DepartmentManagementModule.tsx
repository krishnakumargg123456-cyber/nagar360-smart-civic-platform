import {
  Building2,
  CheckCircle2,
  Download,
  Mail,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { downloadCsv } from '../../lib/export';
import type { Department } from '../../types';
import { KpiCard } from '../KpiCard';

interface DepartmentManagementModuleProps {
  departments: Department[];
  onRefresh: () => Promise<void>;
}

export function DepartmentManagementModule({
  departments,
  onRefresh,
}: DepartmentManagementModuleProps) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Department | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    headName: '',
    contactEmail: '',
    staffCount: 15,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.headName.toLowerCase().includes(q) ||
        d.contactEmail.toLowerCase().includes(q)
    );
  }, [departments, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', headName: '', contactEmail: '', staffCount: 15 });
    setShowModal(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({
      code: d.code,
      name: d.name,
      headName: d.headName,
      contactEmail: d.contactEmail,
      staffCount: d.staffCount,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    try {
      if (editing) {
        await api.adminUpdateDepartment(editing.id, form);
        setToast({ type: 'ok', text: `Updated ${form.name}.` });
      } else {
        await api.adminCreateDepartment(form);
        setToast({ type: 'ok', text: `Created department ${form.name}.` });
      }
      await onRefresh();
      setShowModal(false);
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save department.',
      });
    }
  };

  const handleDelete = async (d: Department) => {
    setToast(null);
    try {
      await api.adminDeleteDepartment(d.id);
      await onRefresh();
      setConfirmDeleteId(null);
      setToast({ type: 'ok', text: `Removed department ${d.name}.` });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to delete department.',
      });
    }
  };

  const handleExport = () => {
    downloadCsv(
      `nagar360-departments-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Code', 'Department Name', 'Head', 'Email', 'Staff Count', 'Active Issues', 'Resolved Rate (%)'],
      filtered.map((d) => [d.code, d.name, d.headName, d.contactEmail, String(d.staffCount), String(d.activeIssues), String(d.resolvedRate)])
    );
  };

  const totalStaff = departments.reduce((acc, d) => acc + (d.staffCount || 0), 0);
  const avgResolved = departments.length
    ? Math.round(departments.reduce((acc, d) => acc + (d.resolvedRate || 0), 0) / departments.length)
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Department Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure municipal units responsible for Patna civic complaints, drainage, sanitation, and infrastructure.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-[#0D213B] dark:text-white whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#117a3a] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Department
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
          <button type="button" onClick={() => setToast(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard title="Municipal Departments" value={departments.length} icon={Building2} tone="blue" />
        <KpiCard title="Authorized Staff" value={totalStaff} icon={Users} tone="orange" />
        <KpiCard title="Avg Resolution Rate" value={`${avgResolved}%`} icon={CheckCircle2} tone="green" />
      </div>

      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, department, or head..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pr-3 pl-9 text-xs focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">
            Showing {filtered.length} of {departments.length} departments
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((d) => (
            <div
              key={d.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10.5px] font-semibold text-[#159447]">
                      {d.code}
                    </span>
                    <h2 className="mt-0.5 truncate font-display text-sm font-bold text-[#071B35] dark:text-white">
                      {d.name}
                    </h2>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(d)}
                      aria-label={`Edit ${d.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-[#071B35] dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteId === d.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(d)}
                          className="rounded-md bg-red-600 px-2 py-1 text-[10px] font-semibold text-white"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md border border-slate-200 px-1.5 py-1 text-[10px] font-semibold dark:border-slate-700"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(d.id)}
                        aria-label={`Delete ${d.name}`}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Head: <strong className="text-[#071B35] dark:text-white">{d.headName}</strong>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Mail className="h-3 w-3 shrink-0" />
                  <span className="truncate">{d.contactEmail}</span>
                </p>
              </div>

              <div className="mt-4 space-y-2.5 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">Resolution Efficiency</span>
                  <span className="font-bold text-[#159447] tabular-nums dark:text-emerald-400">
                    {d.resolvedRate}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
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
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    <strong className="tabular-nums text-[#071B35] dark:text-white">{d.staffCount}</strong> Staff
                  </span>
                  <span>
                    <strong className="tabular-nums text-amber-600 dark:text-amber-400">{d.activeIssues}</strong> Active
                  </span>
                </div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="col-span-full py-10 text-center text-xs text-slate-500">
              No departments match your search.
            </p>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                {editing ? 'Edit Department' : 'Add Department'}
              </h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold">Code</label>
                  <input
                    type="text"
                    required
                    placeholder="DRN"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono uppercase dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block font-semibold">Department Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Drainage & Sewerage"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Department Head</label>
                <input
                  type="text"
                  required
                  value={form.headName}
                  onChange={(e) => setForm({ ...form, headName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Contact Email</label>
                <input
                  type="email"
                  required
                  value={form.contactEmail}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Authorized Staff Count</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.staffCount}
                  onChange={(e) => setForm({ ...form, staffCount: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#159447] py-2.5 font-semibold text-white hover:bg-[#117a3a]"
              >
                {editing ? 'Save Changes' : 'Create Department'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
