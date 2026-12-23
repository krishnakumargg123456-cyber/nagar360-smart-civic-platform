import { Layers, MapPin, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PATNA_LOCATIONS, type PatnaLocationOption } from '../../lib/assets';
import { PATNA_CIRCLES } from '../../lib/patnaWards';
import type {
  Complaint,
  InfrastructureAsset,
  WardBoundary,
  WastePoint,
} from '../../types';
import { PatnaMap, type HotspotCircle, type MapMarkerItem } from '../PatnaMap';

interface GisMapModuleProps {
  complaints: Complaint[];
  wastePoints: WastePoint[];
  assets: InfrastructureAsset[];
  wards: WardBoundary[];
  selectedCity: string;
}

const POPULAR_WARD_NUMBERS = new Set([1, 9, 12, 14, 18, 68]);

export function GisMapModule({
  complaints,
  wastePoints,
  assets,
  wards,
  selectedCity,
}: GisMapModuleProps) {
  const [styleMode, setStyleMode] = useState<'streets' | 'satellite'>('streets');
  const [wardFilter, setWardFilter] = useState('All');
  const [circleFilter, setCircleFilter] = useState('All Circles');
  const [deptFilter, setDeptFilter] = useState('All');
  const [catFilter, setCatFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [wardTableSearch, setWardTableSearch] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [layers, setLayers] = useState({
    wards: true,
    routes: true,
    hotspots: true,
    complaints: true,
    waste: true,
    assets: true,
  });
  const [landmarkQuery, setLandmarkQuery] = useState('');
  const [selectedLoc, setSelectedLoc] = useState<PatnaLocationOption>(() => {
    return PATNA_LOCATIONS.find((l) => l.name === selectedCity) || PATNA_LOCATIONS[0];
  });
  const [selectedMarker, setSelectedMarker] = useState<MapMarkerItem | null>(null);

  const toggle = (key: keyof typeof layers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const uniqueWards = useMemo(
    () => ['All', ...wards.map((w) => `Ward ${w.wardNumber}`)],
    [wards]
  );
  const uniqueDepts = useMemo(
    () => ['All', ...Array.from(new Set(complaints.map((c) => c.department)))],
    [complaints]
  );
  const uniqueCats = useMemo(
    () => ['All', ...Array.from(new Set(complaints.map((c) => c.category)))],
    [complaints]
  );
  const uniqueStatuses = useMemo(
    () => ['All', ...Array.from(new Set(complaints.map((c) => c.status)))],
    [complaints]
  );

  const filteredComplaints = useMemo(
    () =>
      complaints.filter((c) => {
        if (wardFilter !== 'All' && c.ward !== wardFilter) return false;
        if (deptFilter !== 'All' && c.department !== deptFilter) return false;
        if (catFilter !== 'All' && c.category !== catFilter) return false;
        if (statusFilter !== 'All' && c.status !== statusFilter) return false;
        return true;
      }),
    [complaints, wardFilter, deptFilter, catFilter, statusFilter]
  );

  const markers: MapMarkerItem[] = useMemo(() => {
    const list: MapMarkerItem[] = [];
    if (layers.complaints) {
      filteredComplaints.forEach((c) => {
        list.push({
          id: c.id,
          lat: c.lat,
          lng: c.lng,
          title: c.title,
          subtitle: `${c.ward} · ${c.locationName}`,
          badge: c.priority,
          meta: c.status,
          color: c.status === 'Resolved' ? 'green' : c.priority === 'Critical' ? 'red' : 'orange',
          symbol: c.status === 'Resolved' ? '✓' : '!',
        });
      });
    }
    if (layers.waste) {
      wastePoints.forEach((w) => {
        if (wardFilter !== 'All' && w.ward !== wardFilter) return;
        list.push({
          id: w.id,
          lat: w.lat,
          lng: w.lng,
          title: w.name,
          subtitle: `${w.ward} · ${w.tons} Tons`,
          badge: w.status,
          color: w.status === 'Collected' ? 'green' : w.status === 'Hotspot' ? 'red' : 'teal',
          symbol: 'W',
        });
      });
    }
    if (layers.assets) {
      assets.forEach((a) => {
        if (wardFilter !== 'All' && a.ward !== wardFilter) return;
        list.push({
          id: a.id,
          lat: a.lat,
          lng: a.lng,
          title: a.name,
          subtitle: `${a.type} · ${a.ward}`,
          badge: a.status,
          color: a.status === 'Operational' ? 'blue' : 'purple',
          symbol: a.type[0],
        });
      });
    }
    return list;
  }, [layers.complaints, layers.waste, layers.assets, filteredComplaints, wastePoints, assets, wardFilter]);

  const hotspots: HotspotCircle[] = useMemo(() => {
    if (!layers.hotspots) return [];
    const list: HotspotCircle[] = [];
    wards.forEach((w) => {
      const matching = filteredComplaints.filter((c) => c.wardNumber === w.wardNumber);
      if (matching.length === 0) return;
      const active = matching.filter((c) => c.status !== 'Resolved').length;
      const hasCritical = matching.some(
        (c) => c.priority === 'Critical' && c.status !== 'Resolved'
      );
      const color = hasCritical || active >= 2 ? '#DC2626' : active === 1 ? '#F59E0B' : '#159447';
      list.push({
        lat: w.center[0],
        lng: w.center[1],
        radius: Math.min(720, 260 + matching.length * 140),
        color,
        label: `${w.name} (${matching.length} report${matching.length === 1 ? '' : 's'}, ${active} active)`,
      });
    });
    return list;
  }, [layers.hotspots, wards, filteredComplaints]);

  const filteredWards = useMemo(() => {
    const q = wardTableSearch.trim().toLowerCase();
    return wards.filter((w) => {
      if (circleFilter !== 'All Circles' && w.zone !== circleFilter) return false;
      if (!q) return true;
      return (
        `ward ${w.wardNumber}`.includes(q) ||
        w.name.toLowerCase().includes(q) ||
        w.zone.toLowerCase().includes(q)
      );
    });
  }, [wards, circleFilter, wardTableSearch]);

  const quickLandmarks = useMemo(
    () => [
      PATNA_LOCATIONS[0],
      ...PATNA_LOCATIONS.filter((l) => {
        const match = l.label.match(/^Ward (\d+) /);
        return match ? POPULAR_WARD_NUMBERS.has(Number(match[1])) : false;
      }),
    ],
    []
  );

  const visibleWardsOnMap = useMemo(
    () =>
      circleFilter === 'All Circles'
        ? wards
        : wards.filter((w) => w.zone === circleFilter),
    [wards, circleFilter]
  );

  const handleLandmarkSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = landmarkQuery.trim().toLowerCase();
    if (!q) {
      setSearchError(null);
      setSelectedLoc(PATNA_LOCATIONS[0]);
      return;
    }
    const match = PATNA_LOCATIONS.find(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.label.toLowerCase().includes(q) ||
        (l.zone || '').toLowerCase().includes(q)
    );
    if (match) {
      setSearchError(null);
      setSelectedLoc(match);
    } else {
      setSearchError(`No ward or landmark matched "${landmarkQuery.trim()}".`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Smart GIS Map – Patna Spatial Explorer
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All {wards.length} PMC wards, 6 circles, drainage corridors, waste collection points, civic issues &amp; hotspots on one map.
          </p>
        </div>

        <form onSubmit={handleLandmarkSearch} className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={landmarkQuery}
              onChange={(e) => {
                setLandmarkQuery(e.target.value);
                setSearchError(null);
              }}
              placeholder="Jump to Ward 1–75, Boring Rd..."
              className="w-64 rounded-xl border border-slate-200 bg-white py-2 pr-7 pl-8 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            {landmarkQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setLandmarkQuery('');
                  setSearchError(null);
                }}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-[#071B35]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#159447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#117a3a]"
          >
            Locate
          </button>
        </form>
      </div>

      {searchError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
          {searchError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Layer Controls */}
        <div className="space-y-4 xl:col-span-3">
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#071B35] dark:text-white">
              <Layers className="h-4 w-4 text-[#159447]" />
              Map Layers
            </div>
            <div className="space-y-2 text-xs">
              {[
                { key: 'wards', label: `Ward Boundaries (${visibleWardsOnMap.length})` },
                { key: 'routes', label: 'Road & Drainage Corridors' },
                { key: 'hotspots', label: 'Risk Hotspots / Heatmap' },
                { key: 'complaints', label: 'Civic Issue Markers' },
                { key: 'waste', label: 'Waste Collection Points' },
                { key: 'assets', label: 'Infrastructure Assets' },
              ].map((l) => (
                <label
                  key={l.key}
                  className="flex cursor-pointer items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 font-medium text-[#263445] dark:bg-slate-800/60 dark:text-slate-200"
                >
                  <span>{l.label}</span>
                  <input
                    type="checkbox"
                    checked={layers[l.key as keyof typeof layers]}
                    onChange={() => toggle(l.key as keyof typeof layers)}
                    className="h-4 w-4 rounded border-slate-300 text-[#159447] focus:ring-[#159447]"
                  />
                </label>
              ))}
            </div>

            <div className="mt-4 flex overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setStyleMode('streets')}
                className={`flex-1 py-2 text-xs font-semibold ${
                  styleMode === 'streets'
                    ? 'bg-[#159447] text-white'
                    : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Street Map
              </button>
              <button
                type="button"
                onClick={() => setStyleMode('satellite')}
                className={`flex-1 py-2 text-xs font-semibold ${
                  styleMode === 'satellite'
                    ? 'bg-[#071B35] text-white'
                    : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Satellite
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-xs font-bold text-[#071B35] dark:text-white">Filter Complaints &amp; Heatmap</p>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#159447]">
                {filteredComplaints.length} matched
              </span>
            </div>
            <div className="space-y-2 text-[11px]">
              <select
                value={circleFilter}
                onChange={(e) => setCircleFilter(e.target.value)}
                aria-label="Filter by PMC circle"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="All Circles">All 6 PMC Circles</option>
                {PATNA_CIRCLES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={wardFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setWardFilter(val);
                  if (val !== 'All') {
                    const num = Number(val.replace('Ward ', ''));
                    const match = wards.find((w) => w.wardNumber === num);
                    if (match) {
                      setSelectedLoc({
                        name: `Ward ${match.wardNumber} · ${match.name}`,
                        label: `Ward ${match.wardNumber} · ${match.name}`,
                        lat: match.center[0],
                        lng: match.center[1],
                        zoom: 15,
                        zone: match.zone,
                      });
                    }
                  } else {
                    setSelectedLoc(PATNA_LOCATIONS[0]);
                  }
                }}
                aria-label="Filter by ward"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                {uniqueWards.map((v) => <option key={v} value={v}>{v === 'All' ? 'All 75 Wards' : v}</option>)}
              </select>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter by department"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                {uniqueDepts.map((v) => <option key={v} value={v}>{v === 'All' ? 'All Departments' : v}</option>)}
              </select>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                aria-label="Filter by category"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                {uniqueCats.map((v) => <option key={v} value={v}>{v === 'All' ? 'All Categories' : v}</option>)}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                {uniqueStatuses.map((v) => <option key={v} value={v}>{v === 'All' ? 'All Statuses' : v}</option>)}
              </select>
            </div>
          </div>

          {/* Quick Jump Landmarks + Full 75-Ward Dropdown */}
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
            <p className="mb-2.5 text-xs font-bold text-[#071B35] dark:text-white">Quick Landmarks</p>
            <div className="flex flex-wrap gap-1.5">
              {quickLandmarks.map((loc) => (
                <button
                  key={loc.name}
                  type="button"
                  onClick={() => setSelectedLoc(loc)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    selectedLoc.name === loc.name
                      ? 'bg-[#159447] text-white'
                      : 'bg-[#F5F8FC] text-[#263445] hover:bg-emerald-50 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {loc.name === 'Patna, Bihar' ? 'All Patna' : loc.name.split('·')[0].trim()}
                </button>
              ))}
            </div>
          </div>

          {selectedMarker && (
            <div className="rounded-2xl border border-[#159447]/30 bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#159447]" />
                  <div>
                    <p className="text-xs font-bold text-[#071B35] dark:text-white">{selectedMarker.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{selectedMarker.subtitle}</p>
                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                      GPS: {selectedMarker.lat.toFixed(4)}, {selectedMarker.lng.toFixed(4)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Clear selected pin"
                  onClick={() => setSelectedMarker(null)}
                  className="text-slate-400 hover:text-[#071B35]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Main Interactive Map */}
        <div className="space-y-4 xl:col-span-9">
          <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
            <PatnaMap
              center={[selectedLoc.lat, selectedLoc.lng]}
              zoom={selectedLoc.zoom}
              styleMode={styleMode}
              markers={markers}
              hotspots={hotspots}
              wards={visibleWardsOnMap}
              showWards={layers.wards}
              showRoutes={layers.routes}
              heightClass="h-[520px]"
              onMarkerClick={(m) => setSelectedMarker(m)}
            />
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-600" />Critical / Hotspot</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />High / Active</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" />Infra Asset</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-teal-600" />Waste Point</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#159447]" />Resolved / Clear</span>
              </div>
              <span className="font-medium tabular-nums">
                {markers.length} pins · {visibleWardsOnMap.length} wards
              </span>
            </div>
          </div>

          {/* Ward Statistics Strip (All 75 Wards with Search & Circle Filter) */}
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                Ward-Wise Spatial Statistics ({filteredWards.length}/{wards.length} PMC Wards)
              </h3>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={wardTableSearch}
                  onChange={(e) => setWardTableSearch(e.target.value)}
                  placeholder="Search ward or area..."
                  className="w-48 rounded-lg border border-slate-200 bg-[#F8FAFC] py-1.5 pr-3 pl-8 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="max-h-[340px] overflow-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="sticky top-0 bg-white dark:bg-[#0D213B]">
                  <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 font-semibold">Ward</th>
                    <th className="py-2 font-semibold">PMC Circle</th>
                    <th className="py-2 text-right font-semibold">Population</th>
                    <th className="py-2 text-right font-semibold">Active Issues</th>
                    <th className="py-2 text-right font-semibold">Waste Efficiency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredWards.map((w) => (
                    <tr
                      key={w.wardNumber}
                      onClick={() =>
                        setSelectedLoc({
                          name: `Ward ${w.wardNumber} · ${w.name}`,
                          label: `Ward ${w.wardNumber} · ${w.name}`,
                          lat: w.center[0],
                          lng: w.center[1],
                          zoom: 15,
                          zone: w.zone,
                        })
                      }
                      className="cursor-pointer transition-colors hover:bg-[#F5F8FC] dark:hover:bg-slate-800/50"
                    >
                      <td className="py-2.5 font-semibold text-[#071B35] dark:text-white">
                        Ward {w.wardNumber} · {w.name}
                      </td>
                      <td className="py-2.5 text-slate-500">{w.zone}</td>
                      <td className="py-2.5 text-right tabular-nums">{w.population.toLocaleString()}</td>
                      <td className="py-2.5 text-right font-semibold text-amber-600 tabular-nums">{w.issuesCount}</td>
                      <td className="py-2.5 text-right font-semibold text-[#159447] tabular-nums">{w.wasteEfficiency}%</td>
                    </tr>
                  ))}
                  {filteredWards.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        No wards match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
