export type SpoilerStyle = 'NONE' | 'DUCKTAIL' | 'STOCK' | 'GT_WING' | 'SWAN_NECK' | 'TWIN_CARBON';
export type RimStyle = 'SILVER' | 'GOLD' | 'BRONZE' | 'CARBON' | 'RACING_RED' | 'CHROME_BLUE';
export type RimDesign = 'MULTI_6' | 'MESH_BBS' | 'STAR_5' | 'TURBOFAN';
export type BodyStyle = 'STOCK' | 'WIDEBODY';
export type LiveryStyle =
  | 'NONE'
  | 'RACING_STRIPES'
  | 'PANDA_TWO_TONE'
  | 'CARBON_HOOD'
  | 'DRIFT_FLAME'
  | 'TYPE_R_CHAMPION'
  | 'SPOON_YELLOW_BLUE'
  | 'LIBERTY_GOLD';
export type FrontAeroStyle = 'STOCK' | 'LIP_SPLITTER' | 'TIME_ATTACK';
export type ExhaustStyle = 'DUAL' | 'QUAD_TITANIUM' | 'CENTER_SUPERCAR' | 'CENTER_TRIPLE';
export type StanceStyle = 'STOCK' | 'LOWERED' | 'STANCE_DRIFT';
export type HeadlightTint = 'XENON_WHITE' | 'JDM_YELLOW' | 'ICE_BLUE' | 'DEVIL_RED';
export type HoodStyle = 'STOCK' | 'VENTED_CARBON' | 'SCOOP_TURBO' | 'CLEAR_ENGINE';

export type CarChassisArchetype =
  | 'RX7_FD'
  | 'NISSAN_R34'
  | 'CIVIC_TYPE_R'
  | 'SILVIA_S15'
  | 'AE86_TRUENO'
  | 'SUPRA_MK4'
  | 'HONDA_NSX'
  | 'PORSCHE_GT3'
  | 'FERRARI_SF90'
  | 'LAMBO_SVJ'
  | 'MCLAREN_P1'
  | 'BUGATTI_CHIRON'
  | 'KOENIGSEGG_JESKO'
  | 'VW_BEETLE'
  | 'PORSCHE_356A'
  | 'WRX_STI'
  | 'POLICE_R35'
  | 'MUSCLE_MUSTANG'
  | 'MUSCLE_CHALLENGER'
  | 'G_WAGON_SUV'
  | 'PICKUP_TRUCK'
  | 'MIATA_ROADSTER'
  | 'BMW_M3_GTR'
  | 'PAGANI_ZONDA'
  | 'BAJA_BUGGY';

export interface CarSpec {
  id: string;
  name: string;
  brand: string;
  nickname: string;
  archetype: CarChassisArchetype;
  category: 'JDM' | 'SUPERCAR' | 'HYPERCAR' | 'MUSCLE' | 'SUV_OFFROAD' | 'CLASSIC';
  price: number;
  defaultColor: string;
  baseSpeed: number; // km/h max baseline
  baseAccel: number; // 1-10
  baseHandling: number; // 1-10
  baseNitro: number; // 1-10
  baseDrift: number; // 1-10
  length: number;
  width: number;
  height: number;
}

export interface CarTuningConfig {
  paintColor: string;
  livery: LiveryStyle;
  spoiler: SpoilerStyle;
  frontAero: FrontAeroStyle;
  exhaust: ExhaustStyle;
  hoodStyle: HoodStyle;
  rollCage: boolean;
  roofScoop: boolean;
  rimStyle: RimStyle;
  rimDesign: RimDesign;
  stance: StanceStyle;
  headlightTint: HeadlightTint;
  underglowColor: string; // 'NONE' or hex
  bodykit: BodyStyle;
  engineLevel: number; // 1..5
  turboLevel: number; // 1..5
  tiresLevel: number; // 1..5
  nitroLevel: number; // 1..5
  driftKitLevel: number; // 1..5
  weightLevel: number; // 1..5
}

export interface RacingGarageState {
  selectedCarId: string;
  unlockedCarIds: string[];
  tuningByCar: Record<string, CarTuningConfig>;
  racesWon: number;
  bestLapSeconds: number | null;
  bestDriftScore: number;
}

