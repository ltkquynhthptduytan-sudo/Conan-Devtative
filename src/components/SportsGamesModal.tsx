import React, { useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  Coins,
  Play,
  RotateCcw,
  Target,
  Trophy,
  Waves,
  X,
  CircleDot,
  Zap,
  Info,
} from 'lucide-react';
import { conanAudio } from '../audio/conanSoundEngine';
import { conanVoice } from '../audio/voiceEngine';
import type { SportGameId } from '../three/beachAndSportsBuilder';

interface SportsGamesModalProps {
  initialSport: SportGameId;
  onClose: () => void;
  onReward: (coinsGain: number, energyGain: number, label: string) => void;
}

type ModalPhase = 'TITLE' | 'PLAYING' | 'SUMMARY';

const SPORT_META: Record<
  SportGameId,
  { title: string; subtitle: string; rules: string; label: string }
> = {
  PICKLEBALL: {
    label: 'Pickleball',
    title: 'Đấu Trường Pickleball Beika',
    subtitle: 'Luật chuẩn quốc tế: Side-Out, 2 Nảy, Vùng Bếp (Kitchen)',
    rules:
      'Di chuyển tự do khắp nửa sân (lên/xuống/trái/phải) bằng W/A/S/D hoặc phím mũi tên (hoặc kéo trực tiếp trên sân). Nhấn Q để đánh thường / bỏ nhỏ (Dink), nhấn E để tung cú đánh mạnh (Smash). Áp dụng luật Side-Out (chỉ người giao bóng ghi điểm), giao bóng chéo ô, luật 2 Nảy và cấm vô-lê trong vùng Bếp (Kitchen). Đạt 7 điểm (cách 2 điểm) để vô địch!',
  },
  SURFING: {
    label: 'Lướt Sóng',
    title: 'Bãi Lướt Sóng Sóng Bạc',
    subtitle: 'Cưỡi sóng biển xanh, né phao tiêu và nhào lộn ăn điểm',
    rules:
      'Dùng phím W/S (lên/xuống) hoặc nút chạm để lái ván lướt sóng xuyên qua các vòng sóng vàng, né phao đỏ và nhấn Space để tung cú nhảy xoay 360° giữa trời biển!',
  },
  SWIMMING: {
    label: 'Bơi Lội',
    title: 'Hồ Bơi Olympic Ven Biển 50m',
    subtitle: 'Đua bơi sải nhịp nhàng vượt 2 đối thủ cạnh tranh',
    rules:
      'Bấm luân phiên hai phím A/D (hoặc mũi tên Trái/Phải / 2 nút quạt tay) thật nhịp nhàng để bơi sải tăng tốc cực mạnh và nhấn Space khi đầy năng lượng để bứt tốc về đích!',
  },
  SOCCER: {
    label: 'Bóng Đá',
    title: 'Sân Bóng Đá Cỏ Beika',
    subtitle: 'Sút phạt đền 5 lượt qua thủ môn robot nhanh nhạy',
    rules:
      'Chọn góc sút Trái (1), Giữa (Space) hoặc Phải (3) để tung cú sút sấm sét vượt qua thủ môn robot trên sân cỏ ven biển Beika. Ghi càng nhiều bàn càng nhận nhiều Xu Conan!',
  },
  DODGEBALL: {
    label: 'Bóng Ném',
    title: 'Sân Bóng Ném Tốc Độ Beika',
    subtitle: 'Né bóng đối phương và ném hạ gục 5 mục tiêu sân khách',
    rules:
      'Di chuyển trái/phải bằng A/D hoặc mũi tên để né bóng đỏ bay tới, đồng thời nhấn Space hoặc chạm vào sân để phóng bóng ném hạ hết 5 mục tiêu bên kia sân!',
  },
};

type PaddleId =
  | 'kamito_alpha'
  | 'sypik_triton'
  | 'facolos_elite_x'
  | 'wika_vigor'
  | 'joola_hyperion_c2'
  | 'proton_series_3'
  | 'joola_perseus'
  | 'selkirk_luxx'
  | 'crbn_1x'
  | 'sixzero_dbd'
  | 'gearbox_pro'
  | 'paddletek_tko'
  | 'babolat_mnstr'
  | 'franklin_tempo';

type PbMatchMode = 'SINGLES' | 'DOUBLES';

type LeadTapePreset = 'NONE' | 'HEAD_12' | 'SIDES_3_9' | 'THROAT_4_8' | 'FULL_PRO';

interface LeadTapeSpec {
  id: LeadTapePreset;
  label: string;
  shortLabel: string;
  defaultGrams: number;
  desc: string;
  strips: Array<'12H' | '3H' | '9H' | '4H' | '8H'>;
}

const LEAD_TAPE_PRESETS: LeadTapeSpec[] = [
  {
    id: 'NONE',
    label: 'Nguyên bản (0g)',
    shortLabel: '0g Gốc',
    defaultGrams: 0,
    desc: 'Vợt zin chuẩn hãng, vung nhanh linh hoạt nhất.',
    strips: [],
  },
  {
    id: 'HEAD_12',
    label: 'Đỉnh 12h (Power)',
    shortLabel: '12h Đỉnh',
    defaultGrams: 6,
    desc: 'Tăng lực Smash (E) cực cháy, bóng đi cắm hơn.',
    strips: ['12H'],
  },
  {
    id: 'SIDES_3_9',
    label: 'Hông 3h & 9h (Sweet Spot)',
    shortLabel: '3&9h Hông',
    defaultGrams: 6,
    desc: 'Mở rộng điểm ngọt, tăng tầm với & chống xoáy vặn.',
    strips: ['3H', '9H'],
  },
  {
    id: 'THROAT_4_8',
    label: 'Cổ 4h & 8h (Control)',
    shortLabel: '4&8h Cổ',
    defaultGrams: 4,
    desc: 'Đầm tay khi Dink & Reset ở vùng Bếp (Kitchen).',
    strips: ['4H', '8H'],
  },
  {
    id: 'FULL_PRO',
    label: 'Full Pro 3-9-12h',
    shortLabel: 'Full Pro',
    defaultGrams: 10,
    desc: 'Cấu hình VĐV: Smash sấm sét + Sweet spot rộng nhất.',
    strips: ['12H', '3H', '9H'],
  },
];

interface PickleballPaddle {
  id: PaddleId;
  brand: string;
  name: string;
  spec: string;
  tag: string;
  isVnPopular?: boolean;
  bladeColor: string;
  edgeColor: string;
  gripColor: string;
  swingNormal: string;
  swingPower: string;
  reach: number;
  powerSpeedMult: number;
  moveSpeedMult: number;
  powerOutRisk: number;
  stats: { power: number; control: number; spin: number };
}

function applyLeadTape(
  base: PickleballPaddle,
  preset: LeadTapePreset,
  grams: number
): PickleballPaddle {
  if (preset === 'NONE' || grams <= 0) return base;
  const g = Math.max(0, Math.min(12, grams));
  const f = g / 6;
  let reachDelta = 0;
  let powerSpeedDelta = 0;
  let moveDelta = -0.015 * f;
  let riskDelta = 0;
  let pStat = 0;
  let cStat = 0;
  let sStat = 0;

  if (preset === 'HEAD_12') {
    powerSpeedDelta = 0.095 * f;
    reachDelta = 1 * f;
    moveDelta = -0.025 * f;
    riskDelta = 0.022 * f;
    pStat = Math.round(7 * f);
    cStat = Math.round(-2 * f);
    sStat = Math.round(2 * f);
  } else if (preset === 'SIDES_3_9') {
    powerSpeedDelta = 0.04 * f;
    reachDelta = 6 * f;
    moveDelta = -0.018 * f;
    riskDelta = -0.008 * f;
    pStat = Math.round(3 * f);
    cStat = Math.round(4 * f);
    sStat = Math.round(3 * f);
  } else if (preset === 'THROAT_4_8') {
    powerSpeedDelta = 0.02 * f;
    reachDelta = 3 * f;
    moveDelta = -0.008 * f;
    riskDelta = -0.015 * f;
    pStat = Math.round(1 * f);
    cStat = Math.round(6 * f);
    sStat = Math.round(2 * f);
  } else if (preset === 'FULL_PRO') {
    powerSpeedDelta = 0.085 * f;
    reachDelta = 5.5 * f;
    moveDelta = -0.032 * f;
    riskDelta = 0.015 * f;
    pStat = Math.round(6.5 * f);
    cStat = Math.round(2.5 * f);
    sStat = Math.round(3.5 * f);
  }

  return {
    ...base,
    reach: Math.round(Math.min(104, base.reach + reachDelta)),
    powerSpeedMult: Number(Math.max(0.88, Math.min(1.36, base.powerSpeedMult + powerSpeedDelta)).toFixed(3)),
    moveSpeedMult: Number(Math.max(0.88, Math.min(1.12, base.moveSpeedMult + moveDelta)).toFixed(3)),
    powerOutRisk: Number(Math.max(0, Math.min(0.14, base.powerOutRisk + riskDelta)).toFixed(3)),
    stats: {
      power: Math.min(99, Math.max(60, base.stats.power + pStat)),
      control: Math.min(99, Math.max(60, base.stats.control + cStat)),
      spin: Math.min(99, Math.max(60, base.stats.spin + sStat)),
    },
  };
}

const PB_SETUP_STORAGE_KEY = 'conan_pb_setup_v1';

