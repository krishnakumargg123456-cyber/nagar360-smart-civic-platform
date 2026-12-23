import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Leaf,
  Printer,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { downloadCsv } from '../../lib/export';
import type { Complaint, Department, WardBoundary } from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type HotspotCircle } from '../PatnaMap';

interface AnalyticsModuleProps {
  complaints: Complaint[];
  wards: WardBoundary[];
  departments?: Department[];
}

const DATA_BY_TAB = {
  Complaints: [
    { m: 'Jan', total: 800, resolved: 540, pending: 260 },
    { m: 'Feb', total: 1080, resolved: 760, pending: 320 },
    { m: 'Mar', total: 1248, resolved: 910, pending: 338 },
    { m: 'Apr', total: 1210, resolved: 880, pending: 330 },
    { m: 'May', total: 1180, resolved: 860, pending: 320 },
    { m: 'Jun', total: 1240, resolved: 980, pending: 260 },
  ],
  Waste: [
    { m: 'Jan', total: 680, resolved: 560, pending: 120 },
    { m: 'Feb', total: 740, resolved: 660, pending: 80 },
    { m: 'Mar', total: 810, resolved: 720, pending: 90 },
    { m: 'Apr', total: 790, resolved: 730, pending: 60 },
    { m: 'May', total: 820, resolved: 750, pending: 70 },
    { m: 'Jun', total: 842, resolved: 774, pending: 68 },
  ],
  Infrastructure: [
    { m: 'Jan', total: 210, resolved: 140, pending: 70 },
    { m: 'Feb', total: 240, resolved: 170, pending: 70 },
    { m: 'Mar', total: 230, resolved: 185, pending: 45 },
    { m: 'Apr', total: 260, resolved: 210, pending: 50 },
    { m: 'May', total: 255, resolved: 215, pending: 40 },
    { m: 'Jun', total: 248, resolved: 220, pending: 28 },
  ],
};

const DEPT_EFFICIENCY = [
  { name: 'Municipal', value: 96, color: '#2563EB' },
  { name: 'PWD', value: 93, color: '#159447' },
  { name: 'Health', value: 89, color: '#F59E0B' },
  { name: 'Others', value: 90, color: '#7C3AED' },
];

