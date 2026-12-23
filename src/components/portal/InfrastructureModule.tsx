import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  Search,
  Wrench,
  XCircle,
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
import { NAGAR_ASSETS } from '../../lib/assets';
import { downloadCsv } from '../../lib/export';
import type { CityProject, InfrastructureAsset } from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type MapMarkerItem } from '../PatnaMap';

interface InfrastructureModuleProps {
  assets: InfrastructureAsset[];
  projects: CityProject[];
}

export function InfrastructureModule({ assets, projects }: InfrastructureModuleProps) {
  const [layer, setLayer] = useState<'All' | 'Road' | 'Drainage' | 'Streetlight' | 'Bridge' | 'Asset'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | InfrastructureAsset['status']>('All');
  const [search, setSearch] = useState('');
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('satellite');

  const stats = useMemo(() => {
    const total = assets.length;
    const operational = assets.filter((a) => a.status === 'Operational').length;
    const maintenance = assets.filter((a) => a.status === 'Under Maintenance').length;
    const outOfService = assets.filter((a) => a.status === 'Out of Service').length;
    const highAlerts = assets.filter((a) => a.alertSeverity === 'High').length;
    const operationalPct = total > 0 ? Math.round((operational / total) * 100) : 0;
    return { total, operational, maintenance, outOfService, highAlerts, operationalPct };
  }, [assets]);

  const assetDonut = useMemo(
    () => [
      { name: 'Operational', value: stats.operational, color: '#159447' },
      { name: 'Under Maintenance', value: stats.maintenance, color: '#F59E0B' },
      { name: 'Out of Service', value: stats.outOfService, color: '#DC2626' },
    ],
    [stats]
  );

  const typeBreakdown = useMemo(() => {
    const types: InfrastructureAsset['type'][] = ['Road', 'Drainage', 'Streetlight', 'Bridge', 'Asset'];
    return types
      .map((type) => ({
        type,
        operational: assets.filter((a) => a.type === type && a.status === 'Operational').length,
        attention: assets.filter((a) => a.type === type && a.status !== 'Operational').length,
      }))
      .filter((row) => row.operational + row.attention > 0);
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (layer !== 'All' && a.type !== layer) return false;
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.id} ${a.name} ${a.type} ${a.ward} ${a.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, layer, statusFilter, search]);

  const markers: MapMarkerItem[] = useMemo(
    () =>
      filteredAssets.map((a) => ({
        id: a.id,
        lat: a.lat,
        lng: a.lng,
        title: a.name,
        subtitle: `${a.type} · ${a.ward}`,
        badge: a.status,
        meta: a.trafficLevel,
        color:
          a.status === 'Out of Service'
            ? 'red'
            : a.status === 'Under Maintenance'
            ? 'orange'
            : a.type === 'Bridge'
            ? 'blue'
            : 'green',
        symbol: a.type[0],
      })),
    [filteredAssets]
  );

  const alertAssets = useMemo(
    () =>
      assets
        .filter((a) => a.alertSeverity)
        .sort((a, b) => {
          const rank = { High: 0, Medium: 1, Low: 2 };
          return (rank[a.alertSeverity || 'Low'] ?? 3) - (rank[b.alertSeverity || 'Low'] ?? 3);
        }),
    [assets]
  );

  const handleExport = () => {
    downloadCsv(
      'nagar360-infrastructure-assets.csv',
      ['ID', 'Name', 'Type', 'Ward', 'Status', 'Alert Severity', 'Traffic Level', 'Updated At', 'Description'],
      filteredAssets.map((a) => [
        a.id,
        a.name,
        a.type,
        a.ward,
        a.status,
        a.alertSeverity || '',
        a.trafficLevel || '',
        a.updatedAt,
        a.description,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
            Mobility & Infrastructure Assets
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live register of Patna roads, drainage corridors, streetlights, bridges, and civic utilities
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF4] bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0D213B] dark:text-white dark:hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" /> Export Assets CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard title="Total Assets" value={stats.total} subtitle="Tracked in GIS" icon={Building2} tone="blue" />
        <KpiCard title="Operational" value={stats.operational} subtitle={`${stats.operationalPct}% healthy`} icon={CheckCircle2} tone="green" />
        <KpiCard title="Under Maintenance" value={stats.maintenance} subtitle="Service active" icon={Wrench} tone="orange" />
        <KpiCard title="Out of Service" value={stats.outOfService} subtitle="Needs dispatch" icon={XCircle} tone="red" />
        <KpiCard title="High Alerts" value={stats.highAlerts} subtitle="Priority corridors" icon={AlertTriangle} tone="purple" />
      </div>

      {/* Infrastructure Map + Live Alerts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-8 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Spatial Infrastructure Map
            </h2>
            <div className="flex flex-wrap items-center gap-1">
              {(['All', 'Road', 'Drainage', 'Streetlight', 'Bridge', 'Asset'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLayer(tab)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    layer === tab
                      ? 'bg-[#159447] text-white'
                      : 'bg-[#F5F8FC] text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab === 'All' ? 'All Assets' : `${tab}s`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setMapStyle(mapStyle === 'satellite' ? 'streets' : 'satellite')}
                className="ml-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#071B35] dark:border-slate-700 dark:text-white"
              >
                {mapStyle === 'satellite' ? 'Street' : 'Satellite'}
              </button>
            </div>
          </div>
          <PatnaMap markers={markers} styleMode={mapStyle} showRoutes heightClass="h-[340px]" />
          <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#159447]" />Operational</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />Under Maintenance</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-600" />Out of Service</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" />Bridge Corridor</span>
          </div>
        </div>

        <div className="flex flex-col gap-4 xl:col-span-4">
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
            <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
              Active Corridor Alerts
              <span className="ml-2 text-xs font-medium text-slate-400 tabular-nums">({alertAssets.length})</span>
            </h3>
            {alertAssets.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">All monitored corridors are clear.</p>
            ) : (
              <div className="max-h-[200px] space-y-2 overflow-y-auto pr-1">
                {alertAssets.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] p-2.5 dark:bg-slate-800/60">
                    <img
                      src={a.type === 'Drainage' ? NAGAR_ASSETS.waterloggingRoad : a.type === 'Road' ? NAGAR_ASSETS.roadPothole : NAGAR_ASSETS.bridgeMobility}
                      alt={a.name}
                      className="h-11 w-11 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#071B35] dark:text-white">{a.name}</p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {a.ward} · {a.status}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        a.alertSeverity === 'High'
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                          : a.alertSeverity === 'Medium'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                          : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                      }`}
                    >
                      {a.alertSeverity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
            <h3 className="mb-2 font-display text-sm font-bold text-[#071B35] dark:text-white">
              Asset Health Mix
            </h3>
            <div className="flex items-center gap-3">
              <div className="relative h-28 w-28 shrink-0 min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={112}>
                  <PieChart>
                    <Pie data={assetDonut} dataKey="value" innerRadius={32} outerRadius={48} strokeWidth={0}>
                      {assetDonut.map((d) => <Cell key={d.name} fill={d.color} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-base font-bold tabular-nums text-[#071B35] dark:text-white">
                    {stats.operationalPct}%
                  </span>
                  <span className="text-[9px] text-slate-500 dark:text-slate-400">Healthy</span>
                </div>
              </div>
              <div className="flex-1 space-y-1.5 text-[11px]">
                {assetDonut.map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-[#071B35] dark:text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color }} />
                      {d.name}
                    </span>
                    <span className="font-bold tabular-nums">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Breakdown by Type + Linked Project Progress */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Assets by Type (Operational vs Needs Attention)
          </h3>
          {typeBreakdown.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">No infrastructure assets registered.</p>
          ) : (
            <div className="h-[200px] min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                <BarChart data={typeBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="type" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="operational" name="Operational" fill="#159447" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="attention" name="Needs Attention" fill="#F59E0B" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Linked Capital Projects Progress
          </h3>
          {projects.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">No projects currently tracked.</p>
          ) : (
            <div className="space-y-3">
              {projects.slice(0, 4).map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <img
                    src={NAGAR_ASSETS.bridgeMobility}
                    alt={p.name}
                    className="h-11 w-14 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-bold text-[#071B35] dark:text-white">{p.name}</span>
                      <span className="font-bold tabular-nums text-[#071B35] dark:text-white">{p.progress}%</span>
                    </div>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                      {p.department} · {p.ward} · {p.status}
                    </p>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={`h-full rounded-full ${p.status === 'Delayed' ? 'bg-red-500' : 'bg-[#159447]'}`}
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Asset Register Table */}
      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
            Asset Register
            <span className="ml-2 text-xs font-medium text-slate-400 tabular-nums">
              ({filteredAssets.length})
            </span>
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search asset, ward, note..."
                className="w-56 rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | InfrastructureAsset['status'])}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="All">All Statuses</option>
              <option value="Operational">Operational</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Out of Service">Out of Service</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 font-semibold">Asset</th>
                <th className="py-2 font-semibold">Type</th>
                <th className="py-2 font-semibold">Ward</th>
                <th className="py-2 font-semibold">Status</th>
                <th className="py-2 font-semibold">Alert / Traffic</th>
                <th className="py-2 font-semibold">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No assets match your current filter.
                  </td>
                </tr>
              ) : (
                filteredAssets.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#071B35] dark:text-white">{a.name}</p>
                      <p className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">{a.id}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{a.type}</td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{a.ward}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                          a.status === 'Out of Service'
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                            : a.status === 'Under Maintenance'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                            : 'bg-emerald-100 text-[#159447] dark:bg-emerald-900/40 dark:text-emerald-300'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] text-slate-600 dark:text-slate-300">
                      {[a.alertSeverity ? `${a.alertSeverity} alert` : null, a.trafficLevel].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {a.description}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