export const RACING_CARS: CarSpec[] = [
  {
    id: 'CAR_RX7_FD3S',
    name: 'Mazda RX-7 (FD3S)',
    brand: 'Mazda',
    nickname: 'Chiến mã trắng của Amuro · Động cơ xoay Twin-Rotor',
    archetype: 'RX7_FD',
    category: 'JDM',
    price: 0,
    defaultColor: '#f8fafc',
    baseSpeed: 268,
    baseAccel: 7.9,
    baseHandling: 9.1,
    baseNitro: 7.8,
    baseDrift: 9.4,
    length: 4.28,
    width: 1.84,
    height: 1.18,
  },
  {
    id: 'CAR_NISSAN_R34',
    name: 'Nissan Skyline GT-R (R34)',
    brand: 'Nissan',
    nickname: 'Godzilla Bayside Blue · RB26DETT ATTESA AWD',
    archetype: 'NISSAN_R34',
    category: 'JDM',
    price: 0,
    defaultColor: '#1d4ed8',
    baseSpeed: 282,
    baseAccel: 8.5,
    baseHandling: 8.8,
    baseNitro: 8.1,
    baseDrift: 8.6,
    length: 4.54,
    width: 1.86,
    height: 1.24,
  },
  {
    id: 'CAR_CIVIC_TYPE_R',
    name: 'Honda Civic Type R (FL5)',
    brand: 'Honda',
    nickname: 'Hot-Hatch K20C1 VTEC Turbo · Huyền thoại Type R Championship',
    archetype: 'CIVIC_TYPE_R',
    category: 'JDM',
    price: 0,
    defaultColor: '#f8fafc',
    baseSpeed: 278,
    baseAccel: 8.4,
    baseHandling: 9.4,
    baseNitro: 8.2,
    baseDrift: 8.8,
    length: 4.38,
    width: 1.88,
    height: 1.26,
  },
  {
    id: 'CAR_AE86_TRUENO',
    name: 'Toyota AE86 Sprinter Trueno',
    brand: 'Toyota',
    nickname: 'Huyền thoại đèo núi Akina · Chuyên gia Drift góc hẹp',
    archetype: 'AE86_TRUENO',
    category: 'JDM',
    price: 60,
    defaultColor: '#f8fafc',
    baseSpeed: 245,
    baseAccel: 7.5,
    baseHandling: 9.2,
    baseNitro: 7.4,
    baseDrift: 9.8,
    length: 4.18,
    width: 1.74,
    height: 1.22,
  },
  {
    id: 'CAR_SILVIA_S15',
    name: 'Nissan Silvia S15 Spec-R',
    brand: 'Nissan',
    nickname: 'Vua Drift D1GP · Khung gầm nhẹ cân bằng tuyệt đối',
    archetype: 'SILVIA_S15',
    category: 'JDM',
    price: 85,
    defaultColor: '#e11d48',
    baseSpeed: 274,
    baseAccel: 8.1,
    baseHandling: 9.0,
    baseNitro: 8.0,
    baseDrift: 9.7,
    length: 4.42,
    width: 1.82,
    height: 1.2,
  },
  {
    id: 'CAR_SUPRA_A80',
    name: 'Toyota Supra MK4 (2JZ-GTE)',
    brand: 'Toyota',
    nickname: 'Quái vật tăng áp đôi 2JZ bứt tốc đường thẳng',
    archetype: 'SUPRA_MK4',
    category: 'JDM',
    price: 120,
    defaultColor: '#ea580c',
    baseSpeed: 295,
    baseAccel: 8.8,
    baseHandling: 8.3,
    baseNitro: 8.6,
    baseDrift: 8.9,
    length: 4.48,
    width: 1.88,
    height: 1.2,
  },
  {
    id: 'CAR_HONDA_NSX',
    name: 'Honda NSX-R (NA2)',
    brand: 'Honda',
    nickname: 'Siêu xe động cơ đặt giữa tinh chỉnh bởi Senna',
    archetype: 'HONDA_NSX',
    category: 'JDM',
    price: 150,
    defaultColor: '#f1f5f9',
    baseSpeed: 298,
    baseAccel: 8.7,
    baseHandling: 9.3,
    baseNitro: 8.4,
    baseDrift: 8.7,
    length: 4.44,
    width: 1.88,
    height: 1.14,
  },
  {
    id: 'CAR_PORSCHE_GT3',
    name: 'Porsche 911 GT3 RS',
    brand: 'Porsche',
    nickname: 'Cỗ máy khí động học vào cua tốc độ cao nước Đức',
    archetype: 'PORSCHE_GT3',
    category: 'SUPERCAR',
    price: 200,
    defaultColor: '#18181b',
    baseSpeed: 315,
    baseAccel: 9.0,
    baseHandling: 9.5,
    baseNitro: 8.7,
    baseDrift: 8.4,
    length: 4.48,
    width: 1.92,
    height: 1.18,
  },
  {
    id: 'CAR_FERRARI_SF90',
    name: 'Ferrari SF90 Stradale',
    brand: 'Ferrari',
    nickname: 'Ngựa chiến Maranello V8 Hybrid 1.000 mã lực',
    archetype: 'FERRARI_SF90',
    category: 'SUPERCAR',
    price: 260,
    defaultColor: '#dc2626',
    baseSpeed: 340,
    baseAccel: 9.4,
    baseHandling: 9.2,
    baseNitro: 9.0,
    baseDrift: 8.8,
    length: 4.65,
    width: 1.98,
    height: 1.13,
  },
  {
    id: 'CAR_LAMBO_SVJ',
    name: 'Lamborghini Aventador SVJ',
    brand: 'Lamborghini',
    nickname: 'Siêu bò V12 hút khí tự nhiên · ALA 2.0 Aero',
    archetype: 'LAMBO_SVJ',
    category: 'SUPERCAR',
    price: 300,
    defaultColor: '#facc15',
    baseSpeed: 348,
    baseAccel: 9.4,
    baseHandling: 8.8,
    baseNitro: 9.1,
    baseDrift: 8.6,
    length: 4.74,
    width: 2.04,
    height: 1.1,
  },
  {
    id: 'CAR_MCLAREN_P1',
    name: 'McLaren P1 GTR',
    brand: 'McLaren',
    nickname: 'Kẻ thống trị trường đua sợi Carbon siêu nhẹ',
    archetype: 'MCLAREN_P1',
    category: 'HYPERCAR',
    price: 360,
    defaultColor: '#f97316',
    baseSpeed: 358,
    baseAccel: 9.5,
    baseHandling: 9.6,
    baseNitro: 9.3,
    baseDrift: 8.9,
    length: 4.58,
    width: 1.98,
    height: 1.12,
  },
  {
    id: 'CAR_BUGATTI_CHIRON',
    name: 'Bugatti Chiron Super Sport',
    brand: 'Bugatti',
    nickname: 'Ông hoàng tốc độ W16 Quad-Turbo 1.600 HP',
    archetype: 'BUGATTI_CHIRON',
    category: 'HYPERCAR',
    price: 450,
    defaultColor: '#0284c7',
    baseSpeed: 388,
    baseAccel: 9.8,
    baseHandling: 8.9,
    baseNitro: 9.6,
    baseDrift: 8.2,
    length: 4.6,
    width: 2.02,
    height: 1.15,
  },
  {
    id: 'CAR_KOENIGSEGG_JESKO',
    name: 'Koenigsegg Jesko Absolut',
    brand: 'Koenigsegg',
    nickname: 'Tên lửa Thụy Điển phá vỡ giới hạn 480+ km/h',
    archetype: 'KOENIGSEGG_JESKO',
    category: 'HYPERCAR',
    price: 550,
    defaultColor: '#e2e8f0',
    baseSpeed: 410,
    baseAccel: 9.9,
    baseHandling: 9.5,
    baseNitro: 9.8,
    baseDrift: 9.0,
    length: 4.66,
    width: 2.04,
    height: 1.11,
  },
  {
    id: 'CAR_AGASA_BEETLE',
    name: 'VW Beetle Tiến Sĩ Agasa',
    brand: 'Volkswagen',
    nickname: 'Con Bọ Vàng huyền thoại của Đội Thám Tử Nhí Beika',
    archetype: 'VW_BEETLE',
    category: 'CLASSIC',
    price: 0,
    defaultColor: '#facc15',
    baseSpeed: 215,
    baseAccel: 7.0,
    baseHandling: 8.6,
    baseNitro: 7.4,
    baseDrift: 8.2,
    length: 4.06,
    width: 1.72,
    height: 1.46,
  },
  {
    id: 'CAR_GIN_PORSCHE_356A',
    name: 'Porsche 356A (Tổ Chức Áo Đen)',
    brand: 'Porsche',
    nickname: 'Siêu xe cổ màu đen bí ẩn gắn liền với mật danh Gin',
    archetype: 'PORSCHE_356A',
    category: 'CLASSIC',
    price: 90,
    defaultColor: '#18181b',
    baseSpeed: 262,
    baseAccel: 7.8,
    baseHandling: 8.9,
    baseNitro: 8.0,
    baseDrift: 8.8,
    length: 4.12,
    width: 1.76,
    height: 1.24,
  },
  {
    id: 'CAR_SUBARU_WRX_22B',
    name: 'Subaru Impreza WRX STI 22B',
    brand: 'Subaru',
    nickname: 'Chiến mã Rally Boxer Turbo AWD · Hốc gió capo đặc trưng',
    archetype: 'WRX_STI',
    category: 'JDM',
    price: 75,
    defaultColor: '#1d4ed8',
    baseSpeed: 280,
    baseAccel: 8.6,
    baseHandling: 9.3,
    baseNitro: 8.2,
    baseDrift: 9.2,
    length: 4.44,
    width: 1.86,
    height: 1.28,
  },
  {
    id: 'CAR_POLICE_R35',
    name: 'Nissan GT-R R35 (Cảnh Sát Tokyo)',
    brand: 'Nissan',
    nickname: 'Xe tuần tra tốc độ cao Sở Cảnh Sát Metropolitan · Đèn còi nóc',
    archetype: 'POLICE_R35',
    category: 'SUPERCAR',
    price: 160,
    defaultColor: '#f8fafc',
    baseSpeed: 325,
    baseAccel: 9.3,
    baseHandling: 9.1,
    baseNitro: 8.8,
    baseDrift: 8.7,
    length: 4.62,
    width: 1.92,
    height: 1.26,
  },
  {
    id: 'CAR_MUSTANG_GT500',
    name: 'Ford Mustang Shelby GT500',
    brand: 'Ford',
    nickname: 'Xe Cơ Bắp Mỹ V8 Supercharged 760 HP · Tiếng gầm uy lực',
    archetype: 'MUSCLE_MUSTANG',
    category: 'MUSCLE',
    price: 140,
    defaultColor: '#0284c7',
    baseSpeed: 312,
    baseAccel: 8.9,
    baseHandling: 8.2,
    baseNitro: 8.8,
    baseDrift: 9.3,
    length: 4.72,
    width: 1.94,
    height: 1.24,
  },
  {
    id: 'CAR_DODGE_HELLCAT',
    name: 'Dodge Challenger SRT Hellcat',
    brand: 'Dodge',
    nickname: 'Quái thú Cơ Bắp V8 6.2L đốt lốp Drift cực gắt',
    archetype: 'MUSCLE_CHALLENGER',
    category: 'MUSCLE',
    price: 175,
    defaultColor: '#dc2626',
    baseSpeed: 318,
    baseAccel: 9.1,
    baseHandling: 8.0,
    baseNitro: 9.0,
    baseDrift: 9.5,
    length: 4.82,
    width: 1.96,
    height: 1.28,
  },
  {
    id: 'CAR_AMG_G63',
    name: 'Mercedes-AMG G63 Brabus',
    brand: 'Mercedes-AMG',
    nickname: 'Dòng SUV hạng sang V8 Biturbo gầm cao · Bề thế uy quyền',
    archetype: 'G_WAGON_SUV',
    category: 'SUV_OFFROAD',
    price: 210,
    defaultColor: '#18181b',
    baseSpeed: 264,
    baseAccel: 8.3,
    baseHandling: 7.9,
    baseNitro: 8.2,
    baseDrift: 8.0,
    length: 4.76,
    width: 2.02,
    height: 1.72,
  },
  {
    id: 'CAR_RAPTOR_R',
    name: 'Ford F-150 Raptor R',
    brand: 'Ford',
    nickname: 'Siêu bán tải địa hình V8 gầm cao 700 HP chinh phục mọi phố',
    archetype: 'PICKUP_TRUCK',
    category: 'SUV_OFFROAD',
    price: 190,
    defaultColor: '#ea580c',
    baseSpeed: 258,
    baseAccel: 8.1,
    baseHandling: 7.8,
    baseNitro: 8.5,
    baseDrift: 8.4,
    length: 5.08,
    width: 2.08,
    height: 1.7,
  },
  {
    id: 'CAR_MAZDA_MIATA_MX5',
    name: 'Mazda MX-5 Miata (NA Roadster)',
    brand: 'Mazda',
    nickname: 'Xe mui trần Roadster đèn mắt ếch siêu linh hoạt trên mọi góc cua',
    archetype: 'MIATA_ROADSTER',
    category: 'CLASSIC',
    price: 0,
    defaultColor: '#dc2626',
    baseSpeed: 248,
    baseAccel: 7.7,
    baseHandling: 9.4,
    baseNitro: 7.9,
    baseDrift: 9.3,
    length: 3.98,
    width: 1.74,
    height: 1.18,
  },
  {
    id: 'CAR_BMW_M3_GTR',
    name: 'BMW M3 GTR (E46 Race Spec)',
    brand: 'BMW',
    nickname: 'Huyền thoại đường phố V8 P60B40 · Sọc xanh bạc kinh điển',
    archetype: 'BMW_M3_GTR',
    category: 'JDM',
    price: 185,
    defaultColor: '#cbd5e1',
    baseSpeed: 318,
    baseAccel: 9.0,
    baseHandling: 9.3,
    baseNitro: 8.8,
    baseDrift: 9.1,
    length: 4.5,
    width: 1.88,
    height: 1.24,
  },
  {
    id: 'CAR_PAGANI_ZONDA',
    name: 'Pagani Zonda Cinque',
    brand: 'Pagani',
    nickname: 'Tuyệt tác sợi Carbon V12 AMG · Hốc gió nóc & 4 ống xả giữa',
    archetype: 'PAGANI_ZONDA',
    category: 'HYPERCAR',
    price: 500,
    defaultColor: '#f8fafc',
    baseSpeed: 396,
    baseAccel: 9.8,
    baseHandling: 9.6,
    baseNitro: 9.5,
    baseDrift: 8.9,
    length: 4.62,
    width: 2.02,
    height: 1.12,
  },
  {
    id: 'CAR_BAJA_BUGGY',
    name: 'Xe Địa Hình Baja Buggy 4x4',
    brand: 'Beika Offroad',
    nickname: 'Khung ống thép lộ thiên gầm siêu cao chinh phục mọi địa hình',
    archetype: 'BAJA_BUGGY',
    category: 'SUV_OFFROAD',
    price: 110,
    defaultColor: '#22c55e',
    baseSpeed: 246,
    baseAccel: 8.4,
    baseHandling: 8.7,
    baseNitro: 8.6,
    baseDrift: 9.2,
    length: 4.24,
    width: 2.04,
    height: 1.56,
  },
];

