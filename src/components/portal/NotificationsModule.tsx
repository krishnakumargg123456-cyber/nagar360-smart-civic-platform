import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Download,
  Info,
  Search,
  Send,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { api } from '../../lib/api';
import { downloadCsv } from '../../lib/export';
import { PATNA_WARD_OPTIONS } from '../../lib/patnaWards';
import type { AlertNotification, AuthUser } from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type MapMarkerItem } from '../PatnaMap';

interface NotificationsModuleProps {
  user: AuthUser;
  notifications: AlertNotification[];
  onRefresh: () => Promise<void>;
}

const ALERT_TEMPLATES = [
  {
    label: 'Monsoon Waterlogging',
    title: 'Waterlogging Advisory',
    message: 'Dewatering pumps have been deployed in low-lying lanes. Citizens are advised to avoid submerged stretches.',
    severity: 'Critical',
    audience: 'All',
  },
  {
    label: 'Waste Delay',
    title: 'Waste Pickup Schedule Notice',
    message: 'Morning waste collection route is delayed by 45 minutes due to vehicle rotation. Evening pickup remains unchanged.',
    severity: 'Important',
    audience: 'Citizens',
  },
  {
    label: 'Road Diversion',
    title: 'Traffic Diversion Notice',
    message: 'Temporary road restoration work is underway. Please plan alternate routes during peak hours.',
    severity: 'Info',
    audience: 'All',
  },
  {
    label: 'Field Briefing',
    title: 'Daily SLA Priority Briefing',
    message: 'Please prioritize all Critical and overdue ward complaints before noon and attach clear before/after photos.',
    severity: 'Important',
    audience: 'Field Team',
  },
];

