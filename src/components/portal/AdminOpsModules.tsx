import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Lock,
  RefreshCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { downloadCsv, downloadJson } from '../../lib/export';
import type {
  ActivityLog,
  CitySettings,
  Complaint,
  ComplaintPriority,
  FieldStaff,
  FieldTask,
  LoginHistoryEntry,
} from '../../types';
import { KpiCard } from '../KpiCard';

// ---------------------------------------------------------------------------
// 1. SLA & Escalation Module (Admin Only)
// ---------------------------------------------------------------------------
interface SlaEscalationModuleProps {
  complaints: Complaint[];
  fieldStaff: FieldStaff[];
  onRefresh: () => Promise<void>;
}

function getSlaState(c: Complaint): { label: string; overdue: boolean; warning: boolean; hoursLeft: number | null } {
  if (c.status === 'Resolved' || c.status === 'Rejected') {
    return { label: 'Closed', overdue: false, warning: false, hoursLeft: null };
  }
  if (!c.slaDeadline) {
    return { label: 'No SLA Set', overdue: false, warning: false, hoursLeft: null };
  }
  const diffMs = new Date(c.slaDeadline).getTime() - Date.now();
  const hrs = Math.round(diffMs / (1000 * 60 * 60));
  if (hrs < 0) {
    return { label: `Overdue ${Math.abs(hrs)}h`, overdue: true, warning: false, hoursLeft: hrs };
  }
  if (hrs <= 6) {
    return { label: `${hrs}h left (Warning)`, overdue: false, warning: true, hoursLeft: hrs };
  }
  return { label: `${hrs}h remaining`, overdue: false, warning: false, hoursLeft: hrs };
}

