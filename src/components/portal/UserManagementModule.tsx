import {
  Download,
  Eye,
  EyeOff,
  HardHat,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { DEPARTMENTS } from '../../lib/assets';
import { downloadCsv } from '../../lib/export';
import { PATNA_WARD_OPTIONS } from '../../lib/patnaWards';
import type { Department, ManagedUser, UserRole } from '../../types';
import { KpiCard } from '../KpiCard';

interface UserManagementModuleProps {
  users: ManagedUser[];
  departments: Department[];
  onRefresh: () => Promise<void>;
}

const ALL_WARDS = PATNA_WARD_OPTIONS;

export function UserManagementModule({
  users,
  departments,
  onRefresh,
}: UserManagementModuleProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [showCreatePw, setShowCreatePw] = useState(false);
  const [resetUser, setResetUser] = useState<ManagedUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);
  const [confirmToggleId, setConfirmToggleId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const deptNames = departments.length > 0 ? departments.map((d) => d.name) : [...DEPARTMENTS];

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'field' as UserRole,
    designation: 'Field Inspector',
    department: deptNames[0] || 'Public Works Department',
    ward: 'Ward 14',
    address: 'Patna, Bihar',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'active' && !u.isActive) return false;
      if (statusFilter === 'disabled' && u.isActive) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (u.ward || '').toLowerCase().includes(q) ||
        (u.staffId || '').toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, statusFilter, search]);

  const adminCount = users.filter((u) => u.role === 'admin').length;
  const fieldCount = users.filter((u) => u.role === 'field').length;
  const citizenCount = users.filter((u) => u.role === 'citizen').length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      await api.adminCreateUser(form);
      await onRefresh();
      setShowCreate(false);
      setShowCreatePw(false);
      setForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: 'field',
        designation: 'Field Inspector',
        department: deptNames[0] || 'Public Works Department',
        ward: 'Ward 14',
        address: 'Patna, Bihar',
      });
      setToast({ type: 'ok', text: 'Account created and role assigned successfully.' });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Unable to create user.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (id: string, patch: Record<string, unknown>, msg: string) => {
    try {
      await api.adminUpdateUser(id, patch);
      await onRefresh();
      setConfirmToggleId(null);
      setToast({ type: 'ok', text: msg });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update user.' });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    await handleUpdate(resetUser.id, { newPassword: resetPassword }, `Password reset for ${resetUser.name}.`);
    setResetUser(null);
    setResetPassword('');
    setShowResetPw(false);
  };

  const handleExport = () => {
    downloadCsv(
      `nagar360-users-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'Email', 'Role', 'Staff ID', 'Department', 'Ward', 'Status', 'Created'],
      filtered.map((u) => [
        u.name,
        u.email,
        u.role,
        u.staffId || '',
        u.department || '',
        u.ward || '',
        u.isActive ? 'Active' : 'Disabled',
        u.createdAt,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            User Management &amp; Role Access
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create authorized Admin and Field Team accounts, manage role assignments, reset passwords, and control active access.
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
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#117a3a] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Create Staff / Admin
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard title="Total Accounts" value={users.length} icon={Users} tone="blue" onClick={() => setRoleFilter('all')} />
        <KpiCard title="Administrators" value={adminCount} icon={ShieldCheck} tone="purple" onClick={() => setRoleFilter('admin')} />
        <KpiCard title="Field Team" value={fieldCount} icon={HardHat} tone="orange" onClick={() => setRoleFilter('field')} />
        <KpiCard title="Citizens" value={citizenCount} icon={UserCheck} tone="green" onClick={() => setRoleFilter('citizen')} />
      </div>

      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] max-w-sm flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, department, ward..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pr-3 pl-9 text-xs focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'disabled')}
              aria-label="Filter by account status"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="disabled">Disabled Only</option>
            </select>
            <div className="flex gap-1 rounded-xl bg-[#F5F8FC] p-1 dark:bg-slate-900">
              {(['all', 'admin', 'field', 'citizen'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize whitespace-nowrap ${
                    roleFilter === r
                      ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {r === 'all' ? 'All' : r === 'field' ? 'Field' : r}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 font-semibold">User</th>
                <th className="py-2.5 font-semibold">Role</th>
                <th className="py-2.5 font-semibold">Department / Ward</th>
                <th className="py-2.5 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                  <td className="py-3">
                    <p className="font-semibold text-[#071B35] dark:text-white">{u.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {u.email}
                      {u.staffId ? ` · ${u.staffId}` : ''}
                    </p>
                  </td>
                  <td className="py-3">
                    <select
                      value={u.role}
                      aria-label={`Role for ${u.name}`}
                      onChange={(e) =>
                        handleUpdate(u.id, { role: e.target.value }, `Updated role for ${u.name}.`)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold capitalize dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="citizen">Citizen</option>
                      <option value="field">Field Team</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="py-3 text-slate-600 dark:text-slate-300">
                    <p>{u.department || '—'}</p>
                    <p className="text-[10.5px] text-slate-400">{u.ward || 'Patna'}</p>
                  </td>
                  <td className="py-3 font-semibold">
                    <span className={u.isActive ? 'text-[#159447] dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                      {u.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setResetUser(u)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-700 whitespace-nowrap"
                      >
                        <KeyRound className="h-3 w-3" /> Reset PW
                      </button>
                      {confirmToggleId === u.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdate(
                                u.id,
                                { isActive: !u.isActive },
                                `${u.name} ${u.isActive ? 'disabled' : 'activated'}.`
                              )
                            }
                            className={`rounded-lg px-2 py-1 text-[10.5px] font-semibold text-white ${
                              u.isActive ? 'bg-red-600' : 'bg-[#159447]'
                            }`}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmToggleId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[10.5px] font-semibold dark:border-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmToggleId(u.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                            u.isActive
                              ? 'bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950/30 dark:text-red-300'
                              : 'bg-emerald-50 text-[#159447] hover:bg-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-300'
                          }`}
                        >
                          {u.isActive ? 'Disable' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No accounts match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                  Create Authorized Account
                </h2>
                <p className="text-[11px] text-slate-500">
                  Admin and Field Team accounts can only be provisioned by an administrator.
                </p>
              </div>
              <button type="button" onClick={() => setShowCreate(false)} aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Full Name</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Email Address</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Mobile Number</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Temporary Password</label>
                  <div className="relative">
                    <input
                      type={showCreatePw ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="Min 6 characters"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 py-2 pr-9 pl-3 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePw(!showCreatePw)}
                      aria-label="Toggle password visibility"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showCreatePw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold">Role</label>
                  <select
                    value={form.role}
                    onChange={(e) => {
                      const role = e.target.value as UserRole;
                      setForm({
                        ...form,
                        role,
                        designation:
                          role === 'admin'
                            ? 'Municipal Administrator'
                            : role === 'field'
                            ? 'Field Inspector'
                            : 'Citizen',
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="field">Field Team</option>
                    <option value="admin">Admin</option>
                    <option value="citizen">Citizen</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Department</label>
                  <select
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    {deptNames.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Assigned Ward</label>
                  <select
                    value={form.ward}
                    onChange={(e) => setForm({ ...form, ward: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    {ALL_WARDS.map((w) => (
                      <option key={w.value} value={w.value}>{w.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Designation</label>
                <input
                  type="text"
                  placeholder="e.g., Drainage Supervisor"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#159447] py-2.5 font-semibold text-white hover:bg-[#117a3a] disabled:opacity-60"
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                Reset Password
              </h2>
              <button type="button" onClick={() => setResetUser(null)} aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="mt-4 space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Set a new password for <strong>{resetUser.name}</strong> ({resetUser.email}).
              </p>
              <div className="relative">
                <input
                  type={showResetPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="New password (min 6 chars)"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 py-2.5 pr-9 pl-3 dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPw(!showResetPw)}
                  aria-label="Toggle new password visibility"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
                >
                  {showResetPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#071B35] py-2.5 font-semibold text-white hover:bg-[#0E294D] dark:bg-[#159447]"
              >
                Confirm Reset
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
