import type { WardBoundary } from '../types';

interface WardSeedDef {
  n: number;
  name: string;
  zone:
    | 'New Capital Circle'
    | 'Patliputra Circle'
    | 'Bankipur Circle'
    | 'Azimabad Circle'
    | 'Kankarbagh Circle'
    | 'Patna City Circle';
  lat: number;
  lng: number;
  eff: number;
  pop: number;
}

// All 75 Patna Municipal Corporation (PMC) Wards across the 6 official Circles
// Core pilot wards (1, 9, 12, 14, 18) keep their exact coordinates for existing records.
const RAW_PMC_75_WARDS: WardSeedDef[] = [
  // Bankipur Circle (12 wards)
  { n: 1, name: 'Gandhi Maidan Central', zone: 'Bankipur Circle', lat: 25.6194, lng: 85.1445, eff: 94, pop: 42500 },
  { n: 9, name: 'Fraser Road & Dak Bungalow', zone: 'Bankipur Circle', lat: 25.6085, lng: 85.1369, eff: 92, pop: 38200 },
  { n: 36, name: 'Exhibition Road', zone: 'Bankipur Circle', lat: 25.6132, lng: 85.1462, eff: 91, pop: 34800 },
  { n: 37, name: 'Kadamkuan West', zone: 'Bankipur Circle', lat: 25.6164, lng: 85.1544, eff: 89, pop: 39200 },
  { n: 38, name: 'Kadamkuan East', zone: 'Bankipur Circle', lat: 25.6148, lng: 85.1612, eff: 88, pop: 37600 },
  { n: 39, name: 'Nala Road', zone: 'Bankipur Circle', lat: 25.6104, lng: 85.1578, eff: 86, pop: 41200 },
  { n: 40, name: 'Bakarganj', zone: 'Bankipur Circle', lat: 25.6202, lng: 85.1526, eff: 87, pop: 35600 },
  { n: 41, name: 'Sabzibagh', zone: 'Bankipur Circle', lat: 25.6224, lng: 85.1604, eff: 85, pop: 40100 },
  { n: 42, name: 'Ashok Rajpath & PMCH', zone: 'Bankipur Circle', lat: 25.6238, lng: 85.1656, eff: 90, pop: 43800 },
  { n: 43, name: 'Bankipur & Darbhanga House', zone: 'Bankipur Circle', lat: 25.6244, lng: 85.1582, eff: 89, pop: 36400 },
  { n: 44, name: 'Langartoli', zone: 'Bankipur Circle', lat: 25.6176, lng: 85.1642, eff: 86, pop: 33900 },
  { n: 45, name: 'Rajendra Nagar North', zone: 'Bankipur Circle', lat: 25.6088, lng: 85.1658, eff: 92, pop: 44200 },

  // Patliputra Circle (16 wards)
  { n: 2, name: 'Kurji North', zone: 'Patliputra Circle', lat: 25.6368, lng: 85.1062, eff: 89, pop: 38400 },
  { n: 3, name: 'Kurji Balupar', zone: 'Patliputra Circle', lat: 25.6354, lng: 85.1156, eff: 87, pop: 36900 },
  { n: 4, name: 'Digha Ghat West', zone: 'Patliputra Circle', lat: 25.6422, lng: 85.0846, eff: 85, pop: 41600 },
  { n: 5, name: 'Digha Ghat East', zone: 'Patliputra Circle', lat: 25.6416, lng: 85.0958, eff: 86, pop: 39800 },
  { n: 6, name: 'Patliputra Colony North', zone: 'Patliputra Circle', lat: 25.6326, lng: 85.1114, eff: 94, pop: 33200 },
  { n: 7, name: 'Patliputra Colony South', zone: 'Patliputra Circle', lat: 25.6264, lng: 85.1128, eff: 95, pop: 32800 },
  { n: 8, name: 'Rajiv Nagar', zone: 'Patliputra Circle', lat: 25.6278, lng: 85.0938, eff: 88, pop: 45400 },
  { n: 10, name: 'Keshri Nagar', zone: 'Patliputra Circle', lat: 25.6256, lng: 85.1026, eff: 90, pop: 36200 },
  { n: 11, name: 'Indrapuri', zone: 'Patliputra Circle', lat: 25.6212, lng: 85.1072, eff: 91, pop: 35800 },
  { n: 12, name: 'East Boring Road', zone: 'Patliputra Circle', lat: 25.6152, lng: 85.1188, eff: 88, pop: 45100 },
  { n: 13, name: 'Boring Canal Road', zone: 'Patliputra Circle', lat: 25.6196, lng: 85.1184, eff: 90, pop: 41900 },
  { n: 22, name: 'Sri Krishnapuri', zone: 'Patliputra Circle', lat: 25.6164, lng: 85.1258, eff: 93, pop: 37400 },
  { n: 23, name: 'Anandpuri', zone: 'Patliputra Circle', lat: 25.6224, lng: 85.1266, eff: 92, pop: 36100 },
  { n: 24, name: 'Kidwaipuri', zone: 'Patliputra Circle', lat: 25.6148, lng: 85.1322, eff: 91, pop: 38600 },
  { n: 25, name: 'Budha Colony', zone: 'Patliputra Circle', lat: 25.6236, lng: 85.1344, eff: 90, pop: 40500 },
  { n: 26, name: 'Mandiri & Bans Ghat', zone: 'Patliputra Circle', lat: 25.6242, lng: 85.1408, eff: 88, pop: 39200 },

  // New Capital Circle (16 wards)
  { n: 15, name: 'Secretariat & Raj Bhawan', zone: 'New Capital Circle', lat: 25.6054, lng: 85.1186, eff: 96, pop: 29400 },
  { n: 16, name: 'Gardanibagh North', zone: 'New Capital Circle', lat: 25.5968, lng: 85.1214, eff: 88, pop: 42600 },
  { n: 17, name: 'Gardanibagh South', zone: 'New Capital Circle', lat: 25.5886, lng: 85.1238, eff: 87, pop: 40900 },
  { n: 18, name: 'Bailey Road & Rajbansi Nagar', zone: 'New Capital Circle', lat: 25.6079, lng: 85.0985, eff: 95, pop: 51400 },
  { n: 19, name: 'Shastri Nagar', zone: 'New Capital Circle', lat: 25.6138, lng: 85.0992, eff: 93, pop: 43200 },
  { n: 20, name: 'Sheikhpura', zone: 'New Capital Circle', lat: 25.6032, lng: 85.0884, eff: 90, pop: 46800 },
  { n: 21, name: 'Raja Bazar', zone: 'New Capital Circle', lat: 25.6098, lng: 85.0826, eff: 89, pop: 44600 },
  { n: 27, name: 'Ashiana Nagar', zone: 'New Capital Circle', lat: 25.6168, lng: 85.0752, eff: 91, pop: 48200 },
  { n: 28, name: 'Rukanpura', zone: 'New Capital Circle', lat: 25.6114, lng: 85.0668, eff: 88, pop: 42100 },
  { n: 29, name: 'Khajpura', zone: 'New Capital Circle', lat: 25.6036, lng: 85.0748, eff: 90, pop: 41300 },
  { n: 30, name: 'Phulwari Border & Jagdeo Path', zone: 'New Capital Circle', lat: 25.5952, lng: 85.0772, eff: 87, pop: 44800 },
  { n: 31, name: 'Anisabad', zone: 'New Capital Circle', lat: 25.5858, lng: 85.0984, eff: 89, pop: 47500 },
  { n: 32, name: 'Beur', zone: 'New Capital Circle', lat: 25.5752, lng: 85.1066, eff: 84, pop: 39600 },
  { n: 33, name: 'Chitkohra', zone: 'New Capital Circle', lat: 25.5892, lng: 85.1112, eff: 86, pop: 43400 },
  { n: 34, name: 'Mithapur', zone: 'New Capital Circle', lat: 25.5964, lng: 85.1342, eff: 87, pop: 45200 },
  { n: 35, name: 'Jakkanpur & Karbigahiya', zone: 'New Capital Circle', lat: 25.5948, lng: 85.1418, eff: 86, pop: 42800 },

  // Kankarbagh Circle (11 wards)
  { n: 14, name: 'Kankarbagh Main', zone: 'Kankarbagh Circle', lat: 25.5978, lng: 85.1578, eff: 91, pop: 62800 },
  { n: 46, name: 'Lohia Nagar', zone: 'Kankarbagh Circle', lat: 25.5994, lng: 85.1492, eff: 90, pop: 41200 },
  { n: 47, name: 'Kankarbagh Colony East', zone: 'Kankarbagh Circle', lat: 25.5968, lng: 85.1664, eff: 92, pop: 44600 },
  { n: 48, name: 'P.C. Colony', zone: 'Kankarbagh Circle', lat: 25.5912, lng: 85.1544, eff: 93, pop: 38900 },
  { n: 49, name: 'Hanuman Nagar', zone: 'Kankarbagh Circle', lat: 25.5896, lng: 85.1642, eff: 91, pop: 43100 },
  { n: 50, name: 'Chiraiyatand', zone: 'Kankarbagh Circle', lat: 25.6028, lng: 85.1486, eff: 87, pop: 39800 },
  { n: 51, name: 'Chitragupta Nagar', zone: 'Kankarbagh Circle', lat: 25.5938, lng: 85.1726, eff: 90, pop: 37400 },
  { n: 52, name: 'Ashok Nagar', zone: 'Kankarbagh Circle', lat: 25.5844, lng: 85.1518, eff: 86, pop: 40600 },
  { n: 53, name: 'Ramkrishna Nagar', zone: 'Kankarbagh Circle', lat: 25.5768, lng: 85.1534, eff: 84, pop: 42300 },
  { n: 54, name: 'Bhootnath Road', zone: 'Kankarbagh Circle', lat: 25.5902, lng: 85.1794, eff: 89, pop: 41900 },
  { n: 55, name: 'Khemni Chak', zone: 'Kankarbagh Circle', lat: 25.5818, lng: 85.1668, eff: 85, pop: 38500 },

  // Azimabad Circle (12 wards)
  { n: 56, name: 'Bahadurpur', zone: 'Azimabad Circle', lat: 25.6024, lng: 85.1762, eff: 89, pop: 43600 },
  { n: 57, name: 'Kumhrar', zone: 'Azimabad Circle', lat: 25.5998, lng: 85.1846, eff: 87, pop: 41800 },
  { n: 58, name: 'Agamkuan', zone: 'Azimabad Circle', lat: 25.5982, lng: 85.1952, eff: 86, pop: 44900 },
  { n: 59, name: 'Mahendru', zone: 'Azimabad Circle', lat: 25.6208, lng: 85.1748, eff: 88, pop: 39200 },
  { n: 60, name: 'Sultanganj', zone: 'Azimabad Circle', lat: 25.6194, lng: 85.1844, eff: 85, pop: 42100 },
  { n: 61, name: 'Tripolia & Gulzarbagh', zone: 'Azimabad Circle', lat: 25.6142, lng: 85.1948, eff: 84, pop: 40700 },
  { n: 62, name: 'Alamganj', zone: 'Azimabad Circle', lat: 25.6118, lng: 85.2036, eff: 86, pop: 38400 },
  { n: 63, name: 'Gaighat', zone: 'Azimabad Circle', lat: 25.6176, lng: 85.2082, eff: 85, pop: 36900 },
  { n: 64, name: 'Sandalpur', zone: 'Azimabad Circle', lat: 25.6084, lng: 85.1856, eff: 87, pop: 35800 },
  { n: 65, name: 'Bazar Samiti', zone: 'Azimabad Circle', lat: 25.6112, lng: 85.1764, eff: 88, pop: 39400 },
  { n: 66, name: 'Pahari & Zero Mile', zone: 'Azimabad Circle', lat: 25.5868, lng: 85.1944, eff: 84, pop: 41600 },
  { n: 67, name: 'Transport Nagar', zone: 'Azimabad Circle', lat: 25.5888, lng: 85.1858, eff: 85, pop: 37200 },

  // Patna City Circle (8 wards)
  { n: 68, name: 'Patna City Chowk', zone: 'Patna City Circle', lat: 25.6012, lng: 85.2248, eff: 87, pop: 46200 },
  { n: 69, name: 'Harmandir Sahib', zone: 'Patna City Circle', lat: 25.5968, lng: 85.2308, eff: 92, pop: 38400 },
  { n: 70, name: 'Khajekalan', zone: 'Patna City Circle', lat: 25.6054, lng: 85.2186, eff: 85, pop: 37900 },
  { n: 71, name: 'Malsalami', zone: 'Patna City Circle', lat: 25.5934, lng: 85.2422, eff: 84, pop: 41500 },
  { n: 72, name: 'Marufganj', zone: 'Patna City Circle', lat: 25.5988, lng: 85.2474, eff: 86, pop: 40300 },
  { n: 73, name: 'Didarganj', zone: 'Patna City Circle', lat: 25.5848, lng: 85.2562, eff: 83, pop: 38800 },
  { n: 74, name: 'Kachchi Dargah', zone: 'Patna City Circle', lat: 25.5762, lng: 85.2648, eff: 82, pop: 35600 },
  { n: 75, name: 'Begampur & Jethuli', zone: 'Patna City Circle', lat: 25.5886, lng: 85.2356, eff: 84, pop: 36900 },
];

