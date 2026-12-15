export type TrackSceneryTheme = 'CITY' | 'MOUNTAIN' | 'BAY' | 'SNOW';

export interface RacingTrackSpec {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  difficulty: 'Dễ' | 'Trung Bình' | 'Khó';
  trackHalfWidth: number;
  sceneryTheme: TrackSceneryTheme;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  groundColor: number;
  asphaltTint: string;
  kerbColorA: string;
  kerbColorB: string;
  gantryColor: number;
  gripMultiplier: number;
  controlPoints: Array<[number, number]>;
}

export const RACING_TRACKS: RacingTrackSpec[] = [
  {
    id: 'TRACK_BEIKA_GP',
    name: 'Beika Grand Prix',
    subtitle: 'Đường đua thành phố đêm Tokyo · Tốc độ cao & Chicane kỹ thuật',
    badge: 'Đô Thị Đêm',
    difficulty: 'Dễ',
    trackHalfWidth: 11.0,
    sceneryTheme: 'CITY',
    skyColor: 0x0b1222,
    fogColor: 0x0b1222,
    fogDensity: 0.0022,
    groundColor: 0x16261d,
    asphaltTint: '#1e222b',
    kerbColorA: '#dc2626',
    kerbColorB: '#f8fafc',
    gantryColor: 0xdc2626,
    gripMultiplier: 1.0,
    controlPoints: [
      [0, -140],
      [105, -140],
      [175, -85],
      [165, 15],
      [95, 55],
      [120, 135],
      [35, 175],
      [-85, 150],
      [-160, 75],
      [-140, -25],
      [-175, -105],
      [-95, -140],
    ],
  },
  {
    id: 'TRACK_AKINA_TOUGE',
    name: 'Đèo Núi Akina Touge',
    subtitle: 'Cung đường đèo chữ S & Hairpin gắt chuyên trị Drift JDM',
    badge: 'Đèo Drift',
    difficulty: 'Trung Bình',
    trackHalfWidth: 10.2,
    sceneryTheme: 'MOUNTAIN',
    skyColor: 0x1f1428,
    fogColor: 0x261930,
    fogDensity: 0.0025,
    groundColor: 0x1a2c1c,
    asphaltTint: '#252830',
    kerbColorA: '#f59e0b',
    kerbColorB: '#1e293b',
    gantryColor: 0xf59e0b,
    gripMultiplier: 0.94,
    controlPoints: [
      [0, -155],
      [115, -155],
      [180, -100],
      [115, -35],
      [185, 35],
      [110, 115],
      [165, 180],
      [45, 195],
      [-45, 130],
      [-125, 185],
      [-190, 90],
      [-120, 15],
      [-185, -75],
      [-115, -145],
    ],
  },
  {
    id: 'TRACK_TOKYO_BAY',
    name: 'Cảng Đêm Tokyo Bay',
    subtitle: 'Đại lộ ven vịnh biển & Cầu cảng siêu tốc cho Hypercar',
    badge: 'Ven Biển',
    difficulty: 'Trung Bình',
    trackHalfWidth: 12.0,
    sceneryTheme: 'BAY',
    skyColor: 0x061627,
    fogColor: 0x081c30,
    fogDensity: 0.002,
    groundColor: 0x0b2538,
    asphaltTint: '#1b2432',
    kerbColorA: '#06b6d4',
    kerbColorB: '#f8fafc',
    gantryColor: 0x0ea5e9,
    gripMultiplier: 1.04,
    controlPoints: [
      [-30, -165],
      [130, -165],
      [215, -110],
      [215, 25],
      [135, 95],
      [175, 170],
      [40, 195],
      [-90, 165],
      [-175, 110],
      [-195, -20],
      [-155, -125],
    ],
  },
  {
    id: 'TRACK_SNOW_ALPS',
    name: 'Đường Tuyết Hokkaidō',
    subtitle: 'Đường đua băng tuyết miền Bắc · Trượt Drift cực dài & mượt',
    badge: 'Mùa Đông',
    difficulty: 'Khó',
    trackHalfWidth: 10.8,
    sceneryTheme: 'SNOW',
    skyColor: 0x16253b,
    fogColor: 0x1e324d,
    fogDensity: 0.0026,
    groundColor: 0xdbeafe,
    asphaltTint: '#334155',
    kerbColorA: '#ef4444',
    kerbColorB: '#e0f2fe',
    gantryColor: 0x38bdf8,
    gripMultiplier: 0.84,
    controlPoints: [
      [0, -150],
      [125, -145],
      [190, -55],
      [140, 25],
      [185, 125],
      [70, 175],
      [-20, 115],
      [-110, 175],
      [-185, 100],
      [-145, -10],
      [-180, -105],
      [-95, -150],
    ],
  },
];

export function loadSelectedTrackId(): string {
  try {
    const id = localStorage.getItem('conan_racing_track_id');
    if (id && RACING_TRACKS.some((t) => t.id === id)) return id;
  } catch {
    // ignore
  }
  return RACING_TRACKS[0].id;
}

export function saveSelectedTrackId(id: string): void {
  try {
    localStorage.setItem('conan_racing_track_id', id);
  } catch {
    // ignore
  }
}
