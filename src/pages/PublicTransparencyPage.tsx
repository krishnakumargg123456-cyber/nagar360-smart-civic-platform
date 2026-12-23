import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Download,
  FolderKanban,
  Info,
  Leaf,
  LogIn,
  MapPin,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NagarLogo } from '../components/NagarLogo';
import { api } from '../lib/api';
import { downloadCsv } from '../lib/export';
import type { PublicTransparencyPayload } from '../types';

interface PublicTransparencyPageProps {
  embedded?: boolean;
  onBackHome?: () => void;
  onNavigateLogin?: () => void;
}

export function PublicTransparencyPage({
  embedded = false,
  onBackHome,
  onNavigateLogin,
}: PublicTransparencyPageProps) {
  const [data, setData] = useState<PublicTransparencyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wardSearch, setWardSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('All Circles');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getPublicTransparency()
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load transparency data.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadCsv = () => {
    if (!data) return;
    downloadCsv(
      'nagar360-patna-public-transparency.csv',
      ['Ward Number', 'Ward Name', 'Zone', 'Total Complaints', 'Resolved', 'Pending', 'Waste Efficiency %'],
      data.wardStats.map((w) => [
        w.wardNumber,
        w.name,
        w.zone,
        w.total,
        w.resolved,
        w.pending,
        w.wasteEfficiency,
      ])
    );
  };

  const body = (
    <div className={embedded ? 'space-y-5' : 'mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-6 lg:px-10'}>
      {/* Intro Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#071B35] p-6 text-white shadow-md">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#159447]/90 px-3 py-1 text-[11px] font-semibold text-white">
              <ShieldCheck className="h-3.5 w-3.5" />
              Open Civic Data · Patna Municipal Pilot
            </div>
            <h1 className="mt-2.5 font-display text-2xl font-bold sm:text-3xl">
              Public Transparency Portal
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              {data?.note ||
                'Anonymized ward-wise civic resolution progress, public works updates, and sanitation efficiency for Patna citizens.'}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!data || !data.enabled}
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 rounded-xl bg-[#159447] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#117a3a] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Download Ward CSV
            </button>
          </div>
        </div>
      </div>

      {/* Demo Data Disclosure */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong>Illustrative Pilot Data Notice:</strong> Metrics below are anonymized demonstration
          records for the NAGAR360 Patna pilot. No personal citizen identities, phone numbers, or
          internal staff locations are exposed on this public portal.
        </p>
      </div>

      {loading && (
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#0D213B]">
          Loading Patna public transparency metrics...
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {!loading && data && !data.enabled && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-[#0D213B] dark:text-slate-300">
          The Public Transparency Portal is currently paused by the municipal administrator.
        </div>
      )}

      {!loading && data && data.enabled && (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: 'Total Civic Reports',
                value: data.summary.totalComplaints,
                sub: `${data.summary.inProgressComplaints} active`,
                icon: MapPin,
                tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400',
              },
              {
                label: 'Resolution Rate',
                value: `${data.summary.resolutionRatePct}%`,
                sub: `${data.summary.resolvedComplaints} resolved`,
                icon: CheckCircle2,
                tone: 'bg-emerald-50 text-[#159447] dark:bg-emerald-950/40 dark:text-emerald-400',
              },
              {
                label: 'Public Projects',
                value: data.summary.activeProjects,
                sub: `${data.summary.completedProjects} completed`,
                icon: FolderKanban,
                tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400',
              },
              {
                label: 'Avg Waste Efficiency',
                value: `${data.summary.avgWasteEfficiencyPct}%`,
                sub: 'Across pilot wards',
                icon: Leaf,
                tone: 'bg-emerald-50 text-[#159447] dark:bg-emerald-950/40 dark:text-emerald-400',
              },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div
                  key={k.label}
                  className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]"
                >
                  <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${k.tone}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                    {k.label}
                  </p>
                  <p className="mt-0.5 font-display text-2xl font-bold text-[#071B35] tabular-nums dark:text-white">
                    {k.value}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{k.sub}</p>
                </div>
              );
            })}
          </div>

          {/* Ward Chart & Table */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm xl:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                Top Active Wards — Issue Status
              </h2>
              <p className="mb-4 text-[11px] text-slate-500">
                Resolved vs pending reports across top 10 Patna wards ({data.wardStats.length} total wards)
              </p>
              <div className="h-[260px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                  <BarChart
                    data={[...data.wardStats]
                      .sort((a, b) => b.total - a.total || b.wasteEfficiency - a.wasteEfficiency)
                      .slice(0, 10)
                      .map((w) => ({
                        ward: `W${w.wardNumber}`,
                        Resolved: w.resolved,
                        Pending: w.pending,
                      }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="ward" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="Resolved" fill="#159447" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Pending" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm xl:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                  All {data.wardStats.length} Patna Wards — Service Summary
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={wardSearch}
                    onChange={(e) => setWardSearch(e.target.value)}
                    placeholder="Search ward..."
                    aria-label="Search Patna wards"
                    className="w-36 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                  />
                  <select
                    value={zoneFilter}
                    onChange={(e) => setZoneFilter(e.target.value)}
                    aria-label="Filter by PMC circle"
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="All Circles">All Circles</option>
                    {Array.from(new Set(data.wardStats.map((w) => w.zone))).map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="max-h-[300px] overflow-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="sticky top-0 bg-white dark:bg-[#0D213B]">
                  <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 font-semibold">Ward</th>
                    <th className="py-2 font-semibold">Circle</th>
                    <th className="py-2 text-right font-semibold">Total</th>
                    <th className="py-2 text-right font-semibold">Resolved</th>
                    <th className="py-2 text-right font-semibold">Pending</th>
                    <th className="py-2 text-right font-semibold">Waste Efficiency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.wardStats
                    .filter((w) => {
                      if (zoneFilter !== 'All Circles' && w.zone !== zoneFilter) return false;
                      const q = wardSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        `ward ${w.wardNumber}`.includes(q) ||
                        w.name.toLowerCase().includes(q) ||
                        w.zone.toLowerCase().includes(q)
                      );
                    })
                    .map((w) => (
                    <tr key={w.wardNumber}>
                      <td className="py-2.5 font-semibold text-[#071B35] dark:text-white">
                        Ward {w.wardNumber} · {w.name}
                      </td>
                      <td className="py-2.5 text-slate-500">{w.zone}</td>
                      <td className="py-2.5 text-right tabular-nums">{w.total}</td>
                      <td className="py-2.5 text-right font-semibold text-[#159447] tabular-nums">
                        {w.resolved}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-amber-600 tabular-nums">
                        {w.pending}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-[#071B35] tabular-nums dark:text-white">
                        {w.wasteEfficiency}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          </div>

          {/* Department Summary & Infrastructure Operational Summary */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
              <div className="mb-3 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#159447]" />
                <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                  Department Performance Summary
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {data.departmentStats.map((d) => (
                  <div
                    key={d.code}
                    className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#071B35] dark:text-white">{d.name}</span>
                      <span className="font-mono text-[10.5px] font-semibold text-[#159447]">
                        {d.resolvedRate}%
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Code: {d.code} · {d.activeIssues} active issues
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-[#159447]"
                        style={{ width: `${Math.min(100, d.resolvedRate)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
              <div className="mb-3 flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[#159447]" />
                <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                  Infrastructure Asset Status
                </h2>
              </div>
              <div className="space-y-3 text-xs">
                {data.publicInfrastructure.map((inf) => {
                  const pct = inf.total > 0 ? Math.round((inf.operational / inf.total) * 100) : 0;
                  return (
                    <div key={inf.type}>
                      <div className="mb-1 flex justify-between font-medium">
                        <span className="text-[#071B35] dark:text-white">{inf.type}</span>
                        <span className="text-slate-500 tabular-nums">
                          {inf.operational}/{inf.total} operational ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className="h-full rounded-full bg-[#159447]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Public Projects & Completed Civic Works */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
              <h2 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
                Ongoing &amp; Planned Public Projects
              </h2>
              <div className="space-y-3">
                {data.publicProjects.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-[#071B35] dark:text-white">{p.name}</p>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                        {p.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {p.department} · {p.location} ({p.ward}) · Target: {p.deadline}
                    </p>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          className="h-full rounded-full bg-[#159447]"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                      <span className="font-semibold text-[#159447] tabular-nums">{p.progress}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
              <h2 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
                Recently Completed Civic Works
              </h2>
              {data.completedWorks.length === 0 ? (
                <p className="rounded-xl bg-[#F5F8FC] p-6 text-center text-xs text-slate-500 dark:bg-slate-900">
                  No verified resolutions published yet.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {data.completedWorks.map((cw) => (
                    <div
                      key={cw.id}
                      className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold text-[#159447]">
                          {cw.id}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(cw.resolvedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-0.5 font-semibold text-[#071B35] dark:text-white">
                        {cw.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {cw.category} · {cw.ward} · {cw.department}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <p className="text-center text-[11px] text-slate-400">
            Last updated: {new Date(data.generatedAt).toLocaleString()} · Published via NAGAR360 Open Civic Data
          </p>
        </>
      )}
    </div>
  );

  if (embedded) return body;

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#071B35]">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[70px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <NagarLogo onClick={onBackHome} />
          <div className="flex items-center gap-2.5">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#071B35] hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Homepage
              </button>
            )}
            {onNavigateLogin && (
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#071B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E294D]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login
              </button>
            )}
          </div>
        </div>
      </header>
      {body}
    </div>
  );
}