export const PAINT_OPTIONS: Array<{ label: string; hex: string }> = [
  { label: 'Trắng Ngọc', hex: '#f8fafc' },
  { label: 'Xanh R34', hex: '#1d4ed8' },
  { label: 'Đỏ Corsa', hex: '#dc2626' },
  { label: 'Vàng Giallo', hex: '#facc15' },
  { label: 'Cam Papaya', hex: '#ea580c' },
  { label: 'Đen Obsidian', hex: '#18181b' },
  { label: 'Tím Midnight', hex: '#7e22ce' },
  { label: 'Xanh Ngọc', hex: '#059669' },
  { label: 'Hồng Sakura', hex: '#ec4899' },
  { label: 'Xám Nardo', hex: '#64748b' },
  { label: 'Xanh Băng', hex: '#0ea5e9' },
  { label: 'Vàng Đồng', hex: '#b45309' },
];

export const LIVERY_OPTIONS: Array<{ id: LiveryStyle; label: string; cost: number }> = [
  { id: 'NONE', label: 'Sơn Trơn Zin', cost: 0 },
  { id: 'RACING_STRIPES', label: 'Sọc Kép Đường Đua', cost: 15 },
  { id: 'PANDA_TWO_TONE', label: 'Phối 2 Tông Panda', cost: 20 },
  { id: 'CARBON_HOOD', label: 'Capo & Nóc Carbon', cost: 25 },
  { id: 'TYPE_R_CHAMPION', label: 'Viền Đỏ Type R Track', cost: 25 },
  { id: 'SPOON_YELLOW_BLUE', label: 'Phối Vàng-Xanh Spoon', cost: 30 },
  { id: 'DRIFT_FLAME', label: 'Tem Drift Pro Đen-Đỏ', cost: 35 },
  { id: 'LIBERTY_GOLD', label: 'Tem Liberty Walk Gold', cost: 40 },
];

