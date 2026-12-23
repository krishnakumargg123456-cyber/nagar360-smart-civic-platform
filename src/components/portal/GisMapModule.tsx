import { Layers, MapPin, Search } from 'lucide-react';
import { useState } from 'react';
import { PATNA_LOCATIONS } from '../../lib/assets';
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

export function GisMapModule({
  complaints,
  wastePoints,
  assets,
  wards,
  selectedCity,
}: GisMapModuleProps) {
  const [styleMode, setStyleMode] = useState<'streets' | 'satellite'>('streets');
  const [wardFilter, setWardFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [catFilter, setCatFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [layers, setLayers] = useState({
    wards: true,
    routes: true,
    hotspots: true,
    complaints: true,
    waste: true,
    assets: true,
  });
  const [landmarkQuery, setLandmarkQuery] = useState('');
  const [selectedLoc, setSelectedLoc] = useState(() => {
    return PATNA_LOCATIONS.find((l) => l.name === selectedCity) || PATNA_LOCATIONS[0];
  });
  const [selectedMarker, setSelectedMarker] = useState<MapMarkerItem | null>(null);

  const toggle = (key: keyof typeof layers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const uniqueWards = ['All', ...Array.from(new Set(complaints.map((c) => c.ward)))];
  const uniqueDepts = ['All', ...Array.from(new Set(complaints.map((c) => c.department)))];
  const uniqueCats = ['All', ...Array.from(new Set(complaints.map((c) => c.category)))];
  const uniqueStatuses = ['All', ...Array.from(new Set(complaints.map((c) => c.status)))];

  const filteredComplaints = complaints.filter((c) => {
    if (wardFilter !== 'All' && c.ward !== wardFilter) return false;
    if (deptFilter !== 'All' && c.department !== deptFilter) return false;
    if (catFilter !== 'All' && c.category !== catFilter) return false;
    if (statusFilter !== 'All' && c.status !== statusFilter) return false;
    return true;
  });

  const markers: MapMarkerItem[] = [];
  if (layers.complaints) {
    filteredComplaints.forEach((c) => {
      markers.push({
        id: c.id,
        lat: c.lat,
        lng: c.lng,
        title: c.title,
        subtitle: `${c.ward} · ${c.locationName}`,
        badge: c.priority,
        meta: c.status,
        color: c.status === 'Resolved' ? 'green' : c.priority === 'Critical' ? 'red' : 'orange',
        symbol: '!',
      });
    });
  }
  if (layers.waste) {
    wastePoints.forEach((w) => {
      if (wardFilter !== 'All' && w.ward !== wardFilter) return;
      markers.push({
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
      markers.push({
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

  // Compute ward heatmap circles from real filtered complaints
  const hotspots: HotspotCircle[] = [];
  if (layers.hotspots) {
    wards.forEach((w) => {
      const matching = filteredComplaints.filter((c) => c.wardNumber === w.wardNumber);
      if (matching.length === 0) return;
      const active = matching.filter((c) => c.status !== 'Resolved').length;
      const hasCritical = matching.some(
        (c) => c.priority === 'Critical' && c.status !== 'Resolved'
      );
      const color = hasCritical || active >= 2 ? '#DC2626' : active === 1 ? '#F59E0B' : '#159447';
      hotspots.push({
        lat: w.center[0],
        lng: w.center[1],
        radius: Math.min(720, 260 + matching.length * 140),
        color,
        label: `${w.name} (${matching.length} report${matching.length === 1 ? '' : 's'}, ${active} active)`,
      });
    });
  }

  const handleLandmarkSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const match = PATNA_LOCATIONS.find(
      (l) =>
        l.name.toLowerCase().includes(landmarkQuery.toLowerCase()) ||
        l.label.toLowerCase().includes(landmarkQuery.toLowerCase())
    );
    if (match) setSelectedLoc(match);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
            Smart GIS Map – Patna Spatial Explorer
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Interactive wards, roads, drainage corridors, waste collection points, civic issues & hotspots.
          </p>
        </div>

        <form onSubmit={handleLandmarkSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={landmarkQuery}
              onChange={(e) => setLandmarkQuery(e.target.value)}
              placeholder="Jump to Gandhi Maidan, Boring Rd..."
              className="w-60 rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#159447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#117a3a]"
          >
            Locate
          </button>
        </form>
      </div>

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
                { key: 'wards', label: 'Ward Boundaries (Polygons)' },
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
                value={wardFilter}
                onChange={(e) => setWardFilter(e.target.value)}
                aria-label="Filter by ward"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                {uniqueWards.map((v) => <option key={v} value={v}>{v === 'All' ? 'All Wards' : v}</option>)}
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

          {/* Quick Jump Landmarks */}
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
            <p className="mb-2.5 text-xs font-bold text-[#071B35] dark:text-white">Patna Landmarks</p>
            <div className="flex flex-wrap gap-1.5">
              {PATNA_LOCATIONS.map((loc) => (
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
                  {loc.name.replace(', Bihar', '')}
                </button>
              ))}
            </div>
          </div>

          {selectedMarker && (
            <div className="rounded-2xl border border-[#159447]/30 bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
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
              wards={wards}
              showWards={layers.wards}
              showRoutes={layers.routes}
              heightClass="h-[520px]"
              onMarkerClick={(m) => setSelectedMarker(m)}
            />
          </div>

          {/* Ward Statistics Strip */}
          <div className="overflow-x-auto rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
            <h3 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
              Ward-Wise Spatial Statistics
            </h3>
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800">
                  <th className="py-2 font-semibold">Ward</th>
                  <th className="py-2 font-semibold">Zone</th>
                  <th className="py-2 text-right font-semibold">Population</th>
                  <th className="py-2 text-right font-semibold">Active Issues</th>
                  <th className="py-2 text-right font-semibold">Waste Efficiency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {wards.map((w) => (
                  <tr
                    key={w.wardNumber}
                    onClick={() =>
                      setSelectedLoc({
                        name: w.name,
                        label: w.name,
                        lat: w.center[0],
                        lng: w.center[1],
                        zoom: 15,
                      } as unknown as (typeof PATNA_LOCATIONS)[number])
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
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