export function AnalyticsModule({ complaints, wards, departments = [] }: AnalyticsModuleProps) {
  const [tab, setTab] = useState<'Complaints' | 'Waste' | 'Infrastructure'>('Complaints');
  const [range, setRange] = useState<'7D' | '30D' | '3M' | '1Y'>('30D');

  const chartSeries = DATA_BY_TAB[tab];
  const wardPerf = [...wards]
    .map((w) => {
      const wc = complaints.filter((c) => c.wardNumber === w.wardNumber);
      return {
        ward: `W${w.wardNumber}`,
        resolved: wc.filter((c) => c.status === 'Resolved').length,
        pending: wc.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected').length,
        total: wc.length,
        eff: w.wasteEfficiency,
      };
    })
    .sort((a, b) => b.total - a.total || b.eff - a.eff)
    .slice(0, 8);

  const deptColors = ['#2563EB', '#159447', '#F59E0B', '#7C3AED', '#0D9488'];
  const deptEfficiency =
    departments.length > 0
      ? departments.slice(0, 5).map((d, i) => ({
          name: d.code,
          value: d.resolvedRate,
          color: deptColors[i % deptColors.length],
        }))
      : DEPT_EFFICIENCY;
  const avgDeptEff = deptEfficiency.length
    ? Math.round(deptEfficiency.reduce((s, d) => s + d.value, 0) / deptEfficiency.length)
    : 0;

  const topIssues = (() => {
    const total = Math.max(1, complaints.length);
    const counts = new Map<string, number>();
    complaints.forEach((c) => counts.set(c.category, (counts.get(c.category) || 0) + 1));
    const palette = ['bg-blue-600', 'bg-amber-500', 'bg-[#159447]', 'bg-purple-600'];
    const entries = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    return entries.map(([label, count], idx) => ({
      label,
      count,
      pct: Math.round((count / total) * 100),
      color: palette[idx % palette.length],
    }));
  })();

  const hotspots: HotspotCircle[] = [
    { lat: 25.6184, lng: 85.1435, radius: 520, color: '#DC2626', label: 'High Priority · Gandhi Maidan' },
    { lat: 25.5978, lng: 85.1578, radius: 480, color: '#DC2626', label: 'High Priority · Kankarbagh' },
    { lat: 25.6152, lng: 85.1188, radius: 400, color: '#F59E0B', label: 'Medium · East Boring Road' },
    { lat: 25.6079, lng: 85.0985, radius: 360, color: '#159447', label: 'Low · Bailey Road' },
  ];

  const handleExportComplaintsCsv = () => {
    downloadCsv(
      'nagar360-complaints-report.csv',
      ['ID', 'Title', 'Category', 'Ward', 'Location', 'Priority', 'Status', 'Department', 'Assigned To'],
      complaints.map((c) => [
        c.id,
        c.title,
        c.category,
        c.ward,
        c.locationName,
        c.priority,
        c.status,
        c.department,
        c.assignedStaffName || 'Unassigned',
      ])
    );
  };

  const handleExportWardCsv = () => {
    downloadCsv(
      'nagar360-ward-performance.csv',
      ['Ward', 'Name', 'Zone', 'Population', 'Active Issues', 'Waste Efficiency %'],
      wards.map((w) => [w.wardNumber, w.name, w.zone, w.population, w.issuesCount, w.wasteEfficiency])
    );
  };

  const totalCount = complaints.length;
  const resolvedList = complaints.filter((c) => c.status === 'Resolved');
  const resolvedCount = resolvedList.length;
  const pendingCount = complaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected').length;
  const onTimeCount = complaints.filter((c) => {
    if (!c.slaDeadline) return true;
    if (c.status === 'Resolved') {
      return new Date(c.updatedAt).getTime() <= new Date(c.slaDeadline).getTime();
    }
    return Date.now() <= new Date(c.slaDeadline).getTime();
  }).length;
  const slaCompliancePct = totalCount > 0 ? Math.round((onTimeCount / totalCount) * 100) : 100;
  const avgResolutionHrs =
    resolvedList.length > 0
      ? Math.max(
          1,
          Math.round(
            resolvedList.reduce(
              (acc, c) =>
                acc +
                Math.max(0, new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime()) /
                  (1000 * 60 * 60),
              0
            ) / resolvedList.length
          )
        )
      : 0;
  const avgWasteEff =
    wards.length > 0
      ? Math.round(wards.reduce((sum, w) => sum + w.wasteEfficiency, 0) / wards.length)
      : 0;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <strong>Demo Data Notice:</strong> KPI totals, SLA compliance, and resolution time are computed live from stored NAGAR360 Patna pilot records. Historical 6-month trend lines are illustrative demonstration series.
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard title="Live Pilot Reports" value={totalCount} icon={BarChart3} tone="blue" />
        <KpiCard title="Resolved Issues" value={resolvedCount} icon={CheckCircle2} tone="green" />
        <KpiCard title="Open / Active" value={pendingCount} icon={Clock} tone="orange" />
        <KpiCard title="SLA Compliance" value={`${slaCompliancePct}%`} icon={Users} tone="purple" />
        <KpiCard
          title="Avg Resolution Time"
          value={resolvedCount > 0 ? `${avgResolutionHrs}h` : '—'}
          icon={Leaf}
          tone="green"
        />
      </div>
      <p className="-mt-3 text-right text-[11px] text-slate-500">
        Average Ward Waste Efficiency: <strong className="text-[#159447]">{avgWasteEff}%</strong>
      </p>

      {/* Top Analytics Row */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm xl:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              Analytics Dashboard
            </h2>
            <div className="flex gap-1">
              {(['7D', '30D', '3M', '1Y'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`rounded-md px-2 py-1 text-[10.5px] font-semibold ${
                    range === r ? 'bg-[#159447] text-white' : 'bg-[#F5F8FC] text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3 flex gap-1.5">
            {(['Complaints', 'Waste', 'Infrastructure'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold ${
                  tab === t ? 'bg-[#159447] text-white' : 'bg-[#F5F8FC] text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="h-[220px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
              <LineChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="m" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Line type="monotone" dataKey="total" stroke="#2563EB" strokeWidth={2.5} />
                <Line type="monotone" dataKey="resolved" stroke="#159447" strokeWidth={2.5} />
                <Line type="monotone" dataKey="pending" stroke="#F59E0B" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm xl:col-span-4 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
              City Insights Hotspot Map
            </h2>
            <span className="text-[11px] font-medium text-slate-500">Range: {range}</span>
          </div>
          <PatnaMap hotspots={hotspots} styleMode="satellite" heightClass="h-[265px]" />
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm xl:col-span-3 dark:border-slate-800 dark:bg-[#0D213B]">
          <h2 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
            Hotspot Key Insights
          </h2>
          <div className="space-y-3 text-xs">
            <div className="flex items-start gap-2.5 rounded-xl bg-red-50/70 p-3 dark:bg-red-950/30">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p>
                <strong>Waterlogging hotspots</strong> clustered near Gandhi Maidan & Kankarbagh (78% of monsoon alerts).
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/70 p-3 dark:bg-amber-950/30">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                <strong>Road damage reports</strong> trending up in Ward 14 & Ward 9 arterial corridors.
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50/70 p-3 dark:bg-emerald-950/30">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#159447]" />
              <p>
                <strong>Waste efficiency</strong> improved across Ward 1 and Ward 18 with route clustering.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Ward Perf, Dept Donut, Top Issues, Downloadable Reports */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm xl:col-span-3 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold">Ward Performance</h3>
          <div className="h-[190px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={190}>
              <BarChart data={wardPerf}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="ward" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="resolved" fill="#159447" radius={[3, 3, 0, 0]} />
                <Bar dataKey="pending" fill="#F59E0B" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm xl:col-span-3 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold">Department Performance</h3>
          <div className="flex items-center gap-3">
            <div className="relative h-32 w-32 shrink-0 min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={128}>
                <PieChart>
                  <Pie data={deptEfficiency} dataKey="value" innerRadius={38} outerRadius={54} strokeWidth={0}>
                    {deptEfficiency.map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-lg font-bold tabular-nums">{avgDeptEff}%</span>
                <span className="text-[9px] text-slate-500">Avg Rate</span>
              </div>
            </div>
            <div className="flex-1 space-y-1.5 text-[11px]">
              {deptEfficiency.map((d) => (
                <div key={d.name} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color }} />
                    {d.name}
                  </span>
                  <span className="font-bold tabular-nums">{d.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm xl:col-span-3 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold">Top Issues (Live)</h3>
          <div className="space-y-3 text-xs">
            {topIssues.map((item, i) => (
              <div key={item.label}>
                <div className="mb-1 flex justify-between font-medium">
                  <span className="truncate">{i + 1}. {item.label}</span>
                  <span className="shrink-0 font-bold tabular-nums">{item.count} ({item.pct}%)</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${Math.min(100, item.pct)}%` }} />
                </div>
              </div>
            ))}
            {topIssues.length === 0 && (
              <p className="py-4 text-center text-slate-500">No complaints recorded yet.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm xl:col-span-3 dark:border-slate-800 dark:bg-[#0D213B]">
          <h3 className="mb-3 font-display text-sm font-bold">Export Reports</h3>
          <div className="space-y-2 text-xs">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-left font-medium hover:border-[#159447] hover:bg-emerald-50/40 dark:border-slate-700"
            >
              <span>Monthly City Report (PDF)</span>
              <Printer className="h-4 w-4 text-red-600" />
            </button>
            <button
              type="button"
              onClick={handleExportWardCsv}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-left font-medium hover:border-[#159447] hover:bg-emerald-50/40 dark:border-slate-700"
            >
              <span>Ward-wise Report (CSV/Excel)</span>
              <Download className="h-4 w-4 text-[#159447]" />
            </button>
            <button
              type="button"
              onClick={handleExportComplaintsCsv}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-left font-medium hover:border-[#159447] hover:bg-emerald-50/40 dark:border-slate-700"
            >
              <span>Complaints Register (CSV)</span>
              <Download className="h-4 w-4 text-blue-600" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
