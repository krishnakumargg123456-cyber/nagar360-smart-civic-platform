import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  Recycle,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { api } from '../../lib/api';
import { NAGAR_ASSETS } from '../../lib/assets';
import { downloadCsv } from '../../lib/export';
import { PATNA_WARD_OPTIONS } from '../../lib/patnaWards';
import type { ActivityLog, WastePoint, WasteVehicle } from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type HotspotCircle, type MapMarkerItem } from '../PatnaMap';

interface WasteModuleProps {
  vehicles: WasteVehicle[];
  points: WastePoint[];
  activityLogs: ActivityLog[];
  onRefresh: () => Promise<void>;
}

export function WasteModule({ vehicles, points, activityLogs, onRefresh }: WasteModuleProps) {
  const [filter, setFilter] = useState<'All' | 'Collected' | 'Pending' | 'Missed' | 'Hotspot'>('All');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(vehicles[0]?.id || '');
  const [showReportModal, setShowReportModal] = useState(false);
  const [newPoint, setNewPoint] = useState({ name: '', wardNumber: 12, status: 'Missed', tons: 5 });
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];

  const stats = useMemo(() => {
    const totalTons = Number(points.reduce((sum, p) => sum + (p.tons || 0), 0).toFixed(1));
    const collectedPts = points.filter((p) => p.status === 'Collected');
    const collectedTons = Number(collectedPts.reduce((sum, p) => sum + (p.tons || 0), 0).toFixed(1));
    const missedHotspots = points.filter((p) => p.status === 'Missed' || p.status === 'Hotspot').length;
    const activeVehicles = vehicles.filter(
      (v) => v.status === 'On Route' || v.status === 'Collecting Waste'
    ).length;
    const efficiencyPct = points.length > 0 ? Math.round((collectedPts.length / points.length) * 100) : 0;
    return { totalTons, collectedTons, missedHotspots, activeVehicles, efficiencyPct };
  }, [points, vehicles]);

  const statusDonut = useMemo(() => {
    const c = points.filter((p) => p.status === 'Collected').length;
    const p = points.filter((pt) => pt.status === 'Pending').length;
    const m = points.filter((pt) => pt.status === 'Missed' || pt.status === 'Hotspot').length;
    const rows = [
      { name: 'Collected', value: c, color: '#159447' },
      { name: 'Pending', value: p, color: '#D97706' },
      { name: 'Missed / Hotspot', value: m, color: '#DC2626' },
    ].filter((r) => r.value > 0);
    return rows.length > 0 ? rows : [{ name: 'No Data', value: 1, color: '#CBD5E1' }];
  }, [points]);

  const filteredPoints = useMemo(
    () => points.filter((p) => filter === 'All' || p.status === filter),
    [points, filter]
  );

  const markers: MapMarkerItem[] = useMemo(
    () => [
      ...vehicles.map((v) => ({
        id: v.id,
        lat: v.lat,
        lng: v.lng,
        title: `${v.id} · ${v.type}`,
        subtitle: `${v.driver} · ${v.ward}`,
        badge: v.status,
        meta: `${v.progressPct}% route`,
        color: 'green' as const,
        symbol: 'T',
      })),
      ...filteredPoints.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        title: p.name,
        subtitle: `${p.ward} · ${p.tons} Tons`,
        badge: p.status,
        color:
          p.status === 'Collected'
            ? ('green' as const)
            : p.status === 'Missed' || p.status === 'Hotspot'
            ? ('red' as const)
            : ('orange' as const),
        symbol: 'W',
      })),
    ],
    [vehicles, filteredPoints]
  );

  const hotspots: HotspotCircle[] = useMemo(
    () =>
      filter === 'All' || filter === 'Hotspot' || filter === 'Missed'
        ? filteredPoints
            .filter((p) => p.status === 'Hotspot' || p.status === 'Missed')
            .map((p) => ({
              lat: p.lat,
              lng: p.lng,
              radius: 360,
              color: p.status === 'Hotspot' ? '#DC2626' : '#D97706',
              label: `${p.name} (${p.status})`,
            }))
        : [],
    [filter, filteredPoints]
  );

  const handleDispatch = async (id: string, status: WasteVehicle['status']) => {
    setToast(null);
    try {
      await api.dispatchVehicle(id, { status });
      await onRefresh();
      setToast({ type: 'ok', text: `Vehicle ${id} updated to ${status}.` });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Unable to dispatch vehicle.' });
    }
  };

  const handleReportMissed = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    try {
      await api.reportMissedWaste(newPoint);
      await onRefresh();
      setShowReportModal(false);
      setNewPoint({ name: '', wardNumber: 12, status: 'Missed', tons: 5 });
      setToast({ type: 'ok', text: 'Waste pickup issue logged and plotted on map.' });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Unable to log pickup issue.' });
    }
  };

  const handleExport = () => {
    downloadCsv(
      `nagar360-waste-points-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Collection Point', 'Ward', 'Status', 'Volume (Tons)', 'Lat', 'Lng'],
      filteredPoints.map((p) => [p.id, p.name, p.ward, p.status, String(p.tons), String(p.lat), String(p.lng)])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Waste Management &amp; Fleet Dispatch
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monitor Patna collection vehicles, waste hotspots, and route completion across pilot wards.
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
            onClick={() => setShowReportModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E294D] dark:bg-[#159447] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> Log Missed / Hotspot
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
          <button type="button" onClick={() => setToast(null)} className="underline">Dismiss</button>
        </div>
      )}

      {/* Honest live KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard title="Logged Waste Volume" value={`${stats.totalTons} t`} icon={Trash2} tone="blue" />
        <KpiCard title="Collected Volume" value={`${stats.collectedTons} t`} icon={CheckCircle2} tone="green" />
        <KpiCard title="Missed / Hotspots" value={stats.missedHotspots} icon={AlertTriangle} tone="orange" />
        <KpiCard title="Point Efficiency" value={`${stats.efficiencyPct}%`} trend={`${stats.activeVehicles}/${vehicles.length} active`} trendPositive={stats.activeVehicles > 0} icon={Recycle} tone="green" />
      </div>

      {/* Map + Fleet Dispatch */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-8 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Waste Collection Map
            </h2>
            <div className="flex flex-wrap gap-1 rounded-xl bg-[#F5F8FC] p-1 dark:bg-slate-900">
              {(['All', 'Collected', 'Pending', 'Missed', 'Hotspot'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                    filter === tab
                      ? 'bg-[#159447] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <PatnaMap
            markers={markers}
            hotspots={hotspots}
            showRoutes
            styleMode="satellite"
            heightClass="h-[340px]"
          />
          <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
            Showing {vehicles.length} vehicles (T) and {filteredPoints.length} collection points (W) across Patna.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Fleet Dispatch Control
            </h2>
            <span className="text-[11px] font-semibold text-[#159447] tabular-nums">{vehicles.length} Vehicles</span>
          </div>

          {activeVehicle && (
            <div className="rounded-xl bg-[#F8FAFC] p-3.5 dark:bg-slate-900">
              <div className="flex gap-3">
                <img
                  src={NAGAR_ASSETS.wasteTruck}
                  alt="Waste collection vehicle"
                  referrerPolicy="no-referrer"
                  className="h-20 w-24 shrink-0 rounded-lg object-cover bg-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#071B35] dark:text-white">
                      {activeVehicle.id}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#159447]">
                      {activeVehicle.status}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-slate-600 dark:text-slate-300">
                    {activeVehicle.ward} · {activeVehicle.driver}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    ETA: {activeVehicle.etaMinutes} min
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-[#159447]"
                        style={{ width: `${activeVehicle.progressPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold tabular-nums">{activeVehicle.progressPct}%</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleDispatch(activeVehicle.id, 'On Route')}
                  className="rounded-lg bg-[#159447] py-1.5 text-[11px] font-semibold text-white hover:bg-[#117a3a]"
                >
                  On Route
                </button>
                <button
                  type="button"
                  onClick={() => handleDispatch(activeVehicle.id, 'Collecting Waste')}
                  className="rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-[#071B35] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  Collecting
                </button>
                <button
                  type="button"
                  onClick={() => handleDispatch(activeVehicle.id, 'Idle')}
                  className="rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-[#071B35] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  Idle
                </button>
              </div>
            </div>
          )}

          <div className="mt-3 space-y-1.5">
            {vehicles.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedVehicleId(v.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                  activeVehicle?.id === v.id
                    ? 'border-[#159447] bg-emerald-50/50 dark:bg-emerald-950/30'
                    : 'border-slate-100 hover:bg-[#F8FAFC] dark:border-slate-800'
                }`}
              >
                <span className="flex items-center gap-2 font-mono font-semibold">
                  <Truck className="h-3.5 w-3.5 text-[#159447]" />
                  {v.id}
                </span>
                <span className="text-[11px] text-slate-500">{v.status} · {v.ward}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Collection Points Table + Status Breakdown + Logs */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Collection Points Register
          </h3>
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800">
                <th className="py-2 font-semibold">Location</th>
                <th className="py-2 font-semibold">Ward</th>
                <th className="py-2 text-right font-semibold">Volume</th>
                <th className="py-2 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPoints.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 font-semibold text-[#071B35] dark:text-white">{p.name}</td>
                  <td className="py-2.5 text-slate-500">{p.ward}</td>
                  <td className="py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">{p.tons} Tons</td>
                  <td className="py-2.5 text-right font-semibold">
                    <span
                      className={
                        p.status === 'Collected'
                          ? 'text-[#159447]'
                          : p.status === 'Pending'
                          ? 'text-amber-600'
                          : 'text-red-600'
                      }
                    >
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredPoints.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No waste collection points match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-5 xl:col-span-5">
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
            <h3 className="mb-2 font-display text-sm font-bold text-[#071B35] dark:text-white">
              Point Status Mix
            </h3>
            <div className="flex items-center gap-4">
              <div className="relative h-32 w-32 shrink-0 min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={128}>
                  <PieChart>
                    <Pie data={statusDonut} dataKey="value" innerRadius={38} outerRadius={56} strokeWidth={0}>
                      {statusDonut.map((d) => <Cell key={d.name} fill={d.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-lg font-bold tabular-nums">{stats.efficiencyPct}%</span>
                  <span className="text-[9.5px] text-slate-500">Collected</span>
                </div>
              </div>
              <div className="flex-1 space-y-2 text-xs">
                {statusDonut.map((d) => (
                  <div key={d.name} className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">{d.name}</span>
                    <span className="font-bold tabular-nums" style={{ color: d.color }}>{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
            <h3 className="mb-2 font-display text-sm font-bold text-[#071B35] dark:text-white">
              Recent Waste Dispatch Logs
            </h3>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {activityLogs.filter((a) => a.category === 'waste').slice(0, 4).map((a) => (
                <div key={a.id} className="py-2">
                  <p className="font-semibold text-[#071B35] dark:text-white">{a.action}</p>
                  <p className="text-[11px] text-slate-500">{a.detail} · {a.timeLabel}</p>
                </div>
              ))}
              {activityLogs.filter((a) => a.category === 'waste').length === 0 && (
                <p className="py-4 text-center text-slate-500">No recent waste dispatch events.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Report Missed Pickup Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0D213B]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                Log Missed Pickup / Hotspot
              </h3>
              <button type="button" onClick={() => setShowReportModal(false)} aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleReportMissed} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Collection Point Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Boring Road Crossing Bin"
                  value={newPoint.name}
                  onChange={(e) => setNewPoint({ ...newPoint, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold">Ward</label>
                  <select
                    value={newPoint.wardNumber}
                    onChange={(e) => setNewPoint({ ...newPoint, wardNumber: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-2 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    {PATNA_WARD_OPTIONS.map((w) => (
                      <option key={w.number} value={w.number}>{w.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Type</label>
                  <select
                    value={newPoint.status}
                    onChange={(e) => setNewPoint({ ...newPoint, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="Missed">Missed</option>
                    <option value="Hotspot">Hotspot</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Est. Tons</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={newPoint.tons}
                    onChange={(e) => setNewPoint({ ...newPoint, tons: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#159447] py-2.5 font-semibold text-white hover:bg-[#117a3a]"
              >
                Log Pickup Issue
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