export const HOOD_OPTIONS: Array<{ id: HoodStyle; label: string; cost: number }> = [
  { id: 'STOCK', label: 'Capo Zin', cost: 0 },
  { id: 'VENTED_CARBON', label: 'Carbon Khe Tản Nhiệt', cost: 20 },
  { id: 'SCOOP_TURBO', label: 'Hốc Hút Gió Turbo', cost: 25 },
  { id: 'CLEAR_ENGINE', label: 'Nắp Trong Lộ Động Cơ', cost: 40 },
];

export const SPOILER_OPTIONS: Array<{ id: SpoilerStyle; label: string; cost: number }> = [
  { id: 'NONE', label: 'Không Cánh', cost: 0 },
  { id: 'DUCKTAIL', label: 'Đuôi Vịt JDM', cost: 15 },
  { id: 'STOCK', label: 'Zin Thể Thao', cost: 0 },
  { id: 'GT_WING', label: 'GT Wing Cao', cost: 25 },
  { id: 'SWAN_NECK', label: 'Cổ Ngỗng GT3', cost: 35 },
  { id: 'TWIN_CARBON', label: 'Carbon Đôi GT', cost: 45 },
];

export const FRONT_AERO_OPTIONS: Array<{ id: FrontAeroStyle; label: string; cost: number }> = [
  { id: 'STOCK', label: 'Cản Trước Zin', cost: 0 },
  { id: 'LIP_SPLITTER', label: 'Lip Carbon + Thanh Giằng', cost: 20 },
  { id: 'TIME_ATTACK', label: 'Full Time-Attack Canards', cost: 35 },
];

