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

export const PATNA_LOCATIONS = [
  { name: 'Patna, Bihar', label: 'Patna (All Wards)', lat: 25.6093, lng: 85.1376, zoom: 13 },
  { name: 'Gandhi Maidan', label: 'Ward 1 · Gandhi Maidan', lat: 25.6194, lng: 85.1445, zoom: 15 },
  { name: 'Fraser Road', label: 'Ward 9 · Fraser Road', lat: 25.6085, lng: 85.1369, zoom: 15 },
  { name: 'East Boring Road', label: 'Ward 12 · East Boring Road', lat: 25.6152, lng: 85.1188, zoom: 15 },
  { name: 'Kankarbagh', label: 'Ward 14 · Kankarbagh', lat: 25.5978, lng: 85.1578, zoom: 15 },
  { name: 'Bailey Road', label: 'Ward 18 · Bailey Road', lat: 25.6079, lng: 85.0985, zoom: 15 },
] as const;

export const DEPARTMENTS = [
  'Public Works Department',
  'Water & Drainage Cell',
  'Solid Waste Management',
  'Electrical & Streetlights',
  'Urban Development & Parks',
] as const;
