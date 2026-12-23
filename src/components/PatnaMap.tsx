import L from 'leaflet';
import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WardBoundary } from '../types';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  badge?: string;
  color: 'red' | 'orange' | 'green' | 'blue' | 'purple' | 'teal';
  symbol?: string;
  meta?: string;
}

export interface HotspotCircle {
  lat: number;
  lng: number;
  radius: number;
  color: string;
  label?: string;
}

interface PatnaMapProps {
  center?: [number, number];
  zoom?: number;
  styleMode?: 'streets' | 'satellite';
  markers?: MapMarkerItem[];
  hotspots?: HotspotCircle[];
  wards?: WardBoundary[];
  showWards?: boolean;
  showRoutes?: boolean;
  heightClass?: string;
  onMarkerClick?: (marker: MapMarkerItem) => void;
  onMapClick?: (lat: number, lng: number) => void;
  interactive?: boolean;
}

const COLOR_HEX: Record<MapMarkerItem['color'], string> = {
  red: '#DC2626',
  orange: '#F59E0B',
  green: '#159447',
  blue: '#2563EB',
  purple: '#7C3AED',
  teal: '#0D9488',
};

function createPinIcon(item: MapMarkerItem): L.DivIcon {
  const bg = COLOR_HEX[item.color] || '#159447';
  const label = (item.symbol || '•').slice(0, 2);
  return L.divIcon({
    className: 'nagar-custom-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${bg};color:#fff;font-size:12px;font-weight:700;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(7,27,53,0.28);box-sizing:border-box;">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  });
}

function escapeText(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

const TILE_SOURCES = {
  streets: [
    {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; OpenStreetMap contributors',
      subdomains: 'abc',
    },
    {
      url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
    },
  ],
  satellite: [
    {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles &copy; Esri &middot; Patna GIS',
      subdomains: '',
    },
    {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; OpenStreetMap contributors',
      subdomains: 'abc',
    },
  ],
} as const;

export function PatnaMap({
  center = [25.6093, 85.1376],
  zoom = 13,
  styleMode = 'streets',
  markers = [],
  hotspots = [],
  wards = [],
  showWards = false,
  showRoutes = false,
  heightClass = 'h-[360px]',
  onMarkerClick,
  onMapClick,
  interactive = true,
}: PatnaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onMapClickRef = useRef(onMapClick);
  const lastViewRef = useRef<{ lat: number; lng: number; zoom: number }>({
    lat: center[0],
    lng: center[1],
    zoom,
  });
  const [tileFallbackUsed, setTileFallbackUsed] = useState(false);

  useEffect(() => {
    onMarkerClickRef.current = onMarkerClick;
    onMapClickRef.current = onMapClick;
  }, [onMarkerClick, onMapClick]);

  // Initialize Leaflet map once with ResizeObserver & double invalidateSize to prevent grey tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const container = containerRef.current;
    const map = L.map(container, {
      center,
      zoom,
      minZoom: 10,
      maxZoom: 19,
      zoomControl: interactive,
      scrollWheelZoom: interactive,
      dragging: interactive,
      doubleClickZoom: interactive,
      attributionControl: true,
    });
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onMapClickRef.current) {
        onMapClickRef.current(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    });

    const t1 = window.setTimeout(() => map.invalidateSize({ animate: false }), 120);
    const t2 = window.setTimeout(() => map.invalidateSize({ animate: false }), 420);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Update center/zoom only when actually changed (prevents jitter on live polling)
  useEffect(() => {
    if (!mapRef.current) return;
    const [nextLat, nextLng] = center;
    if (!Number.isFinite(nextLat) || !Number.isFinite(nextLng)) return;
    const prev = lastViewRef.current;
    const moved =
      Math.abs(prev.lat - nextLat) > 0.0001 ||
      Math.abs(prev.lng - nextLng) > 0.0001 ||
      prev.zoom !== zoom;
    if (!moved) return;
    lastViewRef.current = { lat: nextLat, lng: nextLng, zoom };
    mapRef.current.setView([nextLat, nextLng], zoom, { animate: true });
  }, [center[0], center[1], zoom]);

  // Swap street / satellite tile layer with automatic fallback if primary tile host errors
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setTileFallbackUsed(false);

    const sources = TILE_SOURCES[styleMode];
    let errorCount = 0;
    let activeIdx = 0;

    const mountTileLayer = (idx: number) => {
      if (tileRef.current) {
        map.removeLayer(tileRef.current);
      }
      const src = sources[idx];
      const layer = L.tileLayer(src.url, {
        maxZoom: 19,
        ...(src.subdomains ? { subdomains: src.subdomains } : {}),
        attribution: src.attribution,
        crossOrigin: true,
      });
      layer.on('tileerror', () => {
        errorCount += 1;
        if (errorCount >= 4 && activeIdx < sources.length - 1) {
          activeIdx += 1;
          setTileFallbackUsed(true);
          mountTileLayer(activeIdx);
        }
      });
      layer.addTo(map);
      tileRef.current = layer;
    };

    mountTileLayer(0);
  }, [styleMode]);

  // Render overlays (all 75 wards, routes, hotspots, markers)
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (showWards && wards.length > 0) {
      wards.forEach((ward) => {
        const hasIssues = ward.issuesCount > 0;
        const poly = L.polygon(ward.polygon, {
          color:
            styleMode === 'satellite'
              ? hasIssues
                ? '#FCD34D'
                : '#34D399'
              : hasIssues
              ? '#D97706'
              : '#159447',
          weight: hasIssues ? 2 : 1.2,
          fillColor: hasIssues ? '#F59E0B' : '#159447',
          fillOpacity: styleMode === 'satellite' ? (hasIssues ? 0.16 : 0.08) : hasIssues ? 0.09 : 0.04,
          dashArray: hasIssues ? undefined : '3 3',
        });
        poly.bindTooltip(
          `Ward ${ward.wardNumber}: ${escapeText(ward.name)} · ${escapeText(ward.zone)} (${ward.issuesCount} open)`,
          { sticky: true }
        );
        poly.addTo(group);
      });
    }

    if (showRoutes) {
      // Major illustrative Patna collection/drainage corridor polylines
      const routes: { coords: [number, number][]; color: string; label: string }[] = [
        {
          label: 'Bailey Rd – Gandhi Maidan Primary Corridor',
          coords: [
            [25.6085, 85.0985],
            [25.6119, 85.114],
            [25.6152, 85.1188],
            [25.6194, 85.1445],
          ],
          color: '#159447',
        },
        {
          label: 'Fraser Rd – Kankarbagh Drainage & Waste Route',
          coords: [
            [25.6085, 85.1369],
            [25.6039, 85.1381],
            [25.5978, 85.1578],
            [25.5952, 85.1631],
          ],
          color: '#2563EB',
        },
        {
          label: 'JP Ganga Path Arterial Route',
          coords: [
            [25.6238, 85.1412],
            [25.6215, 85.155],
            [25.6148, 85.1825],
            [25.6012, 85.2248],
          ],
          color: '#F59E0B',
        },
      ];
      routes.forEach((r) => {
        L.polyline(r.coords, {
          color: r.color,
          weight: 3.5,
          opacity: 0.85,
        })
          .bindTooltip(r.label, { sticky: true })
          .addTo(group);
      });
    }

    hotspots.forEach((hs) => {
      L.circle([hs.lat, hs.lng], {
        radius: hs.radius,
        color: hs.color,
        weight: 1.5,
        fillColor: hs.color,
        fillOpacity: 0.25,
      })
        .bindTooltip(escapeText(hs.label || 'Hotspot Zone'))
        .addTo(group);
    });

    markers.forEach((m) => {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) return;
      const marker = L.marker([m.lat, m.lng], { icon: createPinIcon(m) });
      const bg = COLOR_HEX[m.color] || '#159447';
      const popupEl = document.createElement('div');
      popupEl.style.padding = '12px 14px';
      popupEl.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      popupEl.innerHTML = `
        <div style="font-size:13px;font-weight:700;color:#071B35;margin-bottom:3px;">${escapeText(m.title)}</div>
        ${m.subtitle ? `<div style="font-size:11.5px;color:#475569;margin-bottom:6px;">${escapeText(m.subtitle)}</div>` : ''}
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          ${m.badge ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:600;color:#fff;background:${bg};">${escapeText(m.badge)}</span>` : '<span></span>'}
          ${m.meta ? `<span style="font-size:10.5px;color:#64748B;">${escapeText(m.meta)}</span>` : ''}
        </div>
      `;
      marker.bindPopup(popupEl);
      marker.on('click', () => {
        if (onMarkerClickRef.current) onMarkerClickRef.current(m);
      });
      marker.addTo(group);
    });
  }, [markers, hotspots, wards, showWards, showRoutes, styleMode]);

  const handleResetView = () => {
    if (!mapRef.current) return;
    mapRef.current.setView([25.6093, 85.1376], 12, { animate: true });
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800 ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      {interactive && (
        <button
          type="button"
          onClick={handleResetView}
          title="Reset view to Patna (All 75 Wards)"
          aria-label="Reset map view to Patna"
          className="absolute bottom-3 left-3 z-[400] inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-[10.5px] font-semibold text-[#071B35] shadow-sm backdrop-blur-xs transition-colors hover:bg-emerald-50 hover:text-[#159447] dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
        >
          <RotateCcw className="h-3 w-3" />
          Patna
        </button>
      )}
      {tileFallbackUsed && (
        <div className="pointer-events-none absolute top-3 left-12 z-[400] rounded-lg bg-[#071B35]/80 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur-xs">
          Backup map tiles active
        </div>
      )}
    </div>
  );
}