export const EXHAUST_OPTIONS: Array<{ id: ExhaustStyle; label: string; cost: number }> = [
  { id: 'DUAL', label: 'Ống Xả Kép Chrome', cost: 0 },
  { id: 'QUAD_TITANIUM', label: '4 Ống Xả Titanium Cháy', cost: 25 },
  { id: 'CENTER_SUPERCAR', label: 'Xả Trung Tâm Siêu Xe', cost: 30 },
  { id: 'CENTER_TRIPLE', label: '3 Ống Xả Type R Đỏ', cost: 30 },
];

export const RIM_DESIGN_OPTIONS: Array<{ id: RimDesign; label: string; cost: number }> = [
  { id: 'MULTI_6', label: 'TE37 6 Chấu', cost: 0 },
  { id: 'STAR_5', label: '5 Chấu Deep-Dish', cost: 15 },
  { id: 'MESH_BBS', label: 'Đan Lưới BBS', cost: 25 },
  { id: 'TURBOFAN', label: 'Đĩa Khí Động Turbofan', cost: 35 },
];

export const RIM_OPTIONS: Array<{ id: RimStyle; label: string; hex: string; cost: number }> = [
  { id: 'SILVER', label: 'Hợp Kim Bạc', hex: '#e2e8f0', cost: 0 },
  { id: 'GOLD', label: 'Vàng Gold JDM', hex: '#facc15', cost: 20 },
  { id: 'BRONZE', label: 'Đồng Matte', hex: '#b45309', cost: 20 },
  { id: 'CARBON', label: 'Đen Carbon', hex: '#1e293b', cost: 25 },
  { id: 'RACING_RED', label: 'Đỏ Racing', hex: '#ef4444', cost: 30 },
  { id: 'CHROME_BLUE', label: 'Xanh Titanium', hex: '#38bdf8', cost: 35 },
];