const PICKLEBALL_PADDLES: PickleballPaddle[] = [
  {
    id: 'kamito_alpha',
    brand: 'Kamito',
    name: 'Alpha 16mm',
    spec: 'Carbon T700 · Việt Nam',
    tag: 'Quốc dân sân đấu VN',
    isVnPopular: true,
    bladeColor: '#0f172a',
    edgeColor: '#f59e0b',
    gripColor: '#b45309',
    swingNormal: 'rgba(251, 191, 36, ',
    swingPower: 'rgba(249, 115, 22, ',
    reach: 87,
    powerSpeedMult: 1.07,
    moveSpeedMult: 1.05,
    powerOutRisk: 0.02,
    stats: { power: 89, control: 91, spin: 92 },
  },
  {
    id: 'sypik_triton',
    brand: 'Sypik',
    name: 'Triton Pro 16mm',
    spec: 'Ultra Spin Carbon · VN',
    tag: 'VĐV hàng đầu VN tin dùng',
    isVnPopular: true,
    bladeColor: '#18181b',
    edgeColor: '#e11d48',
    gripColor: '#9f1239',
    swingNormal: 'rgba(251, 113, 133, ',
    swingPower: 'rgba(250, 204, 21, ',
    reach: 88,
    powerSpeedMult: 1.11,
    moveSpeedMult: 1.05,
    powerOutRisk: 0.02,
    stats: { power: 92, control: 90, spin: 95 },
  },
  {
    id: 'facolos_elite_x',
    brand: 'Facolos',
    name: 'Elite X 16mm',
    spec: 'Gen3 Carbon · Brand VN',
    tag: 'Top bán chạy Việt Nam',
    isVnPopular: true,
    bladeColor: '#064e3b',
    edgeColor: '#34d399',
    gripColor: '#022c22',
    swingNormal: 'rgba(52, 211, 153, ',
    swingPower: 'rgba(253, 224, 71, ',
    reach: 86,
    powerSpeedMult: 1.09,
    moveSpeedMult: 1.06,
    powerOutRisk: 0.02,
    stats: { power: 90, control: 89, spin: 93 },
  },
  {
    id: 'wika_vigor',
    brand: 'Wika',
    name: 'Vigor Carbon 16mm',
    spec: 'Raw Carbon · Brand VN',
    tag: 'Bền bỉ · Dễ chơi phong trào',
    isVnPopular: true,
    bladeColor: '#1d4ed8',
    edgeColor: '#f8fafc',
    gripColor: '#1e3a8a',
    swingNormal: 'rgba(96, 165, 250, ',
    swingPower: 'rgba(250, 204, 21, ',
    reach: 85,
    powerSpeedMult: 1.02,
    moveSpeedMult: 1.07,
    powerOutRisk: 0.01,
    stats: { power: 83, control: 93, spin: 89 },
  },
  {
    id: 'joola_hyperion_c2',
    brand: 'JOOLA',
    name: 'Hyperion C2 16mm',
    spec: 'Ben Johns · Hot tại VN',
    tag: 'Huyền thoại được săn đón VN',
    isVnPopular: true,
    bladeColor: '#111827',
    edgeColor: '#ec4899',
    gripColor: '#0f172a',
    swingNormal: 'rgba(244, 114, 182, ',
    swingPower: 'rgba(250, 204, 21, ',
    reach: 87,
    powerSpeedMult: 1.1,
    moveSpeedMult: 1.03,
    powerOutRisk: 0.02,
    stats: { power: 91, control: 91, spin: 94 },
  },
  {
    id: 'proton_series_3',
    brand: 'Proton',
    name: 'Series Three Raw 15mm',
    spec: 'Nanotac · Trend sân VN',
    tag: 'Xoáy khét lẹt cực hot VN',
    isVnPopular: true,
    bladeColor: '#09090b',
    edgeColor: '#a3e635',
    gripColor: '#1a2e05',
    swingNormal: 'rgba(163, 230, 53, ',
    swingPower: 'rgba(251, 191, 36, ',
    reach: 86,
    powerSpeedMult: 1.13,
    moveSpeedMult: 1.04,
    powerOutRisk: 0.03,
    stats: { power: 93, control: 86, spin: 97 },
  },
  {
    id: 'joola_perseus',
    brand: 'JOOLA',
    name: 'Perseus 3S 16mm',
    spec: 'Raw T700 · Propulsion',
    tag: 'Toàn diện Tour Pro',
    bladeColor: '#1e293b',
    edgeColor: '#38bdf8',
    gripColor: '#0f172a',
    swingNormal: 'rgba(56, 189, 248, ',
    swingPower: 'rgba(250, 204, 21, ',
    reach: 84,
    powerSpeedMult: 1.08,
    moveSpeedMult: 1.04,
    powerOutRisk: 0.02,
    stats: { power: 91, control: 90, spin: 94 },
  },
  {
    id: 'selkirk_luxx',
    brand: 'Selkirk',
    name: 'LUXX Invikta 20mm',
    spec: 'Florek Carbon · X7 Core',
    tag: 'Siêu kiểm soát & Dink',
    bladeColor: '#1e3a8a',
    edgeColor: '#ef4444',
    gripColor: '#f8fafc',
    swingNormal: 'rgba(147, 197, 253, ',
    swingPower: 'rgba(248, 113, 113, ',
    reach: 90,
    powerSpeedMult: 0.96,
    moveSpeedMult: 1.06,
    powerOutRisk: 0.0,
    stats: { power: 76, control: 98, spin: 91 },
  },
  {
    id: 'crbn_1x',
    brand: 'CRBN',
    name: '1X Power 14mm',
    spec: 'Unibody Foam · T700',
    tag: 'Tấn công Drive mạnh',
    bladeColor: '#111827',
    edgeColor: '#f8fafc',
    gripColor: '#1f2937',
    swingNormal: 'rgba(226, 232, 240, ',
    swingPower: 'rgba(251, 191, 36, ',
    reach: 82,
    powerSpeedMult: 1.16,
    moveSpeedMult: 1.0,
    powerOutRisk: 0.06,
    stats: { power: 95, control: 80, spin: 92 },
  },
  {
    id: 'sixzero_dbd',
    brand: 'Six Zero',
    name: 'Double Black Diamond',
    spec: '16mm Toray T700',
    tag: 'Cân bằng All-Court',
    bladeColor: '#334155',
    edgeColor: '#eab308',
    gripColor: '#09090b',
    swingNormal: 'rgba(253, 224, 71, ',
    swingPower: 'rgba(245, 158, 11, ',
    reach: 86,
    powerSpeedMult: 1.04,
    moveSpeedMult: 1.05,
    powerOutRisk: 0.01,
    stats: { power: 86, control: 92, spin: 95 },
  },
  {
    id: 'gearbox_pro',
    brand: 'Gearbox',
    name: 'Pro Power Elongated',
    spec: 'SSTCore Carbon Rib',
    tag: 'Smash (E) tốc độ tối đa',
    bladeColor: '#0f172a',
    edgeColor: '#14b8a6',
    gripColor: '#18181b',
    swingNormal: 'rgba(45, 212, 191, ',
    swingPower: 'rgba(251, 146, 60, ',
    reach: 85,
    powerSpeedMult: 1.2,
    moveSpeedMult: 0.98,
    powerOutRisk: 0.08,
    stats: { power: 99, control: 77, spin: 88 },
  },
  {
    id: 'paddletek_tko',
    brand: 'Paddletek',
    name: 'Bantam TKO-CX 12.7',
    spec: 'PT-700 Unidirectional',
    tag: 'Bóng nảy giòn & Với xa',
    bladeColor: '#b91c1c',
    edgeColor: '#0f172a',
    gripColor: '#0f172a',
    swingNormal: 'rgba(252, 165, 165, ',
    swingPower: 'rgba(250, 204, 21, ',
    reach: 92,
    powerSpeedMult: 1.14,
    moveSpeedMult: 1.04,
    powerOutRisk: 0.05,
    stats: { power: 94, control: 82, spin: 86 },
  },
  {
    id: 'babolat_mnstr',
    brand: 'Babolat',
    name: 'MNSTR+ Touch',
    spec: 'SMAC Graphite Damp',
    tag: 'Chống rung · Reset êm',
    bladeColor: '#0284c7',
    edgeColor: '#facc15',
    gripColor: '#0c4a6e',
    swingNormal: 'rgba(125, 211, 252, ',
    swingPower: 'rgba(253, 224, 71, ',
    reach: 88,
    powerSpeedMult: 0.98,
    moveSpeedMult: 1.07,
    powerOutRisk: 0.01,
    stats: { power: 81, control: 94, spin: 90 },
  },
  {
    id: 'franklin_tempo',
    brand: 'Franklin',
    name: 'FS Tour Tempo 16mm',
    spec: 'MaxGrit Raw Carbon',
    tag: 'Bám xoáy & Dễ làm quen',
    bladeColor: '#065f46',
    edgeColor: '#f8fafc',
    gripColor: '#022c22',
    swingNormal: 'rgba(110, 231, 183, ',
    swingPower: 'rgba(250, 204, 21, ',
    reach: 89,
    powerSpeedMult: 1.02,
    moveSpeedMult: 1.06,
    powerOutRisk: 0.01,
    stats: { power: 84, control: 93, spin: 93 },
  },
];