const PILOT_OVERRIDES: Record<number, { polygon: [number, number][]; issuesCount: number }> = {
  1: {
    polygon: [
      [25.614, 85.136],
      [25.614, 85.154],
      [25.626, 85.154],
      [25.626, 85.136],
    ],
    issuesCount: 28,
  },
  9: {
    polygon: [
      [25.603, 85.128],
      [25.603, 85.146],
      [25.614, 85.146],
      [25.614, 85.128],
    ],
    issuesCount: 19,
  },
  12: {
    polygon: [
      [25.608, 85.107],
      [25.608, 85.128],
      [25.623, 85.128],
      [25.623, 85.107],
    ],
    issuesCount: 34,
  },
  14: {
    polygon: [
      [25.589, 85.144],
      [25.589, 85.171],
      [25.606, 85.171],
      [25.606, 85.144],
    ],
    issuesCount: 41,
  },
  18: {
    polygon: [
      [25.599, 85.086],
      [25.599, 85.108],
      [25.616, 85.108],
      [25.616, 85.086],
    ],
    issuesCount: 24,
  },
};

const DELTA_LAT = 0.0038;
const DELTA_LNG = 0.0045;

export const PATNA_CIRCLES = [
  'Bankipur Circle',
  'Patliputra Circle',
  'New Capital Circle',
  'Kankarbagh Circle',
  'Azimabad Circle',
  'Patna City Circle',
] as const;