export const STANCE_OPTIONS: Array<{ id: StanceStyle; label: string; cost: number }> = [
  { id: 'STOCK', label: 'Gầm Tiêu Chuẩn', cost: 0 },
  { id: 'LOWERED', label: 'Hạ Gầm Coilover', cost: 15 },
  { id: 'STANCE_DRIFT', label: 'Stance Camber -6°', cost: 30 },
];

export const HEADLIGHT_TINT_OPTIONS: Array<{ id: HeadlightTint; label: string; hex: string; cost: number }> = [
  { id: 'XENON_WHITE', label: 'Xenon Trắng', hex: '#f0f9ff', cost: 0 },
  { id: 'JDM_YELLOW', label: 'Vàng GT300', hex: '#fde047', cost: 15 },
  { id: 'ICE_BLUE', label: 'Xanh Laser', hex: '#38bdf8', cost: 20 },
  { id: 'DEVIL_RED', label: 'Mắt Quỷ Đỏ', hex: '#f43f5e', cost: 25 },
];

export const UNDERGLOW_OPTIONS: Array<{ id: string; label: string; cost: number }> = [
  { id: 'NONE', label: 'Tắt Đèn Gầm', cost: 0 },
  { id: '#22d3ee', label: 'Neon Cyan', cost: 20 },
  { id: '#ef4444', label: 'Neon Đỏ', cost: 20 },
  { id: '#a855f7', label: 'Neon Tím', cost: 25 },
  { id: '#facc15', label: 'Neon Vàng', cost: 25 },
  { id: '#22c55e', label: 'Neon Xanh Lá', cost: 25 },
];

export interface TuningBuildPreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  bundleCost: number;
  tuningPatch: Partial<CarTuningConfig>;
}

export const TUNING_BUILD_PRESETS: TuningBuildPreset[] = [
  {
    id: 'BUILD_OEM',
    name: 'Bản Độ Zin Nguyên Bản (OEM)',
    badge: 'Miễn Phí',
    description: 'Giữ nét thanh lịch nguyên bản từ hãng với độ cân bằng ổn định.',
    bundleCost: 0,
    tuningPatch: {
      livery: 'NONE',
      spoiler: 'STOCK',
      frontAero: 'STOCK',
      hoodStyle: 'STOCK',
      rollCage: false,
      roofScoop: false,
      stance: 'STOCK',
      bodykit: 'STOCK',
      underglowColor: 'NONE',
      headlightTint: 'XENON_WHITE',
    },
  },
  {
    id: 'BUILD_STREET_JDM',
    name: 'Bản Độ Đường Phố (Midnight Street)',
    badge: 'Phổ Biến',
    description: 'Hạ gầm Coilover, Lip Carbon, mâm TE37 Vàng, 4 ống xả Titanium & Máy Lv.2.',
    bundleCost: 45,
    tuningPatch: {
      livery: 'RACING_STRIPES',
      spoiler: 'DUCKTAIL',
      frontAero: 'LIP_SPLITTER',
      exhaust: 'QUAD_TITANIUM',
      hoodStyle: 'VENTED_CARBON',
      rimDesign: 'MULTI_6',
      rimStyle: 'GOLD',
      stance: 'LOWERED',
      bodykit: 'STOCK',
      headlightTint: 'JDM_YELLOW',
      underglowColor: '#22d3ee',
      engineLevel: 2,
      turboLevel: 2,
    },
  },
  {
    id: 'BUILD_TYPE_R_SPOON',
    name: 'Bản Độ VTEC Type R / Spoon Track',
    badge: 'Track Spec',
    description: 'Phối Type R Track, cánh cổ ngỗng GT3, 3 ống xả Type R, hốc gió nóc & khung Roll Cage.',
    bundleCost: 85,
    tuningPatch: {
      livery: 'TYPE_R_CHAMPION',
      spoiler: 'SWAN_NECK',
      frontAero: 'TIME_ATTACK',
      exhaust: 'CENTER_TRIPLE',
      hoodStyle: 'VENTED_CARBON',
      rollCage: true,
      roofScoop: true,
      rimDesign: 'MESH_BBS',
      rimStyle: 'RACING_RED',
      stance: 'LOWERED',
      bodykit: 'WIDEBODY',
      headlightTint: 'XENON_WHITE',
      underglowColor: '#ef4444',
      engineLevel: 3,
      tiresLevel: 4,
      weightLevel: 3,
    },
  },
  {
    id: 'BUILD_DRIFT_KING',
    name: 'Bản Độ Drift King (D1GP Pro)',
    badge: 'Chuyên Drift',
    description: 'Widebody + Stance Camber -6°, tem Drift Pro, GT Wing, góc lái Drift LSD Lv.4.',
    bundleCost: 90,
    tuningPatch: {
      livery: 'DRIFT_FLAME',
      spoiler: 'GT_WING',
      frontAero: 'LIP_SPLITTER',
      exhaust: 'QUAD_TITANIUM',
      hoodStyle: 'SCOOP_TURBO',
      rollCage: true,
      roofScoop: false,
      rimDesign: 'STAR_5',
      rimStyle: 'CHROME_BLUE',
      stance: 'STANCE_DRIFT',
      bodykit: 'WIDEBODY',
      headlightTint: 'ICE_BLUE',
      underglowColor: '#22d3ee',
      driftKitLevel: 4,
      turboLevel: 3,
      nitroLevel: 3,
    },
  },
  {
    id: 'BUILD_LIBERTY_WALK',
    name: 'Bản Độ Liberty Walk Carbon Showcar',
    badge: 'Showcar VIP',
    description: 'Full Widebody hạ sát đất, tem Liberty Gold, cánh đôi Carbon, mâm Turbofan & mắt quỷ Đỏ.',
    bundleCost: 115,
    tuningPatch: {
      paintColor: '#18181b',
      livery: 'LIBERTY_GOLD',
      spoiler: 'TWIN_CARBON',
      frontAero: 'TIME_ATTACK',
      exhaust: 'QUAD_TITANIUM',
      hoodStyle: 'VENTED_CARBON',
      rollCage: true,
      roofScoop: true,
      rimDesign: 'TURBOFAN',
      rimStyle: 'GOLD',
      stance: 'STANCE_DRIFT',
      bodykit: 'WIDEBODY',
      headlightTint: 'DEVIL_RED',
      underglowColor: '#a855f7',
      engineLevel: 4,
      turboLevel: 4,
      driftKitLevel: 4,
    },
  },
  {
    id: 'BUILD_HYPER_MAX',
    name: 'Bản Độ Hyper-Track Full Max Lv.5',
    badge: 'Tối Thượng',
    description: 'Nắp lộ động cơ, Full Time-Attack, Roll Cage + Hốc gió nóc & nâng toàn bộ 6 chỉ số lên MAX Lv.5!',
    bundleCost: 220,
    tuningPatch: {
      livery: 'CARBON_HOOD',
      spoiler: 'TWIN_CARBON',
      frontAero: 'TIME_ATTACK',
      exhaust: 'CENTER_SUPERCAR',
      hoodStyle: 'CLEAR_ENGINE',
      rollCage: true,
      roofScoop: true,
      rimDesign: 'MESH_BBS',
      rimStyle: 'CARBON',
      stance: 'LOWERED',
      bodykit: 'WIDEBODY',
      headlightTint: 'ICE_BLUE',
      underglowColor: '#facc15',
      engineLevel: 5,
      turboLevel: 5,
      tiresLevel: 5,
      nitroLevel: 5,
      driftKitLevel: 5,
      weightLevel: 5,
    },
  },
];