export function NotificationsModule({ user, notifications, onRefresh }: NotificationsModuleProps) {
  const [tab, setTab] = useState<'All' | 'Critical' | 'Important' | 'Info' | 'Resolved'>('All');
  const [audienceFilter, setAudienceFilter] = useState<'All' | 'Citizens' | 'Field Team' | 'Admin'>('All');
  const [search, setSearch] = useState('');
  const [showSend, setShowSend] = useState(false);
  const [form, setForm] = useState({
    title: '',
    message: '',
    severity: 'Important',
    ward: 'All Wards',
    audience: 'Citizens',
    scheduledFor: '',
  });
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const critical = notifications.filter((n) => n.severity === 'Critical' && !n.isResolved).length;
  const important = notifications.filter((n) => n.severity === 'Important' && !n.isResolved).length;
  const info = notifications.filter((n) => n.severity === 'Info' && !n.isResolved).length;
  const resolved = notifications.filter((n) => n.isResolved).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((n) => {
      if (tab === 'Resolved' && !n.isResolved) return false;
      if (tab !== 'All' && tab !== 'Resolved' && (n.isResolved || n.severity !== tab)) return false;
      if (audienceFilter !== 'All' && n.audience !== audienceFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        n.ward.toLowerCase().includes(q)
      );
    });
  }, [notifications, tab, audienceFilter, search]);

  const markers: MapMarkerItem[] = useMemo(
    () =>
      filtered.map((n) => ({
        id: n.id,
        lat: n.lat,
        lng: n.lng,
        title: n.title,
        subtitle: `${n.ward} · ${n.message}`,
        badge: n.severity,
        meta: n.timeLabel,
        color: n.isResolved ? 'green' : n.severity === 'Critical' ? 'red' : n.severity === 'Important' ? 'orange' : 'blue',
        symbol: n.isResolved ? '✓' : '!',
      })),
    [filtered]
  );

  const donutData = useMemo(() => {
    const rows = [
      { name: 'Critical', value: critical, color: '#DC2626' },
      { name: 'Important', value: important, color: '#D97706' },
      { name: 'Info', value: info, color: '#2563EB' },
      { name: 'Resolved', value: resolved, color: '#159447' },
    ].filter((r) => r.value > 0);
    return rows.length > 0 ? rows : [{ name: 'No Data', value: 1, color: '#CBD5E1' }];
  }, [critical, important, info, resolved]);

  const handleResolve = async (id: string) => {
    setToast(null);
    try {
      await api.resolveNotification(id);
      await onRefresh();
      setToast({ type: 'ok', text: 'Alert marked resolved.' });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Unable to resolve alert.' });
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    try {
      await api.createNotification(form);
      await onRefresh();
      setShowSend(false);
      setForm({ ...form, title: '', message: '', scheduledFor: '' });
      setToast({
        type: 'ok',
        text: form.scheduledFor ? 'Alert scheduled successfully.' : 'Broadcast alert published.',
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Admin access required.' });
    }
  };

  const handleExport = () => {
    downloadCsv(
      `nagar360-alerts-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Title', 'Severity', 'Category', 'Ward', 'Audience', 'Resolved', 'Message'],
      filtered.map((n) => [n.id, n.title, n.severity, n.category, n.ward, n.audience, n.isResolved ? 'Yes' : 'No', n.message])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Alerts &amp; Civic Broadcasts
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Publish targeted advisories to Citizens, Field Teams, or Admin desks and track active ward alerts.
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
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => setShowSend(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#117a3a] whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" /> Broadcast Alert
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard title="Total Alerts" value={notifications.length} icon={Bell} tone="blue" onClick={() => setTab('All')} />
        <KpiCard title="Active Critical" value={critical} icon={AlertTriangle} tone="red" onClick={() => setTab('Critical')} />
        <KpiCard title="Important" value={important} icon={Info} tone="orange" onClick={() => setTab('Important')} />
        <KpiCard title="Info Advisories" value={info} icon={Calendar} tone="purple" onClick={() => setTab('Info')} />
        <KpiCard title="Resolved" value={resolved} icon={CheckCircle2} tone="green" onClick={() => setTab('Resolved')} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, ward, message..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pr-3 pl-8 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <select
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value as 'All' | 'Citizens' | 'Field Team' | 'Admin')}
              aria-label="Filter by audience"
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="All">All Audiences</option>
              <option value="Citizens">Citizens</option>
              <option value="Field Team">Field Team</option>
              <option value="Admin">Admin</option>
            </select>
          </div>

          <div className="mb-3 flex flex-wrap gap-1 rounded-xl bg-[#F5F8FC] p-1 dark:bg-slate-900">
            {(['All', 'Critical', 'Important', 'Info', 'Resolved'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  tab === t ? 'bg-[#071B35] text-white dark:bg-[#159447]' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
            {filtered.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
                  n.severity === 'Critical' && !n.isResolved
                    ? 'border-red-200 bg-red-50/70 dark:border-red-900/40 dark:bg-red-950/30'
                    : 'border-slate-100 bg-[#F8FAFC] dark:border-slate-800 dark:bg-slate-900/60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#071B35] dark:text-white">{n.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{n.message}</p>
                  <p className="mt-1 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                    <span
                      className={
                        n.isResolved
                          ? 'text-[#159447]'
                          : n.severity === 'Critical'
                          ? 'text-red-600'
                          : n.severity === 'Important'
                          ? 'text-amber-600'
                          : 'text-blue-600'
                      }
                    >
                      {n.isResolved ? 'Resolved' : n.severity}
                    </span>
                    {' · '}
                    {n.ward} · {n.audience} · {n.timeLabel}
                  </p>
                </div>
                {!n.isResolved && user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleResolve(n.id)}
                    className="shrink-0 rounded-lg bg-[#159447] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#117a3a] whitespace-nowrap"
                  >
                    Resolve
                  </button>
                )}
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="py-10 text-center text-xs text-slate-500">
                No alerts match your filters.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-5 xl:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
            <h2 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
              Alert Distribution Map
            </h2>
            <PatnaMap markers={markers} styleMode="satellite" heightClass="h-[280px]" />
          </div>

          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
            <h3 className="mb-2 font-display text-sm font-bold text-[#071B35] dark:text-white">
              Severity Breakdown
            </h3>
            <div className="flex items-center gap-6">
              <div className="relative h-32 w-32 shrink-0 min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={128}>
                  <PieChart>
                    <Pie data={donutData} dataKey="value" innerRadius={38} outerRadius={56} strokeWidth={0}>
                      {donutData.map((d) => <Cell key={d.name} fill={d.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-lg font-bold tabular-nums">{notifications.length}</span>
                  <span className="text-[9.5px] text-slate-500">Total</span>
                </div>
              </div>
              <div className="flex-1 space-y-2 text-xs">
                <div className="flex justify-between"><span>Critical</span><span className="font-bold text-red-600 tabular-nums">{critical}</span></div>
                <div className="flex justify-between"><span>Important</span><span className="font-bold text-amber-600 tabular-nums">{important}</span></div>
                <div className="flex justify-between"><span>Info</span><span className="font-bold text-blue-600 tabular-nums">{info}</span></div>
                <div className="flex justify-between"><span>Resolved</span><span className="font-bold text-[#159447] tabular-nums">{resolved}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Send Alert Modal */}
      {showSend && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                Send / Schedule Broadcast Alert
              </h3>
              <button type="button" onClick={() => setShowSend(false)} aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-medium text-slate-500">Quick advisory templates:</p>
              <div className="flex flex-wrap gap-1.5">
                {ALERT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        title: tpl.title,
                        message: tpl.message,
                        severity: tpl.severity,
                        audience: tpl.audience,
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium hover:border-[#159447] dark:border-slate-700 dark:bg-slate-900"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSend} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Alert Title</label>
                <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Message</label>
                <textarea rows={3} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold">Severity</label>
                  <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className="w-full rounded-xl border border-slate-200 px-2 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <option>Critical</option>
                    <option>Important</option>
                    <option>Info</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Ward</label>
                  <select value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} className="w-full rounded-xl border border-slate-200 px-2 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <option>All Wards</option>
                    {PATNA_WARD_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>{w.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Audience</label>
                  <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} className="w-full rounded-xl border border-slate-200 px-2 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <option>All</option>
                    <option>Citizens</option>
                    <option>Field Team</option>
                    <option>Admin</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Schedule (Optional)</label>
                <input type="datetime-local" value={form.scheduledFor} onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <button type="submit" className="w-full rounded-xl bg-[#159447] py-2.5 font-semibold text-white hover:bg-[#117a3a]">
                {form.scheduledFor ? 'Schedule Broadcast' : 'Send Broadcast Now'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