export function SlaEscalationModule({
  complaints,
  fieldStaff,
  onRefresh,
}: SlaEscalationModuleProps) {
  const [filter, setFilter] = useState<'all' | 'overdue' | 'warning' | 'duplicates' | 'reopen'>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const overdueCount = complaints.filter((c) => getSlaState(c).overdue).length;
  const warningCount = complaints.filter((c) => getSlaState(c).warning).length;
  const duplicateCount = complaints.filter((c) => Boolean(c.duplicateOfId)).length;
  const reopenPending = complaints.filter(
    (c) => c.reopenRequested && c.reopenDecision === 'Pending'
  ).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      const sla = getSlaState(c);
      if (filter === 'overdue' && !sla.overdue) return false;
      if (filter === 'warning' && !sla.warning) return false;
      if (filter === 'duplicates' && !c.duplicateOfId) return false;
      if (filter === 'reopen' && !(c.reopenRequested && c.reopenDecision === 'Pending')) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.ward.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [complaints, filter, search]);

  const handlePatch = async (id: string, body: Record<string, unknown>, okMsg: string) => {
    setBusyId(id);
    setToast(null);
    try {
      await api.updateComplaint(id, body);
      await onRefresh();
      setToast({ type: 'ok', text: okMsg });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = () => {
    downloadCsv(
      `nagar360-sla-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Title', 'Ward', 'Priority', 'Status', 'SLA Target (h)', 'SLA State', 'Duplicate Of', 'Assigned Staff'],
      filtered.map((c) => [
        c.id,
        c.title,
        c.ward,
        c.priority,
        c.status,
        String(c.slaHours || 24),
        getSlaState(c).label,
        c.duplicateOfId || '',
        c.assignedStaffName || 'Unassigned',
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            SLA, Escalations &amp; Reopening Queue
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track rule-based resolution deadlines, flagged duplicates, and citizen reopen requests.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-[#0D213B] dark:text-white whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" /> Export SLA CSV
        </button>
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { key: 'all' as const, label: 'All Complaints', count: complaints.length, color: 'text-[#071B35] dark:text-white' },
          { key: 'overdue' as const, label: 'SLA Overdue', count: overdueCount, color: 'text-red-600 dark:text-red-400' },
          { key: 'warning' as const, label: 'Expiring ≤ 6h', count: warningCount, color: 'text-amber-600 dark:text-amber-400' },
          { key: 'duplicates' as const, label: 'Duplicates', count: duplicateCount, color: 'text-indigo-600 dark:text-indigo-400' },
          { key: 'reopen' as const, label: 'Reopen Pending', count: reopenPending, color: 'text-blue-600 dark:text-blue-400' },
        ].map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => setFilter(card.key)}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              filter === card.key
                ? 'border-[#159447] bg-emerald-50/50 dark:bg-emerald-950/20'
                : 'border-[#E8EDF4] bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#0D213B]'
            }`}
          >
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{card.label}</p>
            <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${card.color}`}>
              {card.count}
            </p>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search complaint ID, title, or ward..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pr-3 pl-9 text-xs focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">
            Showing {filtered.length} of {complaints.length} complaints
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 font-semibold">Complaint</th>
                <th className="py-2.5 font-semibold">Priority &amp; Flags</th>
                <th className="py-2.5 font-semibold">SLA Status</th>
                <th className="py-2.5 font-semibold">Assign Field Staff</th>
                <th className="py-2.5 text-right font-semibold">Escalation Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((c) => {
                const sla = getSlaState(c);
                return (
                  <tr key={c.id} className="align-top hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#071B35] dark:text-white">{c.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono text-[#159447]">{c.id}</span> · {c.category} · {c.ward} · {c.status}
                      </p>
                      {c.autoPriorityReason && (
                        <p className="mt-0.5 text-[10.5px] text-slate-400">
                          Rule: {c.autoPriorityReason}
                        </p>
                      )}
                      {c.reopenRequested && c.reopenDecision === 'Pending' && (
                        <div className="mt-2 rounded-xl border border-blue-200 bg-blue-50 p-2.5 text-[11px] text-blue-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
                          <p className="font-bold">Citizen reopen request</p>
                          <p className="mt-0.5">{c.reopenReason}</p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() =>
                                handlePatch(
                                  c.id,
                                  { reopenDecision: 'Approved' },
                                  `${c.id} reopened and set back to In Progress.`
                                )
                              }
                              className="rounded-lg bg-[#159447] px-3 py-1 text-[10.5px] font-semibold text-white hover:bg-[#117a3a]"
                            >
                              Approve Reopen
                            </button>
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() =>
                                handlePatch(
                                  c.id,
                                  { reopenDecision: 'Rejected' },
                                  `Reopen request declined for ${c.id}.`
                                )
                              }
                              className="rounded-lg bg-red-600 px-3 py-1 text-[10.5px] font-semibold text-white hover:bg-red-700"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <select
                        value={c.priority}
                        disabled={busyId === c.id}
                        onChange={(e) =>
                          handlePatch(
                            c.id,
                            { priority: e.target.value as ComplaintPriority },
                            `Priority updated for ${c.id}.`
                          )
                        }
                        aria-label={`Priority for ${c.id}`}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="Critical">Critical</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                      {c.duplicateOfId && (
                        <p className="mt-1.5 flex items-center gap-1 text-[10.5px] font-semibold text-amber-700 dark:text-amber-400">
                          <Copy className="h-3 w-3" />
                          Dup of {c.duplicateOfId}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          sla.overdue
                            ? 'text-red-600 dark:text-red-400'
                            : sla.warning
                            ? 'text-amber-600 dark:text-amber-400'
                            : sla.label === 'Closed'
                            ? 'text-[#159447] dark:text-emerald-400'
                            : 'text-blue-700 dark:text-blue-400'
                        }`}
                      >
                        {sla.overdue ? <AlertTriangle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                        {sla.label}
                      </span>
                      <p className="mt-0.5 text-[10.5px] text-slate-500 tabular-nums dark:text-slate-400">
                        Target: {c.slaHours || 24}h
                        {c.slaDeadline && ` · Due ${new Date(c.slaDeadline).toLocaleString()}`}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <select
                        value={c.assignedStaffId || ''}
                        disabled={busyId === c.id}
                        onChange={(e) => {
                          const staffObj = fieldStaff.find((s) => s.id === e.target.value);
                          if (!staffObj) return;
                          handlePatch(
                            c.id,
                            {
                              assignedStaffId: staffObj.id,
                              assignedStaffName: staffObj.name,
                              status: c.status === 'Submitted' || c.status === 'Under Review' ? 'Assigned' : c.status,
                            },
                            `${c.id} assigned to ${staffObj.name}.`
                          );
                        }}
                        aria-label={`Assign staff to ${c.id}`}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="">{c.assignedStaffName || 'Unassigned'}</option>
                        {fieldStaff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.ward})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() =>
                            handlePatch(
                              c.id,
                              { slaHours: 12 },
                              `Escalated ${c.id} SLA target to 12 hours.`
                            )
                          }
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300 whitespace-nowrap"
                        >
                          Escalate (12h)
                        </button>
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() =>
                            handlePatch(
                              c.id,
                              { slaHours: 48 },
                              `Extended ${c.id} SLA target to 48 hours.`
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#071B35] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white whitespace-nowrap"
                        >
                          Set 48h
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No complaints match this SLA filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Work Verification Queue (Admin Only)
// ---------------------------------------------------------------------------
interface WorkVerificationModuleProps {
  tasks: FieldTask[];
  onRefresh: () => Promise<void>;
}

const REJECT_REASONS = [
  'Photo unclear or blurry',
  'Work appears incomplete',
  'Debris not fully cleared',
  'Wrong location captured',
];

export function WorkVerificationModule({ tasks, onRefresh }: WorkVerificationModuleProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<{ label: string; url: string } | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!zoomPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomPhoto(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomPhoto]);

  const pendingQueue = tasks.filter(
    (t) => t.status === 'Work Completed' || t.supervisorStatus === 'Pending Review'
  );
  const approvedTasks = tasks.filter((t) => t.status === 'Verified');
  const rejectedTasks = tasks.filter((t) => t.status === 'Rejected');
  const reviewedTasks = [...approvedTasks, ...rejectedTasks];
  const withFullEvidence = pendingQueue.filter(
    (t) => Boolean(t.beforeImageUrl && t.afterImageUrl)
  ).length;

  const handleDecision = async (task: FieldTask, decision: 'Verified' | 'Rejected') => {
    const note = (notes[task.id] || '').trim();
    if (decision === 'Rejected' && !note) {
      setToast({
        type: 'err',
        text: `Please enter or pick a rejection reason before rejecting ${task.id}.`,
      });
      return;
    }
    setBusyId(task.id);
    setToast(null);
    try {
      await api.updateFieldTask(task.id, {
        status: decision,
        adminReviewNote:
          note ||
          (decision === 'Verified'
            ? 'Evidence reviewed and approved by Admin supervisor.'
            : 'Rework requested.'),
      });
      await onRefresh();
      setToast({
        type: 'ok',
        text:
          decision === 'Verified'
            ? `Approved ${task.id}. Linked complaint marked Resolved.`
            : `Rejected ${task.id} and sent back to ${task.assignedToName} with review note.`,
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
          Field Work Verification Queue
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Inspect photo evidence, GPS verification coordinates, and checklists before closing linked citizen complaints.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard title="Pending Review" value={pendingQueue.length} icon={Clock} tone="orange" />
        <KpiCard title="Before & After Ready" value={withFullEvidence} icon={ClipboardCheck} tone="blue" />
        <KpiCard title="Approved Tasks" value={approvedTasks.length} icon={CheckCircle2} tone="green" />
        <KpiCard title="Rejected / Rework" value={rejectedTasks.length} icon={XCircle} tone="red" />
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

      {pendingQueue.length === 0 ? (
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0D213B] dark:text-slate-400">
          <ClipboardCheck className="mx-auto mb-2 h-8 w-8 text-[#159447]" />
          <p className="font-semibold text-[#071B35] dark:text-white">Verification queue is clear</p>
          <p className="mt-1">Completed field tasks with photo evidence will appear here for supervisor sign-off.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingQueue.map((t) => {
            const checklist = t.checklist || [];
            const doneCount = checklist.filter((i) => i.done).length;
            const checkPct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;
            return (
              <div
                key={t.id}
                className="rounded-2xl border border-[#E8EDF4] bg-white p-5 dark:border-slate-800 dark:bg-[#0D213B]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-[#159447]">{t.id}</span>
                      {t.complaintId ? ` · Linked Complaint ${t.complaintId}` : ''} · {t.ward} · {t.priority} Priority
                    </p>
                    <h2 className="mt-0.5 font-display text-base font-bold text-[#071B35] dark:text-white">
                      {t.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t.location} · Submitted by <strong className="text-[#071B35] dark:text-slate-200">{t.assignedToName}</strong>
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    Pending Supervisor Review
                  </span>
                </div>

                {/* Photos with Lightbox */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    { label: 'Before Photo', url: t.beforeImageUrl },
                    { label: 'After Photo', url: t.afterImageUrl },
                    { label: 'Inspection Photo', url: t.inspectionImageUrl },
                  ].map((img) => (
                    <div
                      key={img.label}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">
                        <span>{img.label}</span>
                        {img.url && (
                          <button
                            type="button"
                            onClick={() => setZoomPhoto({ label: `${t.id} · ${img.label}`, url: img.url! })}
                            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#159447] hover:underline"
                          >
                            <ZoomIn className="h-3 w-3" /> Zoom
                          </button>
                        )}
                      </div>
                      {img.url ? (
                        <button
                          type="button"
                          onClick={() => setZoomPhoto({ label: `${t.id} · ${img.label}`, url: img.url! })}
                          className="block w-full"
                        >
                          <img
                            src={img.url}
                            alt={img.label}
                            referrerPolicy="no-referrer"
                            className="h-40 w-full object-cover transition-opacity hover:opacity-90"
                          />
                        </button>
                      ) : (
                        <div className="flex h-40 items-center justify-center text-[11px] text-slate-400">
                          Not uploaded
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Checklist & Decision */}
                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="rounded-xl bg-[#F5F8FC] p-3.5 text-xs lg:col-span-5 dark:bg-slate-900">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-[#071B35] dark:text-white">
                        Completion Checklist
                      </p>
                      <span className="font-semibold tabular-nums text-[#159447]">
                        {doneCount}/{checklist.length} ({checkPct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-[#159447]" style={{ width: `${checkPct}%` }} />
                    </div>
                    <ul className="mt-2.5 space-y-1 text-[11px]">
                      {checklist.length === 0 ? (
                        <li className="text-slate-400">No checklist items attached.</li>
                      ) : (
                        checklist.map((item) => (
                          <li key={item.id} className="flex items-center gap-1.5">
                            <CheckCircle2
                              className={`h-3.5 w-3.5 shrink-0 ${
                                item.done ? 'text-[#159447]' : 'text-slate-300 dark:text-slate-600'
                              }`}
                            />
                            <span className={item.done ? 'text-[#071B35] dark:text-slate-200' : 'text-slate-400'}>
                              {item.label}
                            </span>
                          </li>
                        ))
                      )}
                    </ul>
                    <p className="mt-3 font-mono text-[10.5px] text-slate-500 tabular-nums">
                      Evidence GPS:{' '}
                      {t.evidenceGpsLat && t.evidenceGpsLng
                        ? `${t.evidenceGpsLat.toFixed(5)}, ${t.evidenceGpsLng.toFixed(5)}`
                        : 'Not captured by device'}
                    </p>
                  </div>

                  <div className="space-y-3 lg:col-span-7">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <strong className="text-[#071B35] dark:text-white">Field Remarks:</strong>{' '}
                      {t.notes || 'No remarks provided.'}
                    </p>

                    <div>
                      <p className="mb-1.5 text-[11px] font-medium text-slate-500">Quick rejection reasons:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {REJECT_REASONS.map((reason) => (
                          <button
                            key={reason}
                            type="button"
                            onClick={() => setNotes({ ...notes, [t.id]: reason })}
                            className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-red-300 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          >
                            {reason}
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={notes[t.id] || ''}
                      onChange={(e) => setNotes({ ...notes, [t.id]: e.target.value })}
                      placeholder="Supervisor review note (required when rejecting)..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleDecision(t, 'Verified')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#117a3a] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve &amp; Resolve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleDecision(t, 'Rejected')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject &amp; Send Back
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reviewedTasks.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Recently Reviewed Submissions
          </h3>
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 font-semibold">Task</th>
                <th className="py-2 font-semibold">Field Worker</th>
                <th className="py-2 font-semibold">Decision</th>
                <th className="py-2 font-semibold">Supervisor Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {reviewedTasks.slice(0, 12).map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5">
                    <span className="font-mono text-[10.5px] text-[#159447]">{t.id}</span> ·{' '}
                    <span className="font-semibold text-[#071B35] dark:text-white">{t.title}</span>
                  </td>
                  <td className="py-2.5 text-slate-500 dark:text-slate-400">{t.assignedToName}</td>
                  <td className="py-2.5 font-semibold">
                    <span className={t.status === 'Verified' ? 'text-[#159447] dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                      {t.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-500 dark:text-slate-400">{t.adminReviewNote || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Zoom Photo Lightbox */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setZoomPhoto(null)}
        >
          <div className="max-w-3xl overflow-hidden rounded-2xl bg-[#071B35] p-3 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold">{zoomPhoto.label}</span>
              <button type="button" onClick={() => setZoomPhoto(null)} aria-label="Close photo preview">
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={zoomPhoto.url}
              alt={zoomPhoto.label}
              className="max-h-[75vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Audit Logs & Security Module (Admin Only)
// ---------------------------------------------------------------------------
interface AuditSecurityModuleProps {
  activityLogs: ActivityLog[];
  loginHistory: LoginHistoryEntry[];
}

export function AuditSecurityModule({ activityLogs, loginHistory }: AuditSecurityModuleProps) {
  const [authFilter, setAuthFilter] = useState<'All' | 'Success' | 'Failed' | 'Logout' | 'Demo Session'>('All');
  const [logCategory, setLogCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const failedLogins = loginHistory.filter((e) => e.status === 'Failed').length;
  const successLogins = loginHistory.filter((e) => e.status === 'Success').length;

  const filteredLogins = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loginHistory.filter((e) => {
      if (authFilter !== 'All' && e.status !== authFilter) return false;
      if (!q) return true;
      return e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q) || e.role.toLowerCase().includes(q);
    });
  }, [loginHistory, authFilter, search]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activityLogs.filter((l) => {
      if (logCategory !== 'all' && l.category !== logCategory) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.detail.toLowerCase().includes(q)
      );
    });
  }, [activityLogs, logCategory, search]);

  const handleBackup = async () => {
    setDownloading(true);
    setStatusMsg(null);
    try {
      const backup = await api.adminDownloadBackup();
      downloadJson(`nagar360-safe-backup-${new Date().toISOString().slice(0, 10)}.json`, backup);
      setStatusMsg({ type: 'ok', text: 'Safe JSON backup downloaded (password hashes excluded).' });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Could not download backup.' });
    } finally {
      setDownloading(false);
    }
  };

  const handleExportAuditCsv = () => {
    downloadCsv(
      `nagar360-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Timestamp', 'Actor', 'Category', 'Action', 'Detail'],
      filteredLogs.map((l) => [l.createdAt, l.actor, l.category, l.action, l.detail])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Audit Logs &amp; Security Controls
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Authentication history, operational audit trail, active RBAC protections, and safe JSON backups.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportAuditCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-[#0D213B] dark:text-white whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Export Audit CSV
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handleBackup}
            className="inline-flex items-center gap-2 rounded-xl bg-[#071B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E294D] disabled:opacity-50 dark:bg-[#159447] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Preparing...' : 'Safe JSON Backup'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            statusMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-[#159447]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard title="Auth Events" value={loginHistory.length} icon={Lock} tone="blue" />
        <KpiCard title="Successful Logins" value={successLogins} icon={ShieldCheck} tone="green" />
        <KpiCard title="Failed Attempts" value={failedLogins} icon={ShieldAlert} tone="red" />
        <KpiCard title="Audit Entries" value={activityLogs.length} icon={ClipboardCheck} tone="purple" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            title: 'In-Memory Session Auth',
            desc: 'Session tokens live strictly in JS memory — never stored in browser localStorage.',
            icon: Lock,
          },
          {
            title: 'Server-Side RBAC & Ownership',
            desc: 'Every API route validates role permissions and record ownership independently of the UI.',
            icon: ShieldCheck,
          },
          {
            title: 'Evidence & Upload Validation',
            desc: 'PNG/JPG/WEBP images under 1.8 MB only; field completion requires photo evidence.',
            icon: ShieldAlert,
          },
        ].map((pol) => {
          const Icon = pol.icon;
          return (
            <div
              key={pol.title}
              className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]"
            >
              <Icon className="h-5 w-5 text-[#159447]" />
              <h2 className="mt-2 text-xs font-bold text-[#071B35] dark:text-white">{pol.title}</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{pol.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search actor, email, action..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-[#0D213B] dark:text-white"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Authentication History
            </h2>
            <div className="flex flex-wrap gap-1 rounded-lg bg-[#F5F8FC] p-0.5 dark:bg-slate-900">
              {(['All', 'Success', 'Failed', 'Logout', 'Demo Session'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAuthFilter(st)}
                  className={`rounded-md px-2 py-1 text-[10.5px] font-semibold ${
                    authFilter === st
                      ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
          <table className="w-full min-w-[460px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 font-semibold">Account</th>
                <th className="py-2 font-semibold">Role</th>
                <th className="py-2 font-semibold">Event</th>
                <th className="py-2 text-right font-semibold">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLogins.slice(0, 35).map((entry) => (
                <tr key={entry.id}>
                  <td className="py-2.5">
                    <p className="font-semibold text-[#071B35] dark:text-white">{entry.name}</p>
                    <p className="text-[10.5px] text-slate-400">{entry.email}</p>
                  </td>
                  <td className="py-2.5 capitalize text-slate-500 dark:text-slate-400">{entry.role}</td>
                  <td className="py-2.5 font-semibold">
                    <span
                      className={
                        entry.status === 'Success'
                          ? 'text-[#159447] dark:text-emerald-400'
                          : entry.status === 'Failed'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-blue-600 dark:text-blue-400'
                      }
                    >
                      {entry.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right text-[10.5px] text-slate-400 tabular-nums">
                    {new Date(entry.at).toLocaleString()}
                  </td>
                </tr>
              ))}
              {filteredLogins.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No matching authentication events.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Operational Audit Trail
            </h2>
            <select
              value={logCategory}
              onChange={(e) => setLogCategory(e.target.value)}
              aria-label="Filter audit category"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Categories</option>
              <option value="complaint">Complaints</option>
              <option value="field">Field Ops</option>
              <option value="waste">Waste</option>
              <option value="project">Projects</option>
              <option value="alert">Alerts</option>
              <option value="system">System</option>
            </select>
          </div>
          <div className="max-h-[440px] divide-y divide-slate-100 overflow-y-auto pr-1 text-xs dark:divide-slate-800">
            {filteredLogs.slice(0, 40).map((log) => (
              <div key={log.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#071B35] dark:text-white">{log.action}</span>
                  <span className="shrink-0 text-[10.5px] text-slate-400 tabular-nums">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{log.detail}</p>
                <p className="mt-0.5 text-[10.5px] font-medium text-[#159447] dark:text-emerald-400">
                  {log.actor} · {log.category}
                </p>
              </div>
            ))}
            {filteredLogs.length === 0 && (
              <p className="py-8 text-center text-slate-500">No operational logs match your filter.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Public Transparency Management (Admin Only)
// ---------------------------------------------------------------------------
interface TransparencyAdminModuleProps {
  settings: CitySettings;
  onSettingsUpdated: (next: CitySettings) => void;
  onOpenPublicTransparency: () => void;
}

const NOTICE_PRESETS = [
  'Anonymized ward-wise civic resolution progress, public works updates, and sanitation efficiency for Patna citizens.',
  'Monsoon Preparedness Notice: Patna drainage and dewatering pump teams are prioritized across low-lying wards.',
  'Quarterly Civic Update: Public project milestones and department resolution rates compiled from verified records.',
];

export function TransparencyAdminModule({
  settings,
  onSettingsUpdated,
  onOpenPublicTransparency,
}: TransparencyAdminModuleProps) {
  const [enabled, setEnabled] = useState(settings.publicTransparencyEnabled ?? true);
  const [note, setNote] = useState(settings.transparencyNote || NOTICE_PRESETS[0]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setEnabled(settings.publicTransparencyEnabled ?? true);
    setNote(settings.transparencyNote || NOTICE_PRESETS[0]);
  }, [settings.publicTransparencyEnabled, settings.transparencyNote]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await api.saveSettings({
        publicTransparencyEnabled: enabled,
        transparencyNote: note.trim(),
      });
      onSettingsUpdated(res.settings);
      setSavedMsg({ type: 'ok', text: 'Public Transparency Portal settings saved.' });
    } catch (err) {
      setSavedMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Public Transparency Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure open visibility and the citizen-facing notice on the Patna Transparency Portal (/transparency).
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPublicTransparency}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#159447] bg-emerald-50 px-4 py-2 text-xs font-semibold text-[#159447] hover:bg-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-300 whitespace-nowrap"
        >
          <Eye className="h-4 w-4" />
          Preview Portal
          <ExternalLink className="h-3.5 w-3.5" />
        </button>
      </div>

      {savedMsg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            savedMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-[#159447]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {savedMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-[#E8EDF4] bg-white p-6 text-xs lg:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]"
        >
          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl bg-[#F8FAFC] p-4 dark:bg-slate-900">
            <div>
              <p className="font-bold text-[#071B35] dark:text-white">
                Enable Public Transparency Portal
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Allow unauthenticated visitors to view anonymized ward statistics, department performance, and public works. Personal contact details are never exposed.
              </p>
            </div>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 text-[#159447] focus:ring-[#159447]"
            />
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="font-semibold text-[#071B35] dark:text-slate-200">
                Public Banner Message
              </label>
              <span className="text-[10.5px] text-slate-400 tabular-nums">{note.length}/360</span>
            </div>
            <textarea
              rows={4}
              maxLength={360}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-slate-500">Quick templates:</p>
            <div className="space-y-1.5">
              {NOTICE_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setNote(preset)}
                  className="block w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-left text-[11px] text-slate-600 hover:border-[#159447] hover:text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#159447] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#117a3a] disabled:opacity-50"
          >
            <RefreshCcw className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Transparency Settings'}
          </button>
        </form>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
          <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
            Live Citizen Preview
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            How the banner renders on the open Patna Transparency Portal
          </p>
          <div className="mt-4 overflow-hidden rounded-xl bg-[#071B35] p-5 text-white">
            <p className="text-[11px] font-medium text-[#4ADE80]">
              Status: {enabled ? 'Publicly Visible' : 'Hidden from Public'}
            </p>
            <h3 className="mt-1 font-display text-base font-bold">
              Patna Open Civic Data
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-200">
              {note || 'Add a public notice message to preview it here.'}
            </p>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Exposed data is strictly limited to anonymized ward totals, department rates, completed works titles, and public infrastructure counts.
          </p>
        </div>
      </div>
    </div>
  );
}
