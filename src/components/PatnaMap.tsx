import L from 'leaflet';
import { useEffect, useRef } from 'react';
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

  useEffect(() => {
    onMarkerClickRef.current = onMarkerClick;
    onMapClickRef.current = onMapClick;
  }, [onMarkerClick, onMapClick]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const container = containerRef.current;
    const map = L.map(container, {
      center,
      zoom,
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

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Update center/zoom when props change
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView(center, zoom, { animate: true });
  }, [center[0], center[1], zoom]);

  // Swap street / satellite tile layer
  useEffect(() => {
    if (!mapRef.current) return;
    if (tileRef.current) {
      mapRef.current.removeLayer(tileRef.current);
    }
    const tileUrl =
      styleMode === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution =
      styleMode === 'satellite'
        ? 'Tiles &copy; Esri &middot; Patna GIS'
        : '&copy; OpenStreetMap contributors';
    tileRef.current = L.tileLayer(tileUrl, {
      maxZoom: 19,
      attribution,
    }).addTo(mapRef.current);
  }, [styleMode]);

  // Render overlays (wards, routes, hotspots, markers)
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (showWards && wards.length > 0) {
      wards.forEach((ward) => {
        const poly = L.polygon(ward.polygon, {
          color: styleMode === 'satellite' ? '#34D399' : '#159447',
          weight: 2,
          fillColor: '#159447',
          fillOpacity: styleMode === 'satellite' ? 0.14 : 0.08,
          dashArray: '4 4',
        });
        poly.bindTooltip(`Ward ${ward.wardNumber}: ${ward.name} (${ward.issuesCount} issues)`, {
          sticky: true,
        });
        poly.addTo(group);
      });
    }

    if (showRoutes) {
      // Major illustrative Patna collection/drainage corridor polylines
      const routes: { coords: [number, number][]; color: string }[] = [
        {
          coords: [
            [25.6085, 85.0985],
            [25.6119, 85.114],
            [25.6152, 85.1188],
            [25.6194, 85.1445],
          ],
          color: '#159447',
        },
        {
          coords: [
            [25.6085, 85.1369],
            [25.6039, 85.1381],
            [25.5978, 85.1578],
            [25.5952, 85.1631],
          ],
          color: '#2563EB',
        },
        {
          coords: [
            [25.6238, 85.1412],
            [25.6215, 85.155],
            [25.6148, 85.1825],
          ],
          color: '#F59E0B',
        },
      ];
      routes.forEach((r) => {
        L.polyline(r.coords, {
          color: r.color,
          weight: 4,
          opacity: 0.82,
        }).addTo(group);
      });
    }

    hotspots.forEach((hs) => {
      L.circle([hs.lat, hs.lng], {
        radius: hs.radius,
        color: hs.color,
        weight: 1.5,
        fillColor: hs.color,
        fillOpacity: 0.28,
      })
        .bindTooltip(hs.label || 'Hotspot Zone')
        .addTo(group);
    });

    markers.forEach((m) => {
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

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800 ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