export const SportsGamesModal: React.FC<SportsGamesModalProps> = ({
  initialSport,
  onClose,
  onReward,
}) => {
  const [activeSport, setActiveSport] = useState<SportGameId>(initialSport);
  const [selectedPaddleId, setSelectedPaddleId] = useState<PaddleId>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PB_SETUP_STORAGE_KEY) || '{}');
      if (saved.paddleId && PICKLEBALL_PADDLES.some((p) => p.id === saved.paddleId)) {
        return saved.paddleId as PaddleId;
      }
    } catch {}
    return 'kamito_alpha';
  });
  const [paddleFilter, setPaddleFilter] = useState<'ALL' | 'VN' | 'GLOBAL'>('ALL');
  const [leadPreset, setLeadPreset] = useState<LeadTapePreset>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PB_SETUP_STORAGE_KEY) || '{}');
      if (saved.leadPreset && LEAD_TAPE_PRESETS.some((l) => l.id === saved.leadPreset)) {
        return saved.leadPreset as LeadTapePreset;
      }
    } catch {}
    return 'NONE';
  });
  const [leadGrams, setLeadGrams] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PB_SETUP_STORAGE_KEY) || '{}');
      if (typeof saved.leadGrams === 'number') return saved.leadGrams;
    } catch {}
    return 0;
  });
  const [pbMode, setPbMode] = useState<PbMatchMode>('DOUBLES');
  const [pbTargetPts, setPbTargetPts] = useState<7 | 11>(7);
  const [phase, setPhase] = useState<ModalPhase>('TITLE');
  const [summary, setSummary] = useState<{
    score: number;
    coins: number;
    energy: number;
    detail: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        PB_SETUP_STORAGE_KEY,
        JSON.stringify({ paddleId: selectedPaddleId, leadPreset, leadGrams })
      );
    } catch {}
  }, [selectedPaddleId, leadPreset, leadGrams]);

  const baseSelectedPaddle =
    PICKLEBALL_PADDLES.find((p) => p.id === selectedPaddleId) || PICKLEBALL_PADDLES[0];
  const moddedSelectedPaddle = applyLeadTape(baseSelectedPaddle, leadPreset, leadGrams);
  const filteredPaddles = PICKLEBALL_PADDLES.filter((p) =>
    paddleFilter === 'VN' ? Boolean(p.isVnPopular) : paddleFilter === 'GLOBAL' ? !p.isVnPopular : true
  );
  const activeLeadSpec =
    LEAD_TAPE_PRESETS.find((l) => l.id === leadPreset) || LEAD_TAPE_PRESETS[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSelectSport = (id: SportGameId) => {
    setActiveSport(id);
    setPhase('TITLE');
    setSummary(null);
  };

  const handleFinish = (
    score: number,
    coins: number,
    energy: number,
    detail: string
  ) => {
    setSummary({ score, coins, energy, detail });
    setPhase('SUMMARY');
    onReward(coins, energy, SPORT_META[activeSport].title);
    conanAudio.playWhistle();
    conanVoice.speak('CONAN', `Tuyệt quá! Hoàn thành môn ${SPORT_META[activeSport].label} thật xuất sắc!`);
  };

  const meta = SPORT_META[activeSport];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-4 sm:px-6 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              {meta.title}
            </h2>
            <p className="text-xs text-slate-400 truncate">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer shrink-0"
            aria-label="Đóng trò chơi thể thao"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sport Switcher Tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-950/70 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'PICKLEBALL', label: 'Pickleball', Icon: Zap },
              { id: 'SURFING', label: 'Lướt Sóng', Icon: Waves },
              { id: 'SWIMMING', label: 'Bơi Lội', Icon: Waves },
              { id: 'SOCCER', label: 'Bóng Đá', Icon: CircleDot },
              { id: 'DODGEBALL', label: 'Bóng Ném', Icon: Target },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeSport === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectSport(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-6">
          {phase === 'TITLE' && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-white">{meta.title}</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {meta.rules}
                </p>
              </div>
              {activeSport === 'PICKLEBALL' && (
                <div className="space-y-3 pt-2 border-t border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-300 mr-1">Chế độ:</span>
                      {(['SINGLES', 'DOUBLES'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setPbMode(m);
                            conanAudio.playRacketHit();
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            pbMode === m
                              ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          {m === 'SINGLES' ? 'Đánh Đơn (1v1)' : 'Đánh Đôi (2v2)'}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-300 mr-1">Điểm thắng:</span>
                      {([7, 11] as const).map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setPbTargetPts(pts)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                            pbTargetPts === pts
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          {pts}đ
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-emerald-300">
                      Chọn Vợt Pickleball (Thương hiệu VN & Quốc tế):
                    </div>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'ALL', label: `Tất cả (${PICKLEBALL_PADDLES.length})` },
                          { id: 'VN', label: `Hot VN (${PICKLEBALL_PADDLES.filter((p) => p.isVnPopular).length})` },
                          { id: 'GLOBAL', label: `Quốc tế (${PICKLEBALL_PADDLES.filter((p) => !p.isVnPopular).length})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setPaddleFilter(f.id)}
                          className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer whitespace-nowrap ${
                            paddleFilter === f.id
                              ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-[175px] overflow-y-auto pr-0.5">
                    {filteredPaddles.map((pad) => {
                      const active = selectedPaddleId === pad.id;
                      return (
                        <button
                          key={pad.id}
                          type="button"
                          onClick={() => {
                            setSelectedPaddleId(pad.id);
                            conanAudio.playRacketHit();
                          }}
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-emerald-950/60 border-emerald-400 shadow-lg'
                              : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-3.5 h-5 rounded-sm border-2 shrink-0"
                              style={{ backgroundColor: pad.bladeColor, borderColor: pad.edgeColor }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-amber-300 leading-none truncate">
                                  {pad.brand}
                                </span>
                                {pad.isVnPopular && (
                                  <span className="text-[8px] font-black px-1 py-0.5 rounded bg-red-600/90 text-white leading-none shrink-0">
                                    VN
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-bold text-white truncate mt-0.5">
                                {pad.name}
                              </div>
                            </div>
                          </div>
                          <div className="text-[9px] text-slate-400 mt-1 truncate">{pad.spec}</div>
                          <div className="mt-1 flex items-center gap-1.5 text-[9px] font-mono tabular-nums text-slate-300">
                            <span>Lực {pad.stats.power}</span>
                            <span>KS {pad.stats.control}</span>
                            <span>Xoáy {pad.stats.spin}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Lead Tape Modding Panel (Độ Chì) */}
                  <div className="bg-slate-900/90 border border-amber-500/35 rounded-xl p-3 flex flex-col sm:flex-row items-center gap-3">
                    {/* Live Visual Paddle Diagram with Lead Tape Strips */}
                    <div className="flex flex-col items-center shrink-0">
                      <div
                        className="relative w-14 h-20 rounded-xl border-[3px] flex items-center justify-center shadow-lg"
                        style={{
                          backgroundColor: baseSelectedPaddle.bladeColor,
                          borderColor: baseSelectedPaddle.edgeColor,
                        }}
                      >
                        <span className="text-[8px] font-black uppercase text-white/60 text-center leading-tight px-0.5">
                          {baseSelectedPaddle.brand}
                        </span>
                        {/* 12H Lead Strip */}
                        {activeLeadSpec.strips.includes('12H') && (
                          <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-7 h-1.5 rounded-sm bg-gradient-to-r from-slate-200 via-white to-slate-300 border border-slate-600 shadow" />
                        )}
                        {/* 3H & 9H Lead Strips */}
                        {activeLeadSpec.strips.includes('3H') && (
                          <div className="absolute top-1/2 -right-1 -translate-y-1/2 w-1.5 h-7 rounded-sm bg-gradient-to-b from-slate-200 via-white to-slate-300 border border-slate-600 shadow" />
                        )}
                        {activeLeadSpec.strips.includes('9H') && (
                          <div className="absolute top-1/2 -left-1 -translate-y-1/2 w-1.5 h-7 rounded-sm bg-gradient-to-b from-slate-200 via-white to-slate-300 border border-slate-600 shadow" />
                        )}
                        {/* 4H & 8H Throat Lead Strips */}
                        {activeLeadSpec.strips.includes('4H') && (
                          <div className="absolute bottom-1 -right-1 w-1.5 h-5 rounded-sm bg-gradient-to-b from-amber-200 to-slate-300 border border-slate-600 shadow rotate-12" />
                        )}
                        {activeLeadSpec.strips.includes('8H') && (
                          <div className="absolute bottom-1 -left-1 w-1.5 h-5 rounded-sm bg-gradient-to-b from-amber-200 to-slate-300 border border-slate-600 shadow -rotate-12" />
                        )}
                      </div>
                      <div
                        className="w-3.5 h-6 rounded-b-md border-x border-b border-slate-700"
                        style={{ backgroundColor: baseSelectedPaddle.gripColor }}
                      />
                    </div>

                    <div className="flex-1 w-full space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-300">
                          Độ Chì Vợt (Lead Tape) · +{leadPreset === 'NONE' ? 0 : leadGrams}g
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-emerald-300">
                          Lực {moddedSelectedPaddle.stats.power} · KS {moddedSelectedPaddle.stats.control} · Xoáy {moddedSelectedPaddle.stats.spin} · Với {moddedSelectedPaddle.reach}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {LEAD_TAPE_PRESETS.map((lp) => {
                          const active = leadPreset === lp.id;
                          return (
                            <button
                              key={lp.id}
                              type="button"
                              onClick={() => {
                                setLeadPreset(lp.id);
                                setLeadGrams(lp.defaultGrams);
                                conanAudio.playBowtieDial();
                              }}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                                  : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                              }`}
                            >
                              {lp.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] text-slate-400 shrink-0">Khối lượng:</span>
                        <input
                          type="range"
                          min={0}
                          max={12}
                          step={1}
                          value={leadPreset === 'NONE' ? 0 : leadGrams}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setLeadGrams(v);
                            if (v === 0) setLeadPreset('NONE');
                            else if (leadPreset === 'NONE') setLeadPreset('HEAD_12');
                          }}
                          className="flex-1 accent-amber-400 h-1.5 cursor-pointer"
                        />
                        <span className="text-[11px] font-mono tabular-nums text-amber-200 w-9 text-right shrink-0">
                          {leadPreset === 'NONE' ? '0g' : `+${leadGrams}g`}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate">{activeLeadSpec.desc}</p>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
                <span className="text-xs text-slate-400">
                  Tổ hợp thể thao ven biển Beika · Thưởng Xu Conan & Thể lực
                </span>
                <button
                  type="button"
                  onClick={() => {
                    conanAudio.playWhistle();
                    setPhase('PLAYING');
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Bắt Đầu Thi Đấu</span>
                </button>
              </div>
            </div>
          )}

          {phase === 'PLAYING' && activeSport === 'PICKLEBALL' && (
            <PickleballGame
              key={`${pbMode}-${pbTargetPts}`}
              mode={pbMode}
              targetPts={pbTargetPts}
              paddleId={selectedPaddleId}
              leadPreset={leadPreset}
              leadGrams={leadGrams}
              onChangePaddle={setSelectedPaddleId}
              onChangeLead={(p, g) => {
                setLeadPreset(p);
                setLeadGrams(g);
              }}
              onChangeMode={setPbMode}
              onFinish={handleFinish}
            />
          )}
          {phase === 'PLAYING' && activeSport === 'SURFING' && (
            <SurfingGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeSport === 'SWIMMING' && (
            <SwimmingGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeSport === 'SOCCER' && (
            <SoccerMatchGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeSport === 'DODGEBALL' && (
            <DodgeballGame onFinish={handleFinish} />
          )}

          {phase === 'SUMMARY' && summary && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-6 space-y-5 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
                <Trophy className="w-7 h-7 text-emerald-300" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">Kết Quả Trận Đấu</h3>
                <p className="text-xs sm:text-sm text-slate-300">{summary.detail}</p>
              </div>
              <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Điểm số</div>
                  <div className="text-base font-mono tabular-nums font-bold text-white mt-0.5">
                    {summary.score}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Xu Conan</div>
                  <div className="text-base font-mono tabular-nums font-bold text-amber-300 mt-0.5 flex items-center justify-center gap-1">
                    <Coins className="w-3.5 h-3.5" />+{summary.coins}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Thể lực</div>
                  <div className="text-base font-mono tabular-nums font-bold text-emerald-300 mt-0.5 flex items-center justify-center gap-1">
                    <BatteryCharging className="w-3.5 h-3.5" />+{summary.energy}%
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPhase('PLAYING')}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Chơi Lại</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// SPORT 1: PICKLEBALL OFFICIAL RULES (2.5D Court + Side-Out + Kitchen + Q/E)
// =========================================================================
type PbSide = 'PLAYER' | 'AI';
type PbServeBox = 'RIGHT' | 'LEFT';
type PbPhase = 'WAIT_SERVE' | 'RALLY' | 'FAULT_PAUSE';

const PB_W = 620;
const PB_H = 360;
const PB_L = 56;
const PB_R = 564;
const PB_T = 28;
const PB_B = 324;
const PB_CX = (PB_L + PB_R) / 2; // 310
const PB_NET_Y = 176;
const PB_AI_NVZ_Y = 128; // AI Kitchen: 128..176
const PB_PL_NVZ_Y = 224; // Player Kitchen: 176..224
const PB_GRAVITY = 360;
const PB_TARGET_WIN = 7;

interface PbBallTrail {
  x: number;
  y: number;
  z: number;
  power: boolean;
  life: number;
}

const PickleballGame: React.FC<{
  mode: PbMatchMode;
  targetPts: 7 | 11;
  paddleId: PaddleId;
  leadPreset: LeadTapePreset;
  leadGrams: number;
  onChangePaddle: (id: PaddleId) => void;
  onChangeLead: (preset: LeadTapePreset, grams: number) => void;
  onChangeMode: (m: PbMatchMode) => void;
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({
  mode,
  targetPts,
  paddleId,
  leadPreset,
  leadGrams,
  onChangePaddle,
  onChangeLead,
  onChangeMode,
  onFinish,
}) => {
  const isDoubles = mode === 'DOUBLES';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const basePad = PICKLEBALL_PADDLES.find((p) => p.id === paddleId) || PICKLEBALL_PADDLES[0];
  const moddedPad = applyLeadTape(basePad, leadPreset, leadGrams);
  const paddleRef = useRef<PickleballPaddle>(moddedPad);
  paddleRef.current = moddedPad;
  const leadPresetRef = useRef<LeadTapePreset>(leadPreset);
  leadPresetRef.current = leadPreset;
  const leadGramsRef = useRef<number>(leadGrams);
  leadGramsRef.current = leadGrams;

  const keysRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
  });

  const swingActionRef = useRef<(power: boolean) => void>(() => {});
  const [showRules, setShowRules] = useState(false);

  const sRef = useRef({
    // Player & Doubles Teammate (Ran)
    px: 430,
    py: 332,
    mateX: 184,
    mateY: 312,
    mateSwingTimer: 0,
    mateHitCooldown: 0,
    // AI-1 & Doubles AI-2
    aiX: 190,
    aiY: 44,
    ai2X: 436,
    ai2Y: 48,
    ai2SwingTimer: 0,
    ai2HitCooldown: 0,
    // Ball 3D exact analytical parabola
    bx: 430,
    by: 320,
    bz: 18,
    shotX0: 430,
    shotY0: 320,
    shotZ0: 18,
    shotT: 0,
    bvx: 0,
    bvy: 0,
    bvz: 0,
    lastHitter: 'PLAYER' as PbSide,
    lastShotPower: false,
    isServeShot: false,
    bouncesOnSide: 0,
    twoBounceCount: 0,
    // Scoring & Official Rules (Singles + Doubles 0-0-2 & Server 1/2!)
    playerScore: 0,
    aiScore: 0,
    server: 'PLAYER' as PbSide,
    serverNum: (isDoubles ? 2 : 1) as 1 | 2, // Official USAP doubles opens at 0-0-2!
    playerIsActiveServer: true, // alternates between player & teammate in doubles
    serveBox: 'RIGHT' as PbServeBox,
    phase: 'WAIT_SERVE' as PbPhase,
    pauseTimer: 0,
    aiServeTimer: 0,
    mateServeTimer: 0,
    rally: 0,
    maxRally: 0,
    faultsCommitted: 0,
    volleyMomentumTimer: 0, // Kitchen Momentum Fault guard after legal volley!
    bannerText: isDoubles
      ? 'Đánh Đôi 0-0-2! Bạn giao bóng chéo (Q hoặc E)'
      : 'Giao bóng chéo (Q hoặc E) từ sau vạch cuối',
    bannerTone: 'info' as 'info' | 'good' | 'fault' | 'sideout',
    // Swing visuals
    pSwingTimer: 0,
    pSwingPower: false,
    pSwingCooldown: 0,
    aiSwingTimer: 0,
    aiSwingPower: false,
    aiHitCooldown: 0,
    trail: [] as PbBallTrail[],
    bounceRing: null as { x: number; y: number; ok: boolean; life: number } | null,
    pointerActive: false,
    pointerX: 430,
    pointerY: 332,
    ended: false,
  });

  const [hud, setHud] = useState({
    p: 0,
    ai: 0,
    server: 'PLAYER' as PbSide,
    serverNum: (isDoubles ? 2 : 1) as 1 | 2,
    playerIsActiveServer: true,
    serveBox: 'RIGHT' as PbServeBox,
    twoBounce: 0,
    rally: 0,
    phase: 'WAIT_SERVE' as PbPhase,
    callout: isDoubles
      ? 'Đánh Đôi 0-0-2! Bạn giao bóng chéo (Q hoặc E)'
      : 'Giao bóng chéo (Q/E) từ sau vạch cuối',
    tone: 'info' as 'info' | 'good' | 'fault' | 'sideout',
    inKitchenWarn: false,
  });

  useEffect(() => {
    let active = true;
    let endTimeout: number | null = null;
    const syncHud = () => {
      const s = sRef.current;
      const inKitchen =
        s.phase === 'RALLY' &&
        s.bouncesOnSide === 0 &&
        s.bvy > 0 &&
        s.py <= PB_PL_NVZ_Y + 6;
      setHud({
        p: s.playerScore,
        ai: s.aiScore,
        server: s.server,
        serverNum: s.serverNum,
        playerIsActiveServer: s.playerIsActiveServer,
        serveBox: s.serveBox,
        twoBounce: s.twoBounceCount,
        rally: s.rally,
        phase: s.phase,
        callout: s.bannerText,
        tone: s.bannerTone,
        inKitchenWarn: inKitchen,
      });
    };

    const getServeBoxForSide = (side: PbSide, pScore: number, aScore: number): PbServeBox => {
      const sc = side === 'PLAYER' ? pScore : aScore;
      return sc % 2 === 0 ? 'RIGHT' : 'LEFT';
    };

    const positionForServe = () => {
      const s = sRef.current;
      if (!isDoubles) {
        s.serveBox = getServeBoxForSide(s.server, s.playerScore, s.aiScore);
        s.serverNum = 1;
        s.playerIsActiveServer = true;
      }
      s.phase = 'WAIT_SERVE';
      s.bouncesOnSide = 0;
      s.twoBounceCount = 0;
      s.isServeShot = false;
      s.lastShotPower = false;
      s.volleyMomentumTimer = 0;
      s.rally = 0;
      s.trail = [];

      const rightX = 436;
      const leftX = 184;
      const serverSideX = s.serveBox === 'RIGHT' ? rightX : leftX;
      const partnerSideX = s.serveBox === 'RIGHT' ? leftX : rightX;
      const oppDiagX = s.serveBox === 'RIGHT' ? leftX : rightX;
      const oppOtherX = s.serveBox === 'RIGHT' ? rightX : leftX;

      if (s.server === 'PLAYER') {
        if (isDoubles) {
          if (s.playerIsActiveServer) {
            s.px = serverSideX;
            s.py = PB_B + 10;
            s.mateX = partnerSideX;
            s.mateY = PB_B - 14;
            s.bx = s.px - 10;
            s.by = s.py - 12;
            s.bannerText = `Bạn giao bóng (S${s.serverNum} · ${s.serveBox === 'RIGHT' ? 'Ô Phải' : 'Ô Trái'}) · Nhấn Q/E`;
          } else {
            s.mateX = serverSideX;
            s.mateY = PB_B + 10;
            s.px = partnerSideX;
            s.py = PB_B - 10;
            s.bx = s.mateX - 10;
            s.by = s.mateY - 12;
            s.mateServeTimer = 0.85;
            s.bannerText = `Đồng đội Ran giao bóng (S${s.serverNum})...`;
          }
          s.aiX = oppDiagX;
          s.aiY = PB_T + 14;
          s.ai2X = oppOtherX;
          s.ai2Y = PB_AI_NVZ_Y - 14;
        } else {
          s.px = serverSideX;
          s.py = PB_B + 10;
          s.aiX = oppDiagX;
          s.aiY = PB_T + 14;
          s.bx = s.px + 10;
          s.by = s.py - 10;
          s.bannerText = `Bạn giao bóng (${s.serveBox === 'RIGHT' ? 'Ô Phải' : 'Ô Trái'}) · Nhấn Q hoặc E`;
        }
        s.bz = 20;
        s.bvx = 0;
        s.bvy = 0;
        s.bvz = 0;
        s.bannerTone = 'info';
      } else {
        // AI team serving: AI's right is screen-left
        s.aiX = oppDiagX;
        s.aiY = PB_T - 4;
        s.ai2X = oppOtherX;
        s.ai2Y = PB_T + 16;
        s.px = serverSideX;
        s.py = PB_B - 8;
        s.mateX = partnerSideX;
        s.mateY = PB_PL_NVZ_Y + 18;
        s.bx = s.aiX - 10;
        s.by = s.aiY + 12;
        s.bz = 20;
        s.bvx = 0;
        s.bvy = 0;
        s.bvz = 0;
        s.aiServeTimer = 0.95;
        s.bannerText = isDoubles
          ? `Đội AI giao bóng (S${s.serverNum} · ${s.serveBox === 'RIGHT' ? 'Phải' : 'Trái'}) · Chờ bóng nảy!`
          : `Bot AI giao bóng (${s.serveBox === 'RIGHT' ? 'Phải' : 'Trái'}) · Chờ bóng nảy!`;
        s.bannerTone = 'info';
      }
      syncHud();
    };

    const resolveRally = (
      winner: PbSide,
      reason: string,
      tone: 'good' | 'fault' | 'sideout' = 'fault'
    ) => {
      const s = sRef.current;
      if (s.phase === 'FAULT_PAUSE' || s.ended) return;

      if (winner === 'AI' && reason.includes('Lỗi')) {
        s.faultsCommitted += 1;
      }

      s.phase = 'FAULT_PAUSE';
      s.pauseTimer = 1.45;
      s.bvx *= 0.25;
      s.bvy *= 0.25;
      s.volleyMomentumTimer = 0;

      if (winner === s.server) {
        if (winner === 'PLAYER') {
          s.playerScore += 1;
          s.bannerText = `${reason} · +1 điểm cho ${isDoubles ? 'Đội Bạn' : 'Bạn'}!`;
          s.bannerTone = 'good';
          conanAudio.playClueFound();
        } else {
          s.aiScore += 1;
          s.bannerText = `${reason} · +1 điểm cho ${isDoubles ? 'Đội AI' : 'AI'}`;
          s.bannerTone = 'fault';
          conanAudio.playWhistle();
        }
        // Doubles: serving team switches left/right after scoring!
        if (isDoubles) {
          s.serveBox = s.serveBox === 'RIGHT' ? 'LEFT' : 'RIGHT';
        } else {
          s.serveBox = getServeBoxForSide(s.server, s.playerScore, s.aiScore);
        }
      } else {
        if (isDoubles && s.serverNum === 1) {
          // Official Doubles rule: pass serve to Server 2 on same team!
          s.serverNum = 2;
          s.serveBox = s.serveBox === 'RIGHT' ? 'LEFT' : 'RIGHT';
          if (s.server === 'PLAYER') {
            s.playerIsActiveServer = !s.playerIsActiveServer;
          }
          s.bannerText = `${reason} · Chuyển sang Người giao 2 (S2)!`;
          s.bannerTone = 'sideout';
          conanAudio.playWhistle();
        } else {
          // SIDE OUT!
          s.server = winner;
          s.serverNum = 1;
          s.serveBox = isDoubles ? 'RIGHT' : getServeBoxForSide(s.server, s.playerScore, s.aiScore);
          if (isDoubles && winner === 'PLAYER') {
            s.playerIsActiveServer = true;
          }
          s.bannerText = `${reason} · SIDE OUT! Đổi quyền giao (${winner === 'PLAYER' ? 'BẠN' : 'AI'})!`;
          s.bannerTone = 'sideout';
          conanAudio.playWhistle();
        }
      }
      syncHud();

      const diff = Math.abs(s.playerScore - s.aiScore);
      if (
        (s.playerScore >= targetPts || s.aiScore >= targetPts) &&
        diff >= 2
      ) {
        s.ended = true;
        const won = s.playerScore > s.aiScore;
        endTimeout = window.setTimeout(() => {
          if (!active) return;
          finishRef.current(
            s.playerScore * 35 + s.maxRally * 8 + (isDoubles ? 20 : 0),
            won ? (isDoubles ? 65 : 50) : 28,
            won ? 32 : 18,
            won
              ? `Vô địch ${isDoubles ? 'Đánh Đôi 2v2' : 'Đánh Đơn 1v1'} Pickleball ${s.playerScore}-${s.aiScore} (${paddleRef.current.brand} ${paddleRef.current.name})!`
              : `Kết thúc ${isDoubles ? 'Đánh Đôi 2v2' : 'Đánh Đơn 1v1'} ${s.playerScore}-${s.aiScore}. Thử lại để thắng!`
          );
        }, 700);
      }
    };

    const getTargetBoxBounds = (receiver: PbSide, box: PbServeBox) => {
      // Box is diagonally opposite server's court half
      if (receiver === 'AI') {
        // Player serves: RIGHT -> AI screen-left (PB_L..PB_CX), LEFT -> AI screen-right (PB_CX..PB_R)
        return {
          minX: box === 'RIGHT' ? PB_L : PB_CX,
          maxX: box === 'RIGHT' ? PB_CX : PB_R,
          minY: PB_T,
          maxY: PB_AI_NVZ_Y,
        };
      }
      // AI serves: RIGHT -> Player screen-right (PB_CX..PB_R), LEFT -> Player screen-left (PB_L..PB_CX)
      return {
        minX: box === 'RIGHT' ? PB_CX : PB_L,
        maxX: box === 'RIGHT' ? PB_R : PB_CX,
        minY: PB_PL_NVZ_Y,
        maxY: PB_B,
      };
    };

    const launchBallToward = (
      targetX: number,
      targetY: number,
      flightTime: number,
      hitter: PbSide,
      isServe: boolean,
      isPower: boolean
    ) => {
      const s = sRef.current;
      s.shotX0 = s.bx;
      s.shotY0 = s.by;
      s.shotZ0 = s.bz;
      s.shotT = 0;
      s.bvx = (targetX - s.bx) / flightTime;
      s.bvy = (targetY - s.by) / flightTime;
      // Solve exact parabola z(T) = 0 -> z0 + vz*T - 0.5*G*T^2 = 0
      s.bvz = (0.5 * PB_GRAVITY * flightTime * flightTime - s.bz) / flightTime;
      s.lastHitter = hitter;
      s.lastShotPower = isPower;
      s.isServeShot = isServe;
      s.bouncesOnSide = 0;
    };

    const performPlayerSwing = (power: boolean) => {
      const s = sRef.current;
      const pad = paddleRef.current;
      if (s.ended || s.pSwingCooldown > 0) return;

      s.pSwingTimer = 0.24;
      s.pSwingPower = power;
      s.pSwingCooldown = 0.18;

      if (s.phase === 'WAIT_SERVE' && s.server === 'PLAYER') {
        if (isDoubles && !s.playerIsActiveServer) {
          s.bannerText = 'Đồng đội Ran đang giao bóng — bạn đứng chờ nhận lượt!';
          s.bannerTone = 'info';
          syncHud();
          return;
        }
        if (s.py < PB_B - 6) {
          s.bannerText = 'Lỗi vị trí! Lùi sau vạch cuối (S) để giao bóng';
          s.bannerTone = 'fault';
          conanAudio.playWhistle();
          syncHud();
          return;
        }
        const onWrongSide =
          (s.serveBox === 'RIGHT' && s.px < PB_CX - 6) ||
          (s.serveBox === 'LEFT' && s.px > PB_CX + 6);
        if (onWrongSide) {
          s.bannerText = `Đứng sai ô! Phải giao từ ô ${s.serveBox === 'RIGHT' ? 'Phải' : 'Trái'}`;
          s.bannerTone = 'fault';
          conanAudio.playWhistle();
          syncHud();
          return;
        }

        // Aim cleanly INSIDE the diagonal service box (well clear of lines & Kitchen!)
        const box = getTargetBoxBounds('AI', s.serveBox);
        const steer = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        const boxMidX = (box.minX + box.maxX) / 2;
        const tx = Math.max(
          box.minX + 34,
          Math.min(box.maxX - 34, boxMidX + steer * 48)
        );
        const ty = power ? box.minY + 26 : (box.minY + box.maxY) / 2 - 4;
        const t = (power ? 0.86 : 1.04) / pad.powerSpeedMult;

        s.bx = s.px + (s.serveBox === 'RIGHT' ? -10 : 10);
        s.by = s.py - 14;
        s.bz = 18;
        s.phase = 'RALLY';
        s.twoBounceCount = 0;
        s.bouncesOnSide = 0;
        s.rally = 1;
        launchBallToward(tx, ty, t, 'PLAYER', true, power);
        s.bannerText = power
          ? `Giao bóng mạnh (${pad.name})!`
          : `Giao bóng chéo (${pad.name}) hợp lệ!`;
        s.bannerTone = 'info';
        conanAudio.playRacketHit();
        if (power) conanAudio.playToyKickBoom();
        syncHud();
        return;
      }

      if (s.phase !== 'RALLY') return;

      const dist = Math.hypot(s.bx - s.px, s.by - s.py);
      const canReach =
        s.lastHitter === 'AI' &&
        s.by >= PB_NET_Y - 12 &&
        dist <= pad.reach &&
        s.bz <= (power ? 88 : 76);

      if (!canReach) return;

      // 1. Two-Bounce Rule
      if (s.bouncesOnSide === 0 && s.twoBounceCount < 2) {
        resolveRally('AI', 'Lỗi 2 Nảy (chưa chờ bóng chạm sân)', 'fault');
        return;
      }

      // 2. Non-Volley Zone ("Kitchen") Fault
      const isVolleyHit = s.bouncesOnSide === 0;
      if (isVolleyHit && s.py <= PB_PL_NVZ_Y + 6) {
        resolveRally('AI', 'Lỗi Vùng Bếp (vô-lê trong Kitchen)', 'fault');
        return;
      }

      // 3. Kitchen Momentum Fault tracker (after legal volley outside Kitchen)
      if (isVolleyHit) {
        s.volleyMomentumTimer = 0.48;
      }

      const steer = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      const nearKitchen = s.py <= PB_PL_NVZ_Y + 34;

      // 4. Net Fault on low risky power shots from close range
      if (power && nearKitchen && s.bz < 12 && pad.powerOutRisk > 0 && Math.random() < pad.powerOutRisk) {
        conanAudio.playRacketHit();
        resolveRally('AI', 'Lỗi đập lưới (Net Fault)!', 'fault');
        return;
      }

      let tx: number;
      let ty: number;
      let flightTime: number;

      if (power) {
        const aimBase =
          steer !== 0
            ? steer > 0
              ? PB_R - 72
              : PB_L + 72
            : s.aiX < PB_CX
              ? PB_R - 92
              : PB_L + 92;
        tx = Math.max(PB_L + 36, Math.min(PB_R - 36, aimBase + (Math.random() - 0.5) * 36));
        // Only go OUT if player pushes hard low smash with high-risk paddle (strictly visible beyond white baseline!)
        const goOut =
          pad.powerOutRisk > 0 && nearKitchen && s.bz < 16 && Math.random() < pad.powerOutRisk;
        ty = goOut ? PB_T - 26 : PB_T + 30 + Math.random() * 44;
        flightTime = (nearKitchen ? 0.64 : 0.74) / pad.powerSpeedMult;
        s.bannerText = goOut
          ? 'Đánh mạnh quá lực — bóng bay ra ngoài!'
          : `Cú Smash mạnh (E) · ${pad.brand} ${pad.name}!`;
        s.bannerTone = 'good';
        conanAudio.playRacketHit();
        conanAudio.playToyKickBoom();
      } else {
        if (nearKitchen) {
          tx = Math.max(
            PB_L + 44,
            Math.min(PB_R - 44, PB_CX + steer * 130 + (s.bx - PB_CX) * 0.3)
          );
          ty = PB_AI_NVZ_Y + 18 + Math.random() * 16;
          flightTime = 0.84;
          s.bannerText = 'Bỏ nhỏ Dink (Q) mềm mại!';
        } else {
          tx = Math.max(
            PB_L + 44,
            Math.min(PB_R - 44, PB_CX + steer * 145 + (Math.random() - 0.5) * 36)
          );
          ty = PB_T + 44 + Math.random() * 62;
          flightTime = 0.94;
          s.bannerText = 'Đánh chuẩn (Q)!';
        }
        s.bannerTone = 'info';
        conanAudio.playRacketHit();
      }

      s.rally += 1;
      s.maxRally = Math.max(s.maxRally, s.rally);
      launchBallToward(tx, ty, flightTime, 'PLAYER', false, power);
      syncHud();
    };

    swingActionRef.current = performPlayerSwing;

    const performAiServe = () => {
      const s = sRef.current;
      const box = getTargetBoxBounds('PLAYER', s.serveBox);
      const tx = (box.minX + box.maxX) / 2 + (Math.random() - 0.5) * 60;
      const ty = (box.minY + box.maxY) / 2 + 12;
      s.bx = s.aiX - 8;
      s.by = s.aiY + 12;
      s.bz = 18;
      s.phase = 'RALLY';
      s.twoBounceCount = 0;
      s.bouncesOnSide = 0;
      s.rally = 1;
      s.aiSwingTimer = 0.22;
      s.aiSwingPower = false;
      launchBallToward(tx, ty, 1.12, 'AI', true, false);
      s.bannerText = 'AI giao bóng chéo · Hãy để bóng nảy 1 lần!';
      s.bannerTone = 'info';
      conanAudio.playRacketHit();
      syncHud();
    };

    const performTeammateServe = () => {
      const s = sRef.current;
      const box = getTargetBoxBounds('AI', s.serveBox);
      const tx = (box.minX + box.maxX) / 2 + (Math.random() - 0.5) * 44;
      const ty = (box.minY + box.maxY) / 2 - 4;
      s.bx = s.mateX + (s.serveBox === 'RIGHT' ? -10 : 10);
      s.by = s.mateY - 14;
      s.bz = 18;
      s.phase = 'RALLY';
      s.twoBounceCount = 0;
      s.bouncesOnSide = 0;
      s.rally = 1;
      s.mateSwingTimer = 0.24;
      launchBallToward(tx, ty, 1.02, 'PLAYER', true, false);
      s.bannerText = `Đồng đội Ran giao bóng chéo (S${s.serverNum})!`;
      s.bannerTone = 'info';
      conanAudio.playRacketHit();
      syncHud();
    };

    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }
      if (key === 'a' || key === 'arrowleft') keysRef.current.left = true;
      if (key === 'd' || key === 'arrowright') keysRef.current.right = true;
      if (key === 'w' || key === 'arrowup') keysRef.current.up = true;
      if (key === 's' || key === 'arrowdown') keysRef.current.down = true;
      if (key === 'q' && !e.repeat) swingActionRef.current(false);
      if (key === 'e' && !e.repeat) swingActionRef.current(true);
    };
    const up = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'a' || key === 'arrowleft') keysRef.current.left = false;
      if (key === 'd' || key === 'arrowright') keysRef.current.right = false;
      if (key === 'w' || key === 'arrowup') keysRef.current.up = false;
      if (key === 's' || key === 'arrowdown') keysRef.current.down = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);

    const canvas = canvasRef.current;
    if (!canvas) {
      return () => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
      };
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return () => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
      };
    }

    positionForServe();

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const s = sRef.current;
      const k = keysRef.current;

      // Cooldowns & timers
      if (s.pSwingTimer > 0) s.pSwingTimer = Math.max(0, s.pSwingTimer - dt);
      if (s.pSwingCooldown > 0) s.pSwingCooldown = Math.max(0, s.pSwingCooldown - dt);
      if (s.mateSwingTimer > 0) s.mateSwingTimer = Math.max(0, s.mateSwingTimer - dt);
      if (s.mateHitCooldown > 0) s.mateHitCooldown = Math.max(0, s.mateHitCooldown - dt);
      if (s.aiSwingTimer > 0) s.aiSwingTimer = Math.max(0, s.aiSwingTimer - dt);
      if (s.aiHitCooldown > 0) s.aiHitCooldown = Math.max(0, s.aiHitCooldown - dt);
      if (s.ai2SwingTimer > 0) s.ai2SwingTimer = Math.max(0, s.ai2SwingTimer - dt);
      if (s.ai2HitCooldown > 0) s.ai2HitCooldown = Math.max(0, s.ai2HitCooldown - dt);
      if (s.volleyMomentumTimer > 0) {
        s.volleyMomentumTimer = Math.max(0, s.volleyMomentumTimer - dt);
      }
      if (s.bounceRing) {
        s.bounceRing.life -= dt;
        if (s.bounceRing.life <= 0) s.bounceRing = null;
      }

      // Free 2D player movement around half-court
      let mx = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      let my = (k.down ? 1 : 0) - (k.up ? 1 : 0);
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        const speed = 280 * paddleRef.current.moveSpeedMult;
        s.px += mx * speed * dt;
        s.py += my * speed * dt;
        s.pointerActive = false;
      } else if (s.pointerActive) {
        const dx = s.pointerX - s.px;
        const dy = s.pointerY - s.py;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const step = Math.min(dist, 340 * dt);
          s.px += (dx / dist) * step;
          s.py += (dy / dist) * step;
        }
      }
      // Clamp player to their half-court + outer apron
      s.px = Math.max(30, Math.min(PB_W - 30, s.px));
      s.py = Math.max(PB_NET_Y + 12, Math.min(PB_H - 14, s.py));

      // Official USAP Kitchen Momentum Fault (momentum carries player into Kitchen after a legal volley)
      if (s.phase === 'RALLY' && s.volleyMomentumTimer > 0 && s.py <= PB_PL_NVZ_Y + 6) {
        resolveRally('AI', 'Lỗi đà rơi vào Kitchen (Momentum Fault)!', 'fault');
      }

      if (s.phase === 'WAIT_SERVE') {
        if (s.server === 'PLAYER') {
          if (isDoubles && !s.playerIsActiveServer) {
            s.mateServeTimer -= dt;
            s.bx = s.mateX + (s.serveBox === 'RIGHT' ? -10 : 10);
            s.by = s.mateY - 12;
            s.bz = 18 + Math.sin(now * 0.008) * 3;
            if (s.mateServeTimer <= 0) performTeammateServe();
          } else {
            s.bx = s.px + (s.serveBox === 'RIGHT' ? -10 : 10);
            s.by = s.py - 12;
            s.bz = 18 + Math.sin(now * 0.008) * 3;
          }
        } else {
          s.aiServeTimer -= dt;
          s.bx = s.aiX - 8;
          s.by = s.aiY + 12;
          s.bz = 18 + Math.sin(now * 0.008) * 3;
          if (s.aiServeTimer <= 0) performAiServe();
        }
      } else if (s.phase === 'FAULT_PAUSE') {
        s.pauseTimer -= dt;
        s.bx += s.bvx * dt;
        s.by += s.bvy * dt;
        s.bz = Math.max(0, s.bz + s.bvz * dt);
        s.bvz -= PB_GRAVITY * dt;
        if (s.bz <= 0) {
          s.bz = 0;
          s.bvz = Math.abs(s.bvz) * 0.45;
        }
        if (!s.ended && s.pauseTimer <= 0) {
          positionForServe();
        }
      } else if (s.phase === 'RALLY') {
        // Exact analytical parabolic kinematics (zero Euler drift -> pixel-true IN/OUT!)
        s.shotT += dt;
        const t = s.shotT;
        s.bx = s.shotX0 + s.bvx * t;
        s.by = s.shotY0 + s.bvy * t;
        s.bz = s.shotZ0 + s.bvz * t - 0.5 * PB_GRAVITY * t * t;

        // Trail
        if (Math.random() < 0.65) {
          s.trail.push({
            x: s.bx,
            y: s.by,
            z: Math.max(0, s.bz),
            power: s.lastShotPower,
            life: 0.24,
          });
          if (s.trail.length > 14) s.trail.shift();
        }

        // Exact bounce detection using quadratic root
        if (s.bz <= 0) {
          const disc = Math.max(0, s.bvz * s.bvz + 2 * PB_GRAVITY * s.shotZ0);
          const tHit = (s.bvz + Math.sqrt(disc)) / PB_GRAVITY;
          const landX = s.shotX0 + s.bvx * tHit;
          const landY = s.shotY0 + s.bvy * tHit;
          const impactVz = Math.abs(s.bvz - PB_GRAVITY * tHit);

          s.bx = landX;
          s.by = landY;
          s.bz = 0;
          s.shotX0 = landX;
          s.shotY0 = landY;
          s.shotZ0 = 0;
          s.shotT = 0;
          s.bvz = Math.max(42, impactVz * 0.62);
          s.bvx *= 0.9;
          s.bvy *= 0.9;

          if (s.bouncesOnSide === 0) {
            // Line-is-IN tolerance matching white line + ball radius (12px)
            const lineMargin = 12;
            let isIn = false;
            let faultLabel = 'Bóng ra ngoài sân (OUT)';

            if (s.isServeShot) {
              const receiver: PbSide = s.lastHitter === 'PLAYER' ? 'AI' : 'PLAYER';
              const box = getTargetBoxBounds(receiver, s.serveBox);
              // Kitchen fault only when landing strictly inside NVZ (not touching outer white edge)
              const clearlyInKitchen =
                receiver === 'AI'
                  ? landY > PB_AI_NVZ_Y + 4 && landY <= PB_NET_Y
                  : landY < PB_PL_NVZ_Y - 4 && landY >= PB_NET_Y;
              if (clearlyInKitchen) {
                isIn = false;
                faultLabel = 'Lỗi giao bóng: Bóng vào vùng Bếp!';
              } else {
                isIn =
                  landX >= box.minX - lineMargin &&
                  landX <= box.maxX + lineMargin &&
                  landY >= box.minY - lineMargin &&
                  landY <= box.maxY + lineMargin;
                if (!isIn) faultLabel = 'Lỗi giao bóng: Ra ngoài ô chéo!';
              }
            } else {
              const inHalf =
                s.lastHitter === 'PLAYER'
                  ? landY >= PB_T - lineMargin && landY <= PB_NET_Y + 4
                  : landY >= PB_NET_Y - 4 && landY <= PB_B + lineMargin;
              isIn =
                inHalf &&
                landX >= PB_L - lineMargin &&
                landX <= PB_R + lineMargin;
            }

            s.bounceRing = { x: landX, y: landY, ok: isIn, life: 0.72 };

            if (!isIn) {
              const winner: PbSide = s.lastHitter === 'PLAYER' ? 'AI' : 'PLAYER';
              resolveRally(winner, faultLabel, winner === 'PLAYER' ? 'good' : 'fault');
            } else {
              s.bouncesOnSide = 1;
              if (s.twoBounceCount < 2) s.twoBounceCount += 1;
              syncHud();
            }
          } else {
            // SECOND bounce on the same side -> Double Bounce Fault!
            s.bouncesOnSide += 1;
            const winner: PbSide = landY > PB_NET_Y ? 'AI' : 'PLAYER';
            resolveRally(
              winner,
              winner === 'PLAYER'
                ? 'AI để bóng nảy 2 lần!'
                : 'Lỗi để bóng nảy 2 lần!',
              winner === 'PLAYER' ? 'good' : 'fault'
            );
          }
        }

        // Far out-of-bounds flyout (e.g. way behind wall)
        if (s.phase === 'RALLY' && (s.bx < -16 || s.bx > PB_W + 16 || s.by < -20 || s.by > PB_H + 20)) {
          const winner: PbSide = s.lastHitter === 'PLAYER' ? 'AI' : 'PLAYER';
          resolveRally(winner, 'Bóng bay ra ngoài sân (OUT)!', winner === 'PLAYER' ? 'good' : 'fault');
        }

        // Doubles Teammate (Ran) Movement & Smart Support Return
        if (s.phase === 'RALLY' && isDoubles) {
          const mateHomeX = s.px < PB_CX ? PB_CX + 115 : PB_CX - 115;
          const mateHomeY = s.twoBounceCount < 2 ? PB_B - 32 : PB_PL_NVZ_Y + 26;
          const ballOnOurHalf = s.lastHitter === 'AI' && s.by >= PB_NET_Y;
          const mateDistToBall = Math.hypot(s.bx - s.mateX, s.by - s.mateY);
          const playerDistToBall = Math.hypot(s.bx - s.px, s.by - s.py);
          const mateShouldChase =
            ballOnOurHalf && mateDistToBall + 24 < playerDistToBall && s.by <= PB_B + 12;

          const targetMX = mateShouldChase ? s.bx : mateHomeX;
          const targetMY = mateShouldChase
            ? Math.max(PB_PL_NVZ_Y + 14, Math.min(PB_B - 8, s.by))
            : mateHomeY;
          const mdx = targetMX - s.mateX;
          const mdy = targetMY - s.mateY;
          const md = Math.hypot(mdx, mdy);
          if (md > 6) {
            s.mateX += (mdx / md) * Math.min(md, 200 * dt);
            s.mateY += (mdy / md) * Math.min(md, 200 * dt);
          }
          s.mateX = Math.max(PB_L + 18, Math.min(PB_R - 18, s.mateX));
          s.mateY = Math.max(PB_PL_NVZ_Y + 12, Math.min(PB_B - 6, s.mateY));

          const mateMustWaitBounce = s.twoBounceCount < 2 && s.bouncesOnSide === 0;
          if (
            ballOnOurHalf &&
            s.mateHitCooldown <= 0 &&
            !mateMustWaitBounce &&
            mateDistToBall <= 52 &&
            mateDistToBall + 18 < playerDistToBall &&
            s.bz <= 66
          ) {
            s.mateHitCooldown = 0.55;
            s.mateSwingTimer = 0.24;
            const tx = Math.max(
              PB_L + 42,
              Math.min(PB_R - 42, s.aiX < PB_CX ? PB_R - 86 : PB_L + 86)
            );
            const ty = PB_T + 46 + Math.random() * 54;
            s.rally += 1;
            s.maxRally = Math.max(s.maxRally, s.rally);
            launchBallToward(tx, ty, 0.96, 'PLAYER', false, false);
            s.bannerText = 'Đồng đội Ran đỡ bóng chuẩn!';
            s.bannerTone = 'good';
            conanAudio.playRacketHit();
            syncHud();
          }
        }

        // AI-1 & Doubles AI-2 Movement & Return
        if (s.phase === 'RALLY') {
          const aiBallComing = s.lastHitter === 'PLAYER' && s.by <= PB_NET_Y - 4;
          const aiHomeX = isDoubles ? PB_CX - 115 : PB_CX;
          const ai2HomeX = PB_CX + 115;
          const aiBaseY = s.twoBounceCount < 2 ? PB_T + 22 : PB_AI_NVZ_Y - 12;

          const ai1Chases =
            !isDoubles || (aiBallComing && s.bx <= PB_CX + 14);
          const targetAiX = ai1Chases && aiBallComing ? s.bx : aiHomeX;
          const targetAiY =
            s.lastHitter === 'AI'
              ? s.twoBounceCount < 2 ? PB_T + 30 : PB_AI_NVZ_Y - 16
              : aiBaseY;
          const aiSpeed = s.lastShotPower ? 185 : 215;
          const dx = targetAiX - s.aiX;
          const dy = targetAiY - s.aiY;
          const ad = Math.hypot(dx, dy);
          if (ad > 6) {
            s.aiX += (dx / ad) * Math.min(ad, aiSpeed * dt);
            s.aiY += (dy / ad) * Math.min(ad, aiSpeed * dt);
          }
          s.aiX = Math.max(PB_L + 16, Math.min(PB_R - 16, s.aiX));
          s.aiY = Math.max(PB_T + 10, Math.min(PB_AI_NVZ_Y - 8, s.aiY));

          if (isDoubles) {
            const ai2Chases = aiBallComing && s.bx > PB_CX - 14;
            const targetAi2X = ai2Chases ? s.bx : ai2HomeX;
            const targetAi2Y = aiBaseY;
            const d2x = targetAi2X - s.ai2X;
            const d2y = targetAi2Y - s.ai2Y;
            const d2 = Math.hypot(d2x, d2y);
            if (d2 > 6) {
              s.ai2X += (d2x / d2) * Math.min(d2, (s.lastShotPower ? 178 : 206) * dt);
              s.ai2Y += (d2y / d2) * Math.min(d2, (s.lastShotPower ? 178 : 206) * dt);
            }
            s.ai2X = Math.max(PB_L + 16, Math.min(PB_R - 16, s.ai2X));
            s.ai2Y = Math.max(PB_T + 10, Math.min(PB_AI_NVZ_Y - 8, s.ai2Y));
          }

          // AI hit condition: wait for bounce if twoBounceCount < 2
          const aiMustWaitBounce = s.twoBounceCount < 2 && s.bouncesOnSide === 0;
          const aiDist = Math.hypot(s.bx - s.aiX, s.by - s.aiY);
          const ai2Dist = isDoubles ? Math.hypot(s.bx - s.ai2X, s.by - s.ai2Y) : 9999;

          const tryAiReturn = (isSecond: boolean) => {
            if (isSecond) {
              s.ai2HitCooldown = 0.48;
              s.ai2SwingTimer = 0.22;
            } else {
              s.aiHitCooldown = 0.45;
              s.aiSwingTimer = 0.22;
            }
            const missChance = s.lastShotPower ? 0.16 : 0.05;
            const aimOut = Math.random() < missChance * 0.4;
            const aiPower = !s.lastShotPower && Math.random() < 0.26;
            s.aiSwingPower = aiPower;

            const tx = Math.max(
              PB_L + 38,
              Math.min(
                PB_R - 38,
                s.px < PB_CX ? PB_R - 95 + (Math.random() - 0.5) * 90 : PB_L + 95 + (Math.random() - 0.5) * 90
              )
            );
            const ty = aimOut
              ? PB_B + 18
              : aiPower
                ? PB_B - 28 - Math.random() * 26
                : PB_PL_NVZ_Y + 26 + Math.random() * 64;
            const ft = aiPower ? 0.85 : 1.05;
            s.rally += 1;
            s.maxRally = Math.max(s.maxRally, s.rally);
            launchBallToward(tx, ty, ft, 'AI', false, aiPower);
            conanAudio.playRacketHit();
            syncHud();
          };

          if (
            s.lastHitter === 'PLAYER' &&
            !aiMustWaitBounce &&
            s.by <= PB_NET_Y - 6 &&
            s.bz <= 66
          ) {
            if (s.aiHitCooldown <= 0 && aiDist <= 56 && aiDist <= ai2Dist) {
              tryAiReturn(false);
            } else if (isDoubles && s.ai2HitCooldown <= 0 && ai2Dist <= 56) {
              tryAiReturn(true);
            }
          }
        }
      }

      // Decay trails
      for (let i = s.trail.length - 1; i >= 0; i--) {
        s.trail[i].life -= dt;
        if (s.trail[i].life <= 0) s.trail.splice(i, 1);
      }

      // Live kitchen warning HUD sync
      const warnNow =
        s.phase === 'RALLY' &&
        s.bouncesOnSide === 0 &&
        s.bvy > 0 &&
        s.py <= PB_PL_NVZ_Y + 6;
      if (warnNow) {
        setHud((prev) => (prev.inKitchenWarn ? prev : { ...prev, inKitchenWarn: true }));
      } else {
        setHud((prev) => (prev.inKitchenWarn ? { ...prev, inKitchenWarn: false } : prev));
      }

      // =================== RENDER COURT ===================
      ctx.fillStyle = '#075985';
      ctx.fillRect(0, 0, PB_W, PB_H);

      // Court base
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(PB_L, PB_T, PB_R - PB_L, PB_B - PB_T);

      // Non-Volley Zones (Kitchen)
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(PB_L, PB_AI_NVZ_Y, PB_R - PB_L, PB_NET_Y - PB_AI_NVZ_Y);
      ctx.fillStyle =
        warnNow ? 'rgba(245, 158, 11, 0.58)' : '#0284c7';
      ctx.fillRect(PB_L, PB_NET_Y, PB_R - PB_L, PB_PL_NVZ_Y - PB_NET_Y);

      // Subtle Kitchen text labels
      ctx.save();
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillText('VÙNG BẾP (KITCHEN)', PB_CX, PB_AI_NVZ_Y + 29);
      ctx.fillStyle = warnNow ? 'rgba(255,251,235,0.92)' : 'rgba(255,255,255,0.28)';
      ctx.fillText(
        warnNow ? 'CẤM VÔ-LÊ TRONG KITCHEN!' : 'VÙNG BẾP (KITCHEN)',
        PB_CX,
        PB_NET_Y + 29
      );
      ctx.restore();

      // Highlight diagonal target service box while serving
      if (s.phase === 'WAIT_SERVE') {
        const receiver: PbSide = s.server === 'PLAYER' ? 'AI' : 'PLAYER';
        const box = getTargetBoxBounds(receiver, s.serveBox);
        ctx.save();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
        ctx.fillRect(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(box.minX + 2, box.minY + 2, box.maxX - box.minX - 4, box.maxY - box.minY - 4);
        ctx.setLineDash([]);
        ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(
          'Ô GIAO CHÉO',
          (box.minX + box.maxX) / 2,
          (box.minY + box.maxY) / 2 + 4
        );
        ctx.restore();
      }

      // Court crisp white lines
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.strokeRect(PB_L, PB_T, PB_R - PB_L, PB_B - PB_T);
      ctx.beginPath();
      ctx.moveTo(PB_L, PB_AI_NVZ_Y);
      ctx.lineTo(PB_R, PB_AI_NVZ_Y);
      ctx.moveTo(PB_L, PB_PL_NVZ_Y);
      ctx.lineTo(PB_R, PB_PL_NVZ_Y);
      ctx.moveTo(PB_CX, PB_T);
      ctx.lineTo(PB_CX, PB_AI_NVZ_Y);
      ctx.moveTo(PB_CX, PB_PL_NVZ_Y);
      ctx.lineTo(PB_CX, PB_B);
      ctx.stroke();

      // Net shadow + posts + white tape
      ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
      ctx.fillRect(PB_L - 12, PB_NET_Y - 1, PB_R - PB_L + 24, 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(PB_L - 14, PB_NET_Y);
      ctx.lineTo(PB_R + 14, PB_NET_Y);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(PB_L - 18, PB_NET_Y - 7, 8, 14);
      ctx.fillRect(PB_R + 10, PB_NET_Y - 7, 8, 14);

      // Bounce impact ring + exact IN / OUT callout label
      if (s.bounceRing) {
        const alpha = Math.min(1, s.bounceRing.life / 0.72);
        ctx.save();
        ctx.strokeStyle = s.bounceRing.ok
          ? `rgba(74, 222, 128, ${alpha})`
          : `rgba(248, 113, 113, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.bounceRing.x, s.bounceRing.y, 10 + (1 - alpha) * 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = s.bounceRing.ok
          ? `rgba(187, 247, 208, ${alpha})`
          : `rgba(254, 202, 202, ${alpha})`;
        ctx.fillText(
          s.bounceRing.ok ? 'IN' : 'OUT',
          s.bounceRing.x,
          s.bounceRing.y - 12 - (1 - alpha) * 8
        );
        ctx.restore();
      }

      // Draw Player Swing Arc matching selected paddle
      if (s.pSwingTimer > 0) {
        const prog = 1 - s.pSwingTimer / 0.24;
        const pCol = paddleRef.current;
        ctx.save();
        ctx.strokeStyle = `${s.pSwingPower ? pCol.swingPower : pCol.swingNormal}${1 - prog})`;
        ctx.lineWidth = s.pSwingPower ? 7 : 5;
        ctx.beginPath();
        ctx.arc(s.px, s.py - 8, s.pSwingPower ? 44 : 36, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
        ctx.restore();
      }

      // Draw AI-1 Character + paddle
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
      ctx.beginPath();
      ctx.ellipse(s.aiX, s.aiY + 8, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(s.aiX, s.aiY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = s.aiSwingTimer > 0 && s.aiSwingPower ? '#fde047' : '#fda4af';
      ctx.fillRect(s.aiX - 24, s.aiY + 6, 14, 18);
      if (isDoubles) {
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillText('AI-1', s.aiX, s.aiY - 16);
      }
      ctx.restore();

      // Draw Doubles AI-2 Character
      if (isDoubles) {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
        ctx.beginPath();
        ctx.ellipse(s.ai2X, s.ai2Y + 8, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(s.ai2X, s.ai2Y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = s.ai2SwingTimer > 0 ? '#fde047' : '#fed7aa';
        ctx.fillRect(s.ai2X + 10, s.ai2Y + 6, 14, 18);
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillText('AI-2', s.ai2X, s.ai2Y - 16);
        ctx.restore();
      }

      // Draw Doubles Teammate (Ran)
      if (isDoubles) {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.38)';
        ctx.beginPath();
        ctx.ellipse(s.mateX, s.mateY + 8, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        if (s.mateSwingTimer > 0) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(s.mateX, s.mateY - 8, 30, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        }
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(s.mateX, s.mateY, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d1fae5';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(s.mateX, s.mateY - 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#065f46';
        ctx.fillRect(s.mateX + 12, s.mateY - 16, 10, 14);
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#a7f3d0';
        ctx.fillText('Ran', s.mateX, s.mateY + 23);
        ctx.restore();
      }

      // Ball trail
      for (const tr of s.trail) {
        const a = tr.life / 0.24;
        ctx.fillStyle = tr.power
          ? `rgba(251, 191, 36, ${a * 0.55})`
          : `rgba(217, 249, 157, ${a * 0.35})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y - tr.z * 0.85, 5 * a + 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ball Ground Shadow (crucial depth cue for reading bounces!)
      const shadowScale = Math.max(0.45, 1 - s.bz / 130);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
      ctx.beginPath();
      ctx.ellipse(s.bx, s.by, 8 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw Wiffle Pickleball elevated by bz
      const ballDrawY = s.by - s.bz * 0.85;
      const ballR = 7 + s.bz * 0.04;
      ctx.fillStyle = s.lastShotPower ? '#fde047' : '#bef264';
      ctx.beginPath();
      ctx.arc(s.bx, ballDrawY, ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = s.lastShotPower ? '#b45309' : '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Tiny pickleball holes
      ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
      ctx.beginPath();
      ctx.arc(s.bx - 2, ballDrawY - 2, 1.3, 0, Math.PI * 2);
      ctx.arc(s.bx + 2.5, ballDrawY - 0.5, 1.2, 0, Math.PI * 2);
      ctx.arc(s.bx - 0.5, ballDrawY + 2.5, 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Draw Player Character + Selected Racket
      const pad = paddleRef.current;
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
      ctx.beginPath();
      ctx.ellipse(s.px, s.py + 8, 15, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (s.phase === 'RALLY' && s.lastHitter === 'AI' && s.by >= PB_NET_Y) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(s.px, s.py, pad.reach * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(s.px, s.py, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(s.px, s.py - 2, 6.5, 0, Math.PI * 2);
      ctx.fill();
      // Selected Paddle Rendering (+ shiny metallic Lead Tape strips if modded!)
      const pAngle = s.pSwingTimer > 0 ? -0.9 : 0.3;
      const lPreset = leadPresetRef.current;
      const lSpec = LEAD_TAPE_PRESETS.find((l) => l.id === lPreset);
      ctx.save();
      ctx.translate(s.px + 14, s.py - 4);
      ctx.rotate(pAngle);
      ctx.fillStyle = s.pSwingPower ? '#fbbf24' : pad.bladeColor;
      ctx.fillRect(-6, -21, 13, 17);
      ctx.strokeStyle = pad.edgeColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(-6, -21, 13, 17);
      if (lSpec && leadGramsRef.current > 0) {
        ctx.fillStyle = '#e2e8f0';
        if (lSpec.strips.includes('12H')) ctx.fillRect(-3.5, -22.5, 8, 2.5);
        if (lSpec.strips.includes('3H')) ctx.fillRect(6, -16, 2.5, 7);
        if (lSpec.strips.includes('9H')) ctx.fillRect(-7.5, -16, 2.5, 7);
        if (lSpec.strips.includes('4H')) ctx.fillRect(5.5, -8, 2.5, 4.5);
        if (lSpec.strips.includes('8H')) ctx.fillRect(-7, -8, 2.5, 4.5);
      }
      ctx.fillStyle = pad.gripColor;
      ctx.fillRect(-1.5, -4, 5, 10);
      ctx.restore();
      ctx.restore();

      // Referee Callout Banner overlay during fault / point pause
      if (s.phase === 'FAULT_PAUSE') {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.84)';
        ctx.fillRect(90, PB_NET_Y - 26, PB_W - 180, 52);
        ctx.strokeStyle =
          s.bannerTone === 'good'
            ? '#34d399'
            : s.bannerTone === 'sideout'
              ? '#fbbf24'
              : '#fb7185';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(90, PB_NET_Y - 26, PB_W - 180, 52);
        ctx.font = 'bold 14px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(s.bannerText, PB_CX, PB_NET_Y + 5);
        ctx.restore();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (endTimeout !== null) window.clearTimeout(endTimeout);
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * PB_W;
    const y = ((e.clientY - rect.top) / rect.height) * PB_H;
    sRef.current.pointerX = Math.max(30, Math.min(PB_W - 30, x));
    sRef.current.pointerY = Math.max(PB_NET_Y + 12, Math.min(PB_H - 14, y));
    sRef.current.pointerActive = true;
  };

  const serverScore = hud.server === 'PLAYER' ? hud.p : hud.ai;
  const receiverScore = hud.server === 'PLAYER' ? hud.ai : hud.p;

  return (
    <div className="space-y-2.5">
      {/* Official Pickleball Scoreboard & Rules Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2">
        <div className="flex items-center gap-3">
          <span
            className={`font-bold ${hud.server === 'PLAYER' ? 'text-emerald-300' : 'text-slate-300'}`}
          >
            Bạn {hud.p}
            {hud.server === 'PLAYER' ? ' ●' : ''}
          </span>
          <span className="text-slate-500">—</span>
          <span
            className={`font-bold ${hud.server === 'AI' ? 'text-rose-300' : 'text-slate-300'}`}
          >
            {hud.server === 'AI' ? '● ' : ''}AI {hud.ai}
          </span>
          <span className="text-slate-400 text-[11px]">
            ({serverScore}-{receiverScore}-{isDoubles ? hud.serverNum : hud.serveBox === 'RIGHT' ? 'P' : 'T'})
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-sky-300 font-semibold">
            2 Nảy: {hud.twoBounce}/2
          </span>
          <span className="text-[11px] text-amber-300 font-semibold">
            Chuỗi: {hud.rally}
          </span>
          <button
            type="button"
            onClick={() => onChangeMode(isDoubles ? 'SINGLES' : 'DOUBLES')}
            className="px-2 py-1 rounded-md bg-emerald-950/80 hover:bg-emerald-900/80 text-emerald-200 border border-emerald-500/40 text-[11px] font-sans font-semibold cursor-pointer whitespace-nowrap"
          >
            {isDoubles ? 'Đôi 2v2' : 'Đơn 1v1'}
          </button>
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-sans font-semibold cursor-pointer whitespace-nowrap"
          >
            <Info className="w-3 h-3" />
            <span>Luật</span>
          </button>
        </div>
      </div>

      {/* Collapsible Official Rules Reference */}
      {showRules && (
        <div className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-[11px] text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
          <div>• <strong className="text-emerald-300">Side-Out ({targetPts}đ, cách 2):</strong> Chỉ đội đang giao mới được +1 điểm.</div>
          <div>• <strong className="text-amber-300">0-0-2 đầu trận (Đánh Đôi):</strong> Đội giao trước chỉ có 1 lượt (S2); sau đó S1 → S2 → Side-Out.</div>
          <div>• <strong className="text-amber-200">Đổi chỗ / Giao chéo:</strong> Ghi điểm thì đổi ô Phải/Trái; giao bóng từ sau vạch cuối.</div>
          <div>• <strong className="text-sky-300">Luật 2 Nảy:</strong> Giao bóng và trả giao bóng đều phải chạm sân 1 lần.</div>
          <div>• <strong className="text-rose-300">Kitchen & Momentum Fault:</strong> Cấm vô-lê trong Bếp hoặc đà bước vào Bếp sau cú vô-lê.</div>
          <div>• <strong className="text-lime-300">Lỗi đập lưới & Vạch = IN:</strong> Đập E quá thấp ở gần lưới có thể rúc lưới; bóng chạm vạch tính IN.</div>
        </div>
      )}

      {/* Compact In-Game Paddle & Lead Tape Switcher */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[11px] text-slate-400 font-semibold shrink-0">Vợt:</span>
          {PICKLEBALL_PADDLES.map((pad) => {
            const active = paddleId === pad.id;
            return (
              <button
                key={pad.id}
                type="button"
                onClick={() => {
                  onChangePaddle(pad.id);
                  conanAudio.playRacketHit();
                }}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <span
                  className="w-2.5 h-3.5 rounded-[2px] border"
                  style={{ backgroundColor: pad.bladeColor, borderColor: pad.edgeColor }}
                />
                <span>{pad.brand} {pad.name.split(' ')[0]}</span>
                {pad.isVnPopular && (
                  <span className="text-[8px] font-black text-red-400">VN</span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[11px] text-amber-300 font-semibold shrink-0">
            Độ chì ({leadPreset === 'NONE' ? '0g' : `+${leadGrams}g`}):
          </span>
          {LEAD_TAPE_PRESETS.map((lp) => {
            const active = leadPreset === lp.id;
            return (
              <button
                key={lp.id}
                type="button"
                onClick={() => {
                  onChangeLead(lp.id, lp.defaultGrams);
                  conanAudio.playBowtieDial();
                }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                {lp.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Referee Callout Line */}
      <div
        className={`text-xs font-semibold px-3.5 py-1.5 rounded-lg border truncate ${
          hud.inKitchenWarn
            ? 'bg-amber-950/80 border-amber-500/70 text-amber-200'
            : hud.tone === 'good'
              ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
              : hud.tone === 'fault'
                ? 'bg-rose-950/70 border-rose-500/50 text-rose-200'
                : hud.tone === 'sideout'
                  ? 'bg-amber-950/70 border-amber-500/50 text-amber-200'
                  : 'bg-slate-950 border-slate-800 text-slate-200'
        }`}
      >
        {hud.inKitchenWarn
          ? 'Cảnh báo: Bạn đang đứng trong Kitchen — không vô-lê bóng trên không!'
          : hud.callout}
      </div>

      {/* Court Canvas */}
      <canvas
        ref={canvasRef}
        width={PB_W}
        height={PB_H}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') handlePointer(e);
        }}
        onPointerDown={handlePointer}
        onPointerUp={() => {
          sRef.current.pointerActive = false;
        }}
        className="w-full h-auto rounded-xl border border-slate-800 bg-slate-950 touch-none cursor-crosshair"
      />

      {/* Controls Bar: WASD Movement + Q Normal Hit / E Power Smash */}
      <div className="grid grid-cols-12 gap-2 items-center">
        <div className="col-span-4 grid grid-cols-3 gap-1">
          <div />
          <button
            type="button"
            onPointerDown={() => (keysRef.current.up = true)}
            onPointerUp={() => (keysRef.current.up = false)}
            onPointerLeave={() => (keysRef.current.up = false)}
            className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
            aria-label="Lên"
          >
            W
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => (keysRef.current.left = true)}
            onPointerUp={() => (keysRef.current.left = false)}
            onPointerLeave={() => (keysRef.current.left = false)}
            className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
            aria-label="Trái"
          >
            A
          </button>
          <button
            type="button"
            onPointerDown={() => (keysRef.current.down = true)}
            onPointerUp={() => (keysRef.current.down = false)}
            onPointerLeave={() => (keysRef.current.down = false)}
            className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
            aria-label="Xuống"
          >
            S
          </button>
          <button
            type="button"
            onPointerDown={() => (keysRef.current.right = true)}
            onPointerUp={() => (keysRef.current.right = false)}
            onPointerLeave={() => (keysRef.current.right = false)}
            className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
            aria-label="Phải"
          >
            D
          </button>
        </div>
        <button
          type="button"
          onClick={() => swingActionRef.current(false)}
          className="col-span-4 h-full min-h-[54px] px-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] sm:text-xs cursor-pointer active:scale-95 whitespace-nowrap"
        >
          Đánh thường (Q)
        </button>
        <button
          type="button"
          onClick={() => swingActionRef.current(true)}
          className="col-span-4 h-full min-h-[54px] px-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] sm:text-xs cursor-pointer active:scale-95 whitespace-nowrap"
        >
          Đánh mạnh (E)
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// SPORT 2: BEACH SURFING
// =========================================================================
const SurfingGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const keysRef = useRef({ up: false, down: false });

  const sRef = useRef({
    timeLeft: 16,
    score: 0,
    y: 145,
    trickTimer: 0,
    items: [
      { x: 520, y: 110, type: 'ring' as 'ring' | 'buoy' },
      { x: 740, y: 185, type: 'buoy' as 'ring' | 'buoy' },
      { x: 930, y: 130, type: 'ring' as 'ring' | 'buoy' },
    ],
    ended: false,
  });

  const [hud, setHud] = useState({ timeLeft: 16, score: 0 });

  const triggerTrick = () => {
    if (sRef.current.trickTimer > 0) return;
    sRef.current.trickTimer = 0.65;
    sRef.current.score += 18;
    conanAudio.playWaterSplash();
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keysRef.current.up = true;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keysRef.current.down = true;
      if (e.key === ' ') {
        e.preventDefault();
        triggerTrick();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keysRef.current.up = false;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keysRef.current.down = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      const s = sRef.current;
      s.timeLeft = Math.max(0, s.timeLeft - dt);
      if (s.trickTimer > 0) s.trickTimer = Math.max(0, s.trickTimer - dt);

      if (keysRef.current.up) s.y -= 220 * dt;
      if (keysRef.current.down) s.y += 220 * dt;
      s.y = Math.max(66, Math.min(238, s.y));

      for (const it of s.items) {
        it.x -= 270 * dt;
        if (it.x < -30) {
          it.x = 640 + Math.random() * 140;
          it.y = 75 + Math.random() * 155;
          it.type = Math.random() > 0.42 ? 'ring' : 'buoy';
        }
        if (Math.hypot(it.x - 120, it.y - s.y) < 32) {
          if (it.type === 'ring') {
            s.score += 30;
            conanAudio.playClueFound();
          } else if (s.trickTimer <= 0) {
            s.score = Math.max(0, s.score - 10);
            conanAudio.playWaterSplash();
          }
          it.x = 680 + Math.random() * 120;
          it.y = 75 + Math.random() * 155;
        }
      }

      setHud({ timeLeft: Math.ceil(s.timeLeft), score: s.score });

      // Ocean waves background
      const grad = ctx.createLinearGradient(0, 0, 0, 280);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.5, '#0ea5e9');
      grad.addColorStop(1, '#0369a1');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 600, 280);

      // Rolling wave stripes
      ctx.strokeStyle = 'rgba(224,242,254,0.45)';
      ctx.lineWidth = 4;
      for (let w = 0; w < 5; w++) {
        const wy = 40 + w * 55;
        ctx.beginPath();
        for (let wx = 0; wx <= 600; wx += 24) {
          const yOff = Math.sin(wx * 0.025 + elapsed * 5 + w) * 8;
          if (wx === 0) ctx.moveTo(wx, wy + yOff);
          else ctx.lineTo(wx, wy + yOff);
        }
        ctx.stroke();
      }

      // Items (gold wave rings & red buoys)
      for (const it of s.items) {
        if (it.type === 'ring') {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(it.x, it.y, 18, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(it.x, it.y, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(it.x - 12, it.y - 3, 24, 6);
        }
      }

      // Surfer & Board
      ctx.save();
      ctx.translate(120, s.y);
      if (s.trickTimer > 0) ctx.rotate((1 - s.trickTimer / 0.65) * Math.PI * 2);
      // Wake foam
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-28, 6, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Surfboard
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(0, 6, 30, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Surfer
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-8, -22, 16, 24);
      ctx.fillStyle = '#f4ccb3';
      ctx.beginPath();
      ctx.arc(0, -28, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (s.timeLeft <= 0 && !s.ended) {
        s.ended = true;
        finishRef.current(
          s.score + 50,
          36,
          28,
          `Bạn đã cưỡi sóng đạt ${s.score + 50} điểm tại Bãi Biển Beika!`
        );
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-amber-300 font-bold">Điểm Lướt Sóng: {hud.score}</span>
        <span className="text-cyan-300 font-bold">Còn lại: {hud.timeLeft}s</span>
      </div>
      <canvas ref={canvasRef} width={600} height={280} className="w-full h-auto rounded-xl border border-slate-800 bg-sky-900" />
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onPointerDown={() => (keysRef.current.up = true)}
          onPointerUp={() => (keysRef.current.up = false)}
          onPointerLeave={() => (keysRef.current.up = false)}
          className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
        >
          ▲ Lên (W)
        </button>
        <button
          type="button"
          onClick={triggerTrick}
          className="py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          Nhào Lộn 360° (Space)
        </button>
        <button
          type="button"
          onPointerDown={() => (keysRef.current.down = true)}
          onPointerUp={() => (keysRef.current.down = false)}
          onPointerLeave={() => (keysRef.current.down = false)}
          className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
        >
          ▼ Xuống (S)
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// SPORT 3: OLYMPIC 50M SWIMMING SPRINT
// =========================================================================
const SwimmingGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  const sRef = useRef({
    playerDist: 0,
    rival1: 0,
    rival2: 0,
    speed: 0,
    lastSide: '' as '' | 'L' | 'R',
    stamina: 0,
    ended: false,
  });

  const [hud, setHud] = useState({ pct: 0, stamina: 0, nextHint: 'A hoặc D' });

  const stroke = (side: 'L' | 'R') => {
    const s = sRef.current;
    if (s.ended) return;
    if (s.lastSide !== side) {
      s.speed = Math.min(26, s.speed + 8.5);
      s.stamina = Math.min(100, s.stamina + 14);
      s.lastSide = side;
      conanAudio.playWaterSplash();
    } else {
      s.speed = Math.min(18, s.speed + 2.5);
    }
  };

  const turboKick = () => {
    const s = sRef.current;
    if (s.stamina < 40 || s.ended) return;
    s.stamina = 0;
    s.speed += 22;
    conanAudio.playWaterSplash();
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') stroke('L');
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') stroke('R');
      if (e.key === ' ') {
        e.preventDefault();
        turboKick();
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    let t = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const s = sRef.current;

      s.speed = Math.max(0, s.speed - 14 * dt);
      s.playerDist = Math.min(100, s.playerDist + s.speed * dt * 0.72);
      s.rival1 = Math.min(100, s.rival1 + 6.4 * dt);
      s.rival2 = Math.min(100, s.rival2 + 5.7 * dt);

      setHud({
        pct: Math.round(s.playerDist),
        stamina: Math.round(s.stamina),
        nextHint: s.lastSide === 'L' ? 'Quạt Phải (D)' : 'Quạt Trái (A)',
      });

      // Pool lanes
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(0, 0, 600, 260);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(0, 88, 600, 84);
      ctx.strokeStyle = '#facc15';
      ctx.setLineDash([12, 8]);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 88);
      ctx.lineTo(600, 88);
      ctx.moveTo(0, 172);
      ctx.lineTo(600, 172);
      ctx.stroke();
      ctx.setLineDash([]);

      // Finish line
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(552, 0, 10, 260);

      // Draw swimmers
      const drawSwimmer = (pct: number, y: number, color: string, label: string) => {
        const x = 42 + (pct / 100) * 510;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(x - 20, y, 16 + Math.sin(t * 14) * 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.fillRect(x - 16, y - 9, 32, 18);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(x + 16, y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(label, x - 14, y - 16);
      };

      drawSwimmer(s.rival1, 46, '#f43f5e', 'Đối thủ 1');
      drawSwimmer(s.playerDist, 130, '#2563eb', 'BẠN');
      drawSwimmer(s.rival2, 214, '#10b981', 'Đối thủ 2');

      if (!s.ended && s.playerDist >= 100) {
        s.ended = true;
        const place = 1 + (s.rival1 >= 100 ? 1 : 0) + (s.rival2 >= 100 ? 1 : 0);
        finishRef.current(
          place === 1 ? 180 : place === 2 ? 130 : 95,
          place === 1 ? 42 : place === 2 ? 28 : 20,
          30,
          `Về đích hạng ${place} đường bơi 50m Olympic Hồ Bơi Beika!`
        );
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-cyan-300 font-bold">Tiến độ: {hud.pct}% (50m)</span>
        <span className="text-amber-300 font-bold">Gợi ý: {hud.nextHint}</span>
        <span className="text-emerald-300 font-bold">Năng lượng: {hud.stamina}%</span>
      </div>
      <canvas ref={canvasRef} width={600} height={260} className="w-full h-auto rounded-xl border border-slate-800 bg-cyan-800" />
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => stroke('L')}
          className="py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer active:scale-95"
        >
          Quạt Tay Trái (A)
        </button>
        <button
          type="button"
          onClick={turboKick}
          className="py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer active:scale-95"
        >
          Bứt Tốc (Space)
        </button>
        <button
          type="button"
          onClick={() => stroke('R')}
          className="py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer active:scale-95"
        >
          Quạt Tay Phải (D)
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// SPORT 4: SOCCER PENALTY SHOOTOUT
// =========================================================================
const SoccerMatchGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  const sRef = useRef({
    shots: 0,
    goals: 0,
    goalieX: 300,
    dir: 1,
    ball: null as null | { x: number; y: number; tx: number; ty: number; t: number },
    msg: 'Chọn góc sút Trái / Giữa / Phải!',
    ended: false,
  });
  const [hud, setHud] = useState({ shots: 0, goals: 0, msg: 'Chọn góc sút Trái / Giữa / Phải!' });

  const shoot = (lane: 0 | 1 | 2) => {
    const s = sRef.current;
    if (s.ball || s.ended || s.shots >= 5) return;
    conanAudio.playToyKickBoom();
    const xs = [190, 300, 410];
    s.ball = { x: 300, y: 245, tx: xs[lane], ty: 68, t: 0 };
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === 'ArrowLeft') shoot(0);
      if (e.key === '2' || e.key === ' ') {
        e.preventDefault();
        shoot(1);
      }
      if (e.key === '3' || e.key === 'ArrowRight') shoot(2);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = sRef.current;
      s.goalieX += s.dir * 185 * dt;
      if (s.goalieX > 415) {
        s.goalieX = 415;
        s.dir = -1;
      } else if (s.goalieX < 185) {
        s.goalieX = 185;
        s.dir = 1;
      }

      if (s.ball) {
        s.ball.t += dt * 2.5;
        if (s.ball.t >= 1) {
          s.shots += 1;
          if (Math.abs(s.ball.tx - s.goalieX) > 48) {
            s.goals += 1;
            s.msg = 'VÀO! Bàn thắng tuyệt đẹp tung lưới!';
            conanAudio.playWhistle();
          } else {
            s.msg = 'Thủ môn cản phá! Thử góc sút khác nhé!';
            conanAudio.playRacketHit();
          }
          s.ball = null;
          setHud({ shots: s.shots, goals: s.goals, msg: s.msg });
          if (s.shots >= 5 && !s.ended) {
            s.ended = true;
            finishRef.current(
              s.goals * 40 + 30,
              22 + s.goals * 7,
              25,
              `Ghi ${s.goals}/5 bàn thắng tại Sân Bóng Đá Beika!`
            );
            return;
          }
        }
      }

      ctx.fillStyle = '#065f46';
      ctx.fillRect(0, 0, 600, 280);
      ctx.fillStyle = '#047857';
      for (let i = 0; i < 6; i++) {
        if (i % 2 === 0) ctx.fillRect(i * 100, 0, 100, 280);
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.strokeRect(145, 24, 310, 74);

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(s.goalieX - 24, 58, 48, 36);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(s.goalieX - 14, 66, 28, 10);

      const bx = s.ball ? s.ball.x + (s.ball.tx - s.ball.x) * s.ball.t : 300;
      const by = s.ball
        ? s.ball.y + (s.ball.ty - s.ball.y) * s.ball.t - Math.sin(s.ball.t * Math.PI) * 34
        : 242;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx, by, s.ball ? 18 - s.ball.t * 6 : 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.stroke();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-emerald-300 font-bold">Bàn: {hud.goals}/5 (Lượt {hud.shots}/5)</span>
        <span className="text-amber-300">{hud.msg}</span>
      </div>
      <canvas ref={canvasRef} width={600} height={280} className="w-full h-auto rounded-xl border border-slate-800 bg-emerald-950" />
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => shoot(0)} className="py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer">
          Góc Trái (1)
        </button>
        <button type="button" onClick={() => shoot(1)} className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer">
          Giữa (Space)
        </button>
        <button type="button" onClick={() => shoot(2)} className="py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer">
          Góc Phải (3)
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// SPORT 5: HANDBALL / DODGEBALL ARENA
// =========================================================================
const DodgeballGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const keysRef = useRef({ left: false, right: false });

  const sRef = useRef({
    px: 300,
    hp: 3,
    hits: 0,
    targets: [
      { x: 110, y: 62, alive: true, vx: 60 },
      { x: 205, y: 82, alive: true, vx: -70 },
      { x: 300, y: 58, alive: true, vx: 80 },
      { x: 395, y: 82, alive: true, vx: -65 },
      { x: 490, y: 62, alive: true, vx: 75 },
    ],
    shots: [] as Array<{ x: number; y: number; vy: number; friendly: boolean }>,
    enemyTimer: 1.2,
    ended: false,
  });
  const [hud, setHud] = useState({ hp: 3, hits: 0 });

  const throwBall = () => {
    const s = sRef.current;
    if (s.ended || s.shots.filter((b) => b.friendly).length >= 2) return;
    s.shots.push({ x: s.px, y: 238, vy: -360, friendly: true });
    conanAudio.playRacketHit();
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keysRef.current.left = true;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keysRef.current.right = true;
      if (e.key === ' ') {
        e.preventDefault();
        throwBall();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keysRef.current.left = false;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = sRef.current;

      if (keysRef.current.left) s.px -= 280 * dt;
      if (keysRef.current.right) s.px += 280 * dt;
      s.px = Math.max(48, Math.min(552, s.px));

      for (const tg of s.targets) {
        if (!tg.alive) continue;
        tg.x += tg.vx * dt;
        if (tg.x < 56 || tg.x > 544) tg.vx = -tg.vx;
      }

      s.enemyTimer -= dt;
      if (s.enemyTimer <= 0) {
        const aliveList = s.targets.filter((t) => t.alive);
        if (aliveList.length > 0) {
          const shooter = aliveList[Math.floor(Math.random() * aliveList.length)];
          s.shots.push({ x: shooter.x, y: shooter.y + 18, vy: 225, friendly: false });
        }
        s.enemyTimer = 1.05;
      }

      const nextShots: typeof s.shots = [];
      for (const b of s.shots) {
        b.y += b.vy * dt;
        let remove = b.y < 10 || b.y > 280;
        if (b.friendly && !remove) {
          for (const tg of s.targets) {
            if (tg.alive && Math.hypot(b.x - tg.x, b.y - tg.y) < 24) {
              tg.alive = false;
              remove = true;
              s.hits += 1;
              conanAudio.playClueFound();
              setHud({ hp: s.hp, hits: s.hits });
              break;
            }
          }
        } else if (!b.friendly && !remove) {
          if (Math.hypot(b.x - s.px, b.y - 246) < 22) {
            s.hp -= 1;
            remove = true;
            conanAudio.playToySqueak();
            setHud({ hp: s.hp, hits: s.hits });
          }
        }
        if (!remove) nextShots.push(b);
      }
      s.shots = nextShots;

      // Render court
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(0, 0, 600, 280);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 134, 600, 12);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 16, 564, 248);

      // Rival targets
      for (const tg of s.targets) {
        if (!tg.alive) continue;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(tg.x, tg.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Balls
      for (const b of s.shots) {
        ctx.fillStyle = b.friendly ? '#facc15' : '#ef4444';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Player
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(s.px - 18, 232, 36, 26);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.px - 12, 238, 24, 6);

      if (!s.ended && (s.hits >= 5 || s.hp <= 0)) {
        s.ended = true;
        const won = s.hits >= 5;
        finishRef.current(
          s.hits * 35 + s.hp * 20,
          won ? 38 : 20,
          won ? 28 : 15,
          won
            ? `Chiến thắng! Đã ném trúng cả 5 mục tiêu tại Sân Bóng Ném Beika!`
            : `Đã ném trúng ${s.hits}/5 mục tiêu. Thử lại để hạ toàn bộ đội bạn!`
        );
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-amber-300 font-bold">Mục tiêu hạ: {hud.hits}/5</span>
        <span className="text-rose-300 font-bold">Lượt né còn: {hud.hp}/3</span>
      </div>
      <canvas
        ref={canvasRef}
        width={600}
        height={280}
        onClick={throwBall}
        className="w-full h-auto rounded-xl border border-slate-800 bg-orange-950 cursor-pointer"
      />
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onPointerDown={() => (keysRef.current.left = true)}
          onPointerUp={() => (keysRef.current.left = false)}
          onPointerLeave={() => (keysRef.current.left = false)}
          className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
        >
          ◀ Né Trái (A)
        </button>
        <button
          type="button"
          onClick={throwBall}
          className="py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          Ném Bóng (Space)
        </button>
        <button
          type="button"
          onPointerDown={() => (keysRef.current.right = true)}
          onPointerUp={() => (keysRef.current.right = false)}
          onPointerLeave={() => (keysRef.current.right = false)}
          className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
        >
          Né Phải (D) ▶
        </button>
      </div>
    </div>
  );
};