export const PATNA_75_WARDS: WardBoundary[] = [...RAW_PMC_75_WARDS]
  .sort((a, b) => a.n - b.n)
  .map((w) => {
    const override = PILOT_OVERRIDES[w.n];
    return {
      wardNumber: w.n,
      name: w.name,
      zone: w.zone,
      center: [w.lat, w.lng] as [number, number],
      polygon: override
        ? override.polygon
        : [
            [Number((w.lat - DELTA_LAT).toFixed(4)), Number((w.lng - DELTA_LNG).toFixed(4))],
            [Number((w.lat - DELTA_LAT).toFixed(4)), Number((w.lng + DELTA_LNG).toFixed(4))],
            [Number((w.lat + DELTA_LAT).toFixed(4)), Number((w.lng + DELTA_LNG).toFixed(4))],
            [Number((w.lat + DELTA_LAT).toFixed(4)), Number((w.lng - DELTA_LNG).toFixed(4))],
          ],
      issuesCount: override ? override.issuesCount : 0,
      wasteEfficiency: w.eff,
      population: w.pop,
    };
  });

export const PATNA_WARD_OPTIONS = PATNA_75_WARDS.map((w) => ({
  number: w.wardNumber,
  value: `Ward ${w.wardNumber}`,
  label: `Ward ${w.wardNumber} · ${w.name}`,
  shortLabel: `Ward ${w.wardNumber} – ${w.name}`,
  zone: w.zone,
  lat: w.center[0],
  lng: w.center[1],
}));

export const PATNA_WARD_NAMES = PATNA_75_WARDS.map((w) => `Ward ${w.wardNumber}`);
