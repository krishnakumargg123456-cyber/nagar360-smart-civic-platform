import { PATNA_75_WARDS } from './patnaWards';

// Client-side asset URLs (never import these from server.ts)
export const NAGAR_ASSETS = {
  logo: '/assets/aistudio/NAGAR360_Smart_City_GIS_Logo_ba929f52.png',
  heroAerial: '/src/assets/images/patna_hero_aerial_1797942765435.jpg',
  heritageBuilding: '/src/assets/images/patna_heritage_building_1797942766356.jpg',
  wasteTruck: '/src/assets/images/patna_waste_truck_1797942767201.jpg',
  waterloggingRoad: '/src/assets/images/patna_waterlogging_road_1797942767428.jpg',
  roadPothole: '/src/assets/images/patna_road_pothole_1797942765893.jpg',
  bridgeMobility: '/src/assets/images/patna_bridge_mobility_1797942767090.jpg',
} as const;

export interface PatnaLocationOption {
  name: string;
  label: string;
  lat: number;
  lng: number;
  zoom: number;
  zone?: string;
}

export const PATNA_LOCATIONS: PatnaLocationOption[] = [
  { name: 'Patna, Bihar', label: 'Patna (All 75 Wards)', lat: 25.6093, lng: 85.1376, zoom: 12 },
  ...PATNA_75_WARDS.map((w) => ({
    name: `Ward ${w.wardNumber} · ${w.name}`,
    label: `Ward ${w.wardNumber} · ${w.name}`,
    lat: w.center[0],
    lng: w.center[1],
    zoom: 15,
    zone: w.zone,
  })),
];

export const DEPARTMENTS = [
  'Public Works Department',
  'Water & Drainage Cell',
  'Solid Waste Management',
  'Electrical & Streetlights',
  'Urban Development & Parks',
] as const;