export const GARAGE_STORAGE_KEY = 'beika_racing_garage_v1';

export function getDefaultTuningForCar(car: CarSpec): CarTuningConfig {
  const isTypeR = car.archetype === 'CIVIC_TYPE_R';
  const isPolice = car.archetype === 'POLICE_R35';
  const isWrx = car.archetype === 'WRX_STI';
  const isBmw = car.archetype === 'BMW_M3_GTR';
  const isZonda = car.archetype === 'PAGANI_ZONDA';
  const isMiata = car.archetype === 'MIATA_ROADSTER';
  const isBuggy = car.archetype === 'BAJA_BUGGY';
  const isMuscle = car.category === 'MUSCLE';
  const isSuvOrTruck = car.category === 'SUV_OFFROAD';
  const isBeetle = car.archetype === 'VW_BEETLE';
  return {
    paintColor: car.defaultColor,
    livery:
      car.archetype === 'AE86_TRUENO' || isPolice
        ? 'PANDA_TWO_TONE'
        : isTypeR
          ? 'TYPE_R_CHAMPION'
          : isMuscle || isWrx || isBmw
            ? 'RACING_STRIPES'
            : isZonda
              ? 'CARBON_HOOD'
              : 'NONE',
    spoiler:
      car.archetype === 'AE86_TRUENO'
        ? 'DUCKTAIL'
        : isTypeR || isWrx || isPolice || isBmw || isZonda
          ? 'GT_WING'
          : isSuvOrTruck || isBeetle || isMiata
            ? 'NONE'
            : 'STOCK',
    frontAero: isTypeR || isBmw || isZonda ? 'LIP_SPLITTER' : 'STOCK',
    exhaust: isTypeR
      ? 'CENTER_TRIPLE'
      : car.category === 'HYPERCAR'
        ? 'CENTER_SUPERCAR'
        : isMuscle || isBmw
          ? 'QUAD_TITANIUM'
          : 'DUAL',
    hoodStyle: isTypeR ? 'VENTED_CARBON' : isWrx || isMuscle || isBmw ? 'SCOOP_TURBO' : 'STOCK',
    rollCage: isBuggy || isBmw,
    roofScoop: isZonda,
    rimStyle: car.archetype === 'NISSAN_R34' || isWrx ? 'GOLD' : isTypeR ? 'RACING_RED' : isSuvOrTruck ? 'CARBON' : 'SILVER',
    rimDesign: car.archetype === 'PORSCHE_GT3' || isBmw ? 'MESH_BBS' : isMuscle ? 'STAR_5' : 'MULTI_6',
    stance: 'STOCK',
    headlightTint: 'XENON_WHITE',
    underglowColor: 'NONE',
    bodykit: isBmw ? 'WIDEBODY' : 'STOCK',
    engineLevel: 1,
    turboLevel: 1,
    tiresLevel: 1,
    nitroLevel: 1,
    driftKitLevel: 1,
    weightLevel: 1,
  };
}

