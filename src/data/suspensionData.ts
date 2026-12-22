export type SuspensionPresetId = 'STOCK' | 'RALLY' | 'BAJA' | 'CRAWLER' | 'CUSTOM';

export interface SuspensionConfig {
  presetId: SuspensionPresetId;
  liftCm: number; // 0..45 cm chassis lift & rock clearance
  springStiffness: number; // 20..100 (soft plush <-> stiff firm)
  damping: number; // 20..100 (bouncy <-> heavily damped)
  travelCm: number; // 10..40 cm shock stroke travel
  coilColor: string; // Hex color for visual coilover diagram
}

export interface SuspensionPresetDef {
  id: Exclude<SuspensionPresetId, 'CUSTOM'>;
  name: string;
  badge: string;
  desc: string;
  config: Omit<SuspensionConfig, 'presetId'>;
}

export const SUSPENSION_STORAGE_KEY = 'conan_suspension_setup_v1';

export const SUSPENSION_PRESETS: SuspensionPresetDef[] = [
  {
    id: 'STOCK',
    name: 'Zin Phố',
    badge: 'Đường bằng',
    desc: 'Gầm thấp, hành trình ngắn — dễ cạ gầm trên đèo đá!',
    config: {
      liftCm: 0,
      springStiffness: 62,
      damping: 55,
      travelCm: 12,
      coilColor: '#94a3b8',
    },
  },
  {
    id: 'RALLY',
    name: 'Rally Bilstein',
    badge: 'Cân bằng',
    desc: 'Độ cứng vừa, dập dao động nhanh, ôm cua đèo đất chắc chắn.',
    config: {
      liftCm: 18,
      springStiffness: 68,
      damping: 78,
      travelCm: 24,
      coilColor: '#facc15',
    },
  },
  {
    id: 'BAJA',
    name: 'Baja Fox 2.5',
    badge: 'Tốc độ cao',
    desc: 'Lò xo mềm, hành trình dài — nuốt ổ gà & sóng đất cực êm.',
    config: {
      liftCm: 28,
      springStiffness: 40,
      damping: 68,
      travelCm: 34,
      coilColor: '#f97316',
    },
  },
  {
    id: 'CRAWLER',
    name: 'Rock Crawler',
    badge: 'Vượt đá 62m',
    desc: 'Nâng gầm cực cao +42cm, hành trình tối đa leo đỉnh núi đá.',
    config: {
      liftCm: 42,
      springStiffness: 32,
      damping: 58,
      travelCm: 40,
      coilColor: '#06b6d4',
    },
  },
];

export const DEFAULT_SUSPENSION_CONFIG: SuspensionConfig = {
  presetId: 'RALLY',
  ...SUSPENSION_PRESETS[1].config,
};

export function loadSuspensionConfig(): SuspensionConfig {
  try {
    const raw = localStorage.getItem(SUSPENSION_STORAGE_KEY);
    if (!raw) return DEFAULT_SUSPENSION_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SuspensionConfig>;
    return {
      presetId: parsed.presetId ?? 'CUSTOM',
      liftCm: typeof parsed.liftCm === 'number' ? Math.max(0, Math.min(45, parsed.liftCm)) : 18,
      springStiffness:
        typeof parsed.springStiffness === 'number'
          ? Math.max(20, Math.min(100, parsed.springStiffness))
          : 68,
      damping:
        typeof parsed.damping === 'number' ? Math.max(20, Math.min(100, parsed.damping)) : 78,
      travelCm:
        typeof parsed.travelCm === 'number' ? Math.max(10, Math.min(40, parsed.travelCm)) : 24,
      coilColor: typeof parsed.coilColor === 'string' ? parsed.coilColor : '#facc15',
    };
  } catch {
    return DEFAULT_SUSPENSION_CONFIG;
  }
}

export function saveSuspensionConfig(cfg: SuspensionConfig): void {
  try {
    localStorage.setItem(SUSPENSION_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ComputedSuspensionSpecs {
  /** World-space chassis lift height in meters (added to car bodyGroup.position.y) */
  liftUnits: number;
  /** Spring stiffness constant for 1D spring-damper ODE */
  springK: number;
  /** Viscous damping coefficient */
  dampC: number;
  /** Max vertical shock compression/extension before bottoming out */
  maxTravelUnits: number;
  /** How harshly road bumps transmit into the chassis (0.55..1.55) */
  bumpTransmission: number;
  /** Required roughness threshold before low belly scrapes on rocks (0.28..1.15) */
  clearanceThreshold: number;
  /** Speed grip multiplier on rocky/dirt offroad terrain (0.94..1.18) */
  offroadGripBonus: number;
  /** UI Rating scores (0..100) */
  comfortScore: number;
  crawlerScore: number;
  stabilityScore: number;
}

export function computeSuspensionSpecs(cfg: SuspensionConfig): ComputedSuspensionSpecs {
  const liftNorm = cfg.liftCm / 45; // 0..1
  const stiffNorm = (cfg.springStiffness - 20) / 80; // 0..1
  const dampNorm = (cfg.damping - 20) / 80; // 0..1
  const travelNorm = (cfg.travelCm - 10) / 30; // 0..1

  const liftUnits = liftNorm * 0.42; // Up to +0.42m visible 4x4 chassis lift!
  const springK = 38 + stiffNorm * 115; // 38..153
  const dampC = 4.2 + dampNorm * 14.5; // 4.2..18.7
  const maxTravelUnits = 0.08 + travelNorm * 0.24; // 0.08..0.32m

  const bumpTransmission = 0.65 + stiffNorm * 0.65 - travelNorm * 0.25;
  const clearanceThreshold = 0.28 + liftNorm * 0.62 + travelNorm * 0.26;
  const offroadGripBonus = 0.94 + travelNorm * 0.14 + dampNorm * 0.08 + liftNorm * 0.04;

  const comfortScore = Math.round(
    Math.max(15, Math.min(99, 45 + travelNorm * 35 + (1 - stiffNorm) * 22 + dampNorm * 10 - liftNorm * 6))
  );
  const crawlerScore = Math.round(
    Math.max(15, Math.min(99, 20 + liftNorm * 48 + travelNorm * 32))
  );
  const stabilityScore = Math.round(
    Math.max(20, Math.min(99, 35 + dampNorm * 38 + stiffNorm * 28 - liftNorm * 18))
  );

  return {
    liftUnits,
    springK,
    dampC,
    maxTravelUnits,
    bumpTransmission,
    clearanceThreshold,
    offroadGripBonus,
    comfortScore,
    crawlerScore,
    stabilityScore,
  };
}