export function loadGarageState(): RacingGarageState {
  const defaultTuning: Record<string, CarTuningConfig> = {};
  RACING_CARS.forEach((car) => {
    defaultTuning[car.id] = getDefaultTuningForCar(car);
  });

  try {
    const raw = localStorage.getItem(GARAGE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RacingGarageState>;
      const unlocked = Array.isArray(parsed.unlockedCarIds)
        ? Array.from(
            new Set([
              'CAR_RX7_FD3S',
              'CAR_NISSAN_R34',
              'CAR_CIVIC_TYPE_R',
              'CAR_AGASA_BEETLE',
              'CAR_MAZDA_MIATA_MX5',
              ...parsed.unlockedCarIds,
            ])
          )
        : [
            'CAR_RX7_FD3S',
            'CAR_NISSAN_R34',
            'CAR_CIVIC_TYPE_R',
            'CAR_AGASA_BEETLE',
            'CAR_MAZDA_MIATA_MX5',
          ];

      // Merge each car's tuning with its full defaults so newly added fields exist
      const tuningByCar: Record<string, CarTuningConfig> = {};
      RACING_CARS.forEach((car) => {
        tuningByCar[car.id] = {
          ...defaultTuning[car.id],
          ...(parsed.tuningByCar?.[car.id] || {}),
        };
      });

      const selectedCarId =
        parsed.selectedCarId && RACING_CARS.some((c) => c.id === parsed.selectedCarId)
          ? parsed.selectedCarId
          : 'CAR_RX7_FD3S';

      return {
        selectedCarId,
        unlockedCarIds: unlocked,
        tuningByCar,
        racesWon: Number(parsed.racesWon) || 0,
        bestLapSeconds: typeof parsed.bestLapSeconds === 'number' ? parsed.bestLapSeconds : null,
        bestDriftScore: Number(parsed.bestDriftScore) || 0,
      };
    }
  } catch {
    // Fallback to default
  }

  return {
    selectedCarId: 'CAR_RX7_FD3S',
    unlockedCarIds: [
      'CAR_RX7_FD3S',
      'CAR_NISSAN_R34',
      'CAR_CIVIC_TYPE_R',
      'CAR_AGASA_BEETLE',
      'CAR_MAZDA_MIATA_MX5',
    ],
    tuningByCar: defaultTuning,
    racesWon: 0,
    bestLapSeconds: null,
    bestDriftScore: 0,
  };
}

export function saveGarageState(state: RacingGarageState) {
  try {
    localStorage.setItem(GARAGE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeEffectiveStats(car: CarSpec, tuning: CarTuningConfig) {
  const bodyAeroBonus = tuning.bodykit === 'WIDEBODY' ? 0.5 : 0;
  const frontAeroBonus = tuning.frontAero === 'TIME_ATTACK' ? 0.5 : tuning.frontAero === 'LIP_SPLITTER' ? 0.25 : 0;
  const spoilerGrip =
    tuning.spoiler === 'TWIN_CARBON' || tuning.spoiler === 'SWAN_NECK'
      ? 0.8
      : tuning.spoiler === 'GT_WING'
        ? 0.5
        : tuning.spoiler === 'DUCKTAIL'
          ? 0.25
          : 0.1;

  const topSpeedKmh = Math.round(
    car.baseSpeed +
      (tuning.engineLevel - 1) * 18 +
      (tuning.turboLevel - 1) * 7 +
      (tuning.weightLevel - 1) * 4
  );
  const accelScore = Math.min(
    10,
    Number((car.baseAccel + (tuning.turboLevel - 1) * 0.4 + (tuning.weightLevel - 1) * 0.25).toFixed(1))
  );
  const handlingScore = Math.min(
    10,
    Number(
      (
        car.baseHandling +
        (tuning.tiresLevel - 1) * 0.35 +
        (tuning.weightLevel - 1) * 0.15 +
        bodyAeroBonus +
        frontAeroBonus +
        spoilerGrip
      ).toFixed(1)
    )
  );
  const nitroScore = Math.min(10, Number((car.baseNitro + (tuning.nitroLevel - 1) * 0.45).toFixed(1)));
  const driftScore = Math.min(
    10,
    Number(
      (
        car.baseDrift +
        (tuning.driftKitLevel - 1) * 0.45 +
        (tuning.stance === 'STANCE_DRIFT' ? 0.4 : 0)
      ).toFixed(1)
    )
  );

  return {
    topSpeedKmh,
    accelScore,
    handlingScore,
    nitroScore,
    driftScore,
  };
}
