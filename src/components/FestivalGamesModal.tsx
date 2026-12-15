import React, { useEffect, useRef, useState } from 'react';
import {
  Coins,
  Fish,
  Flame,
  IceCreamCone,
  Play,
  RotateCcw,
  Target,
  Trophy,
  X,
  BatteryCharging,
} from 'lucide-react';
import { conanAudio } from '../audio/conanSoundEngine';
import { conanVoice } from '../audio/voiceEngine';

export type FestivalStallGameId =
  | 'GOLDFISH'
  | 'TAKOYAKI'
  | 'KAKIGORI'
  | 'WANAGE';

interface FestivalGamesModalProps {
  initialGame: FestivalStallGameId;
  onClose: () => void;
  onReward: (coinsGain: number, energyGain: number, label: string) => void;
}

type GamePhase = 'TITLE' | 'PLAYING' | 'SUMMARY';

interface FishEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  kind: 'COMMON' | 'TANCHO' | 'KOI_GOLD';
  value: number;
  weight: number;
  label: string;
  bodyColor: string;
  tailPhase: number;
  caught: boolean;
}

interface WaterRipple {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

const STALL_META: Record<
  FestivalStallGameId,
  {
    title: string;
    subtitle: string;
    rules: string;
    accentText: string;
  }
> = {
  GOLDFISH: {
    title: 'Sạp Vớt Cá Vàng Kingyo-Sukui',
    subtitle: 'Tự điều khiển vợt giấy vớt cá trong bể nước',
    rules:
      'Di chuột hoặc chạm để điều khiển vợt giấy (Poi) dưới nước. Đưa vòng vợt tới dưới thân cá rồi NHẤP CHUỘT (hoặc chạm / bấm Space) để nhấc vợt lên bát. Di chuyển nhẹ nhàng để giấy không bị rách!',
    accentText: 'text-amber-300',
  },
  TAKOYAKI: {
    title: 'Sạp Nướng Takoyaki Bạch Tuộc',
    subtitle: 'Lật bánh đúng độ chín vàng giòn',
    rules:
      'Bấm vào từng viên Takoyaki trên chảo gang khi chuyển sang màu Vàng Giòn (60%–88%) để lật đều hai mặt và gắp ra đĩa. Lật sớm sẽ còn sống, để quá lâu bánh sẽ bị cháy!',
    accentText: 'text-rose-300',
  },
  KAKIGORI: {
    title: 'Sạp Đá Bào Kakigori Mùa Hè',
    subtitle: 'Bào đá & pha siro đúng đơn hàng lễ hội',
    rules:
      'Giữ hoặc bấm nút "Quay Bào Đá" cho tới khi ly đầy 100%, sau đó bấm đúng 2 vị siro mà thực khách yêu cầu để hoàn thành ly đá bào mát lạnh.',
    accentText: 'text-cyan-300',
  },
  WANAGE: {
    title: 'Sạp Mặt Nạ & Ném Vòng Wanage',
    subtitle: 'Căn hướng & lực ném vòng trúng cọc quà',
    rules:
      'Di chuyển chuột ngang để chỉnh hướng ném vòng tre, sau đó NHẤN GIỮ để nạp lực và THẢ RA để ném vòng vào các cọc giải thưởng phía trước. Bạn có 6 vòng tre mỗi lượt!',
    accentText: 'text-violet-300',
  },
};

export const FestivalGamesModal: React.FC<FestivalGamesModalProps> = ({
  initialGame,
  onClose,
  onReward,
}) => {
  const [activeGame, setActiveGame] = useState<FestivalStallGameId>(initialGame);
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [summaryData, setSummaryData] = useState<{
    score: number;
    coins: number;
    energy: number;
    detail: string;
  } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSelectGameTab = (gameId: FestivalStallGameId) => {
    setActiveGame(gameId);
    setPhase('TITLE');
    setSummaryData(null);
  };

  const handleFinishGame = (
    score: number,
    coins: number,
    energy: number,
    detail: string
  ) => {
    setSummaryData({ score, coins, energy, detail });
    setPhase('SUMMARY');
    if (coins > 0 || energy > 0) {
      onReward(coins, energy, STALL_META[activeGame].title);
      conanAudio.playEpiphany();
      conanVoice.speak(
        'CONAN',
        coins >= 40
          ? 'Tuyệt đỉnh! Phá kỷ lục sạp trò chơi lễ hội rồi!'
          : 'Khá lắm! Thưởng thức không khí lễ hội thật vui!'
      );
    } else {
      conanAudio.playDramaticShock();
    }
  };

  const meta = STALL_META[activeGame];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              {meta.title}
            </h2>
            <p className="text-xs text-slate-400 truncate">{meta.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer shrink-0"
            aria-label="Đóng trò chơi lễ hội"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stall Switcher Tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-950/70 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'GOLDFISH', label: 'Vớt Cá Vàng', Icon: Fish },
              { id: 'TAKOYAKI', label: 'Nướng Takoyaki', Icon: Flame },
              { id: 'KAKIGORI', label: 'Bào Đá Siro', Icon: IceCreamCone },
              { id: 'WANAGE', label: 'Ném Vòng Quà', Icon: Target },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeGame === id;
            return (
              <button
                key={id}
                onClick={() => handleSelectGameTab(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-6">
          {phase === 'TITLE' && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="space-y-2">
                <div className={`text-xs font-semibold ${meta.accentText}`}>
                  Luật chơi sạp lễ hội
                </div>
                <h3 className="text-xl font-bold text-white">{meta.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{meta.rules}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800 text-xs text-slate-400">
                <span>Phần thưởng: Xu Conan & Thể lực thám tử</span>
                <button
                  onClick={() => {
                    conanAudio.playClueFound();
                    setPhase('PLAYING');
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  <span>Bắt Đầu Chơi</span>
                </button>
              </div>
            </div>
          )}

          {phase === 'PLAYING' && activeGame === 'GOLDFISH' && (
            <GoldfishScoopGame onFinish={handleFinishGame} />
          )}

          {phase === 'PLAYING' && activeGame === 'TAKOYAKI' && (
            <TakoyakiGrillGame onFinish={handleFinishGame} />
          )}

          {phase === 'PLAYING' && activeGame === 'KAKIGORI' && (
            <KakigoriShaveGame onFinish={handleFinishGame} />
          )}

          {phase === 'PLAYING' && activeGame === 'WANAGE' && (
            <WanageRingTossGame onFinish={handleFinishGame} />
          )}

          {phase === 'SUMMARY' && summaryData && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40">
                  <Trophy className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Kết Quả Lượt Chơi</h3>
                  <p className="text-xs text-slate-400">{summaryData.detail}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Điểm số</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
                    {summaryData.score}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400 flex items-center justify-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    <span>Xu thưởng</span>
                  </div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-300 mt-0.5">
                    +{summaryData.coins}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400 flex items-center justify-center gap-1">
                    <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Thể lực</span>
                  </div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-300 mt-0.5">
                    +{summaryData.energy}%
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  onClick={() => {
                    setSummaryData(null);
                    setPhase('PLAYING');
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chơi Lại</span>
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer whitespace-nowrap"
                >
                  Quay Lại Lễ Hội
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 1. INTERACTIVE GOLDFISH SCOOPING (KINGYO-SUKUI) - CANVAS MINI-GAME
// ============================================================================
const GoldfishScoopGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    paperHp: 100,
    caughtCount: 0,
    coinsEarned: 0,
    timeLeft: 40,
    statusText: 'Di vợt dưới thân cá rồi bấm để vớt lên bát!',
  });

  const stateRef = useRef({
    poiX: 320,
    poiY: 190,
    prevPoiX: 320,
    prevPoiY: 190,
    paperHp: 100,
    scoopAnim: 0, // > 0 when lifting the net!
    scoopCooldown: 0,
    timeLeft: 40,
    caughtCount: 0,
    coinsEarned: 0,
    finished: false,
    fishes: [] as FishEntity[],
    ripples: [] as WaterRipple[],
    caughtFishPreview: [] as Array<{ color: string; r: number }>,
  });

  const triggerScoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const W = 640;
    const H = 360;
    const fishPalette: Array<{
      kind: FishEntity['kind'];
      value: number;
      weight: number;
      r: number;
      speed: number;
      color: string;
      label: string;
    }> = [
      { kind: 'COMMON', value: 10, weight: 14, r: 13, speed: 68, color: '#f97316', label: 'Cá Vàng Cam' },
      { kind: 'COMMON', value: 10, weight: 14, r: 12, speed: 74, color: '#ef4444', label: 'Cá Vàng Đỏ' },
      { kind: 'TANCHO', value: 20, weight: 22, r: 15, speed: 92, color: '#f8fafc', label: 'Cá Tancho Đốm Đỏ' },
      { kind: 'KOI_GOLD', value: 35, weight: 30, r: 18, speed: 112, color: '#facc15', label: 'Cá Vàng Hoàng Kim' },
    ];

    const spawnFish = (id: number): FishEntity => {
      const idx = id % 7 === 0 ? 3 : id % 3 === 0 ? 2 : id % 2;
      const spec = fishPalette[idx];
      const ang = Math.random() * Math.PI * 2;
      return {
        id,
        x: 70 + Math.random() * (W - 140),
        y: 60 + Math.random() * (H - 120),
        vx: Math.cos(ang) * spec.speed,
        vy: Math.sin(ang) * spec.speed,
        radius: spec.r,
        speed: spec.speed,
        kind: spec.kind,
        value: spec.value,
        weight: spec.weight,
        label: spec.label,
        bodyColor: spec.color,
        tailPhase: Math.random() * Math.PI * 2,
        caught: false,
      };
    };

    const st = stateRef.current;
    st.fishes = Array.from({ length: 12 }, (_, i) => spawnFish(i + 1));

    const finishNow = (reason: string) => {
      if (st.finished) return;
      st.finished = true;
      onFinish(
        st.caughtCount,
        st.coinsEarned,
        Math.min(20, st.caughtCount * 3),
        reason
      );
    };

    const doScoop = () => {
      if (st.finished || st.scoopCooldown > 0 || st.paperHp <= 0) return;
      st.scoopAnim = 0.34;
      st.scoopCooldown = 0.42;
      st.ripples.push({ x: st.poiX, y: st.poiY, r: 10, alpha: 0.9 });

      const netRadius = 31;
      let scoopedAny = false;
      let tearCost = 8; // Base water resistance when lifting

      for (const f of st.fishes) {
        if (f.caught) continue;
        const d = Math.hypot(f.x - st.poiX, f.y - st.poiY);
        if (d <= netRadius) {
          scoopedAny = true;
          tearCost += f.weight;
          if (st.paperHp - tearCost >= -4) {
            f.caught = true;
            st.caughtCount += 1;
            st.coinsEarned += f.value;
            st.caughtFishPreview.push({ color: f.bodyColor, r: f.radius * 0.65 });
          }
        }
      }

      st.paperHp = Math.max(0, st.paperHp - tearCost);

      if (st.paperHp <= 0) {
        conanAudio.playDramaticShock();
        setHud({
          paperHp: 0,
          caughtCount: st.caughtCount,
          coinsEarned: st.coinsEarned,
          timeLeft: Math.ceil(st.timeLeft),
          statusText: 'Ôi! Vợt giấy bị rách rồi!',
        });
        window.setTimeout(() => {
          finishNow(
            `Vợt giấy bị rách! Bạn đã tự vớt được ${st.caughtCount} chú cá vàng vào bát.`
          );
        }, 450);
        return;
      }

      if (scoopedAny) {
        conanAudio.playEpiphany();
        // Respawn replacement fish so the basin stays lively
        const activeCount = st.fishes.filter((f) => !f.caught).length;
        if (activeCount < 9) {
          st.fishes.push(spawnFish(Date.now() % 10000 + activeCount));
        }
        setHud((prev) => ({
          ...prev,
          paperHp: Math.round(st.paperHp),
          caughtCount: st.caughtCount,
          coinsEarned: st.coinsEarned,
          statusText: `Tuyệt! Vớt trúng cá vào bát (Tổng ${st.caughtCount} con)!`,
        }));
      } else {
        conanAudio.playClueFound();
        setHud((prev) => ({
          ...prev,
          paperHp: Math.round(st.paperHp),
          statusText: 'Hụt rồi! Chờ cá bơi vào giữa vòng vợt hãy bấm vớt.',
        }));
      }
    };

    triggerScoopRef.current = doScoop;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        doScoop();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (st.finished) return;

      st.timeLeft = Math.max(0, st.timeLeft - dt);
      if (st.scoopAnim > 0) st.scoopAnim = Math.max(0, st.scoopAnim - dt);
      if (st.scoopCooldown > 0) st.scoopCooldown = Math.max(0, st.scoopCooldown - dt);

      // Fast sweeping underwater damages paper gently
      const moveDist = Math.hypot(st.poiX - st.prevPoiX, st.poiY - st.prevPoiY);
      st.prevPoiX = st.poiX;
      st.prevPoiY = st.poiY;
      if (moveDist > 12) {
        st.paperHp = Math.max(1, st.paperHp - (moveDist - 12) * 0.045);
      }

      // Move fishes & evade fast scoop
      for (const f of st.fishes) {
        if (f.caught) continue;
        f.tailPhase += dt * (f.speed * 0.14);

        const dx = f.x - st.poiX;
        const dy = f.y - st.poiY;
        const dist = Math.hypot(dx, dy);
        if (dist < 62 && dist > 1) {
          // Gentle dart away when scoop approaches
          const flee = (62 - dist) * 2.2;
          f.vx += (dx / dist) * flee * dt;
          f.vy += (dy / dist) * flee * dt;
        }

        // Wander jitter
        f.vx += (Math.random() - 0.5) * 90 * dt;
        f.vy += (Math.random() - 0.5) * 90 * dt;

        // Normalize toward target swim speed
        const curSpd = Math.hypot(f.vx, f.vy) || 1;
        const capSpd = dist < 50 ? f.speed * 1.45 : f.speed;
        const newSpd = curSpd + (capSpd - curSpd) * Math.min(1, dt * 4);
        f.vx = (f.vx / curSpd) * newSpd;
        f.vy = (f.vy / curSpd) * newSpd;

        f.x += f.vx * dt;
        f.y += f.vy * dt;

        if (f.x < 32) {
          f.x = 32;
          f.vx = Math.abs(f.vx);
        } else if (f.x > W - 32) {
          f.x = W - 32;
          f.vx = -Math.abs(f.vx);
        }
        if (f.y < 32) {
          f.y = 32;
          f.vy = Math.abs(f.vy);
        } else if (f.y > H - 32) {
          f.y = H - 32;
          f.vy = -Math.abs(f.vy);
        }
      }

      // Update ripples
      for (let i = st.ripples.length - 1; i >= 0; i--) {
        st.ripples[i].r += 75 * dt;
        st.ripples[i].alpha -= 1.35 * dt;
        if (st.ripples[i].alpha <= 0) st.ripples.splice(i, 1);
      }

      if (st.timeLeft <= 0) {
        finishNow(
          `Hết giờ lễ hội! Bạn đã tự vớt được ${st.caughtCount} chú cá vàng!`
        );
        return;
      }

      // Render Wooden Basin + Water + Goldfish + Poi Scoop
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        // Wooden frame rim
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(0, 0, W, H);

        // Clear cyan matsuri water
        const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, 380);
        grad.addColorStop(0, '#0ea5e9');
        grad.addColorStop(0.65, '#0369a1');
        grad.addColorStop(1, '#0c4a6e');
        ctx.fillStyle = grad;
        ctx.fillRect(14, 14, W - 28, H - 28);

        // Subtle stone bottom pebbles
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        for (let p = 0; p < 14; p++) {
          ctx.beginPath();
          ctx.arc(46 + ((p * 97) % (W - 92)), 42 + ((p * 61) % (H - 84)), 7 + (p % 4) * 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Water ripples
        for (const rp of st.ripples) {
          ctx.strokeStyle = `rgba(224, 242, 254, ${rp.alpha})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Draw Fishes
        for (const f of st.fishes) {
          if (f.caught) continue;
          const ang = Math.atan2(f.vy, f.vx);
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(ang);

          // Tail fin waving
          const sway = Math.sin(f.tailPhase) * 5;
          ctx.fillStyle = f.kind === 'TANCHO' ? '#fb7185' : f.bodyColor;
          ctx.beginPath();
          ctx.moveTo(-f.radius * 0.7, 0);
          ctx.lineTo(-f.radius * 1.55, -8 + sway);
          ctx.lineTo(-f.radius * 1.55, 8 + sway);
          ctx.closePath();
          ctx.fill();

          // Body oval
          ctx.fillStyle = f.bodyColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, f.radius, f.radius * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();

          // Tancho red crown spot or Koi pattern
          if (f.kind === 'TANCHO') {
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(f.radius * 0.35, 0, f.radius * 0.26, 0, Math.PI * 2);
            ctx.fill();
          } else if (f.kind === 'KOI_GOLD') {
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Eyes
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(f.radius * 0.55, -f.radius * 0.22, 2.1, 0, Math.PI * 2);
          ctx.arc(f.radius * 0.55, f.radius * 0.22, 2.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }

        // Draw Player Paper Scoop (Poi)
        const liftScale = 1 + Math.sin((st.scoopAnim / 0.34) * Math.PI) * 0.22;
        ctx.save();
        ctx.translate(st.poiX, st.poiY);
        ctx.scale(liftScale, liftScale);

        // Handle
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-4, 28, 8, 34);

        // Paper mesh inside ring
        ctx.fillStyle = `rgba(255, 255, 255, ${0.28 + (st.paperHp / 100) * 0.52})`;
        ctx.beginPath();
        ctx.arc(0, 0, 29, 0, Math.PI * 2);
        ctx.fill();

        // Outer hoop
        ctx.strokeStyle = st.paperHp > 35 ? '#f43f5e' : '#fbbf24';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Wooden Bowl on bottom-right corner showing caught fish
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(W - 48, H - 46, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(W - 48, H - 46, 26, 0, Math.PI * 2);
        ctx.fill();
        st.caughtFishPreview.slice(-5).forEach((cf, idx) => {
          ctx.fillStyle = cf.color;
          const a = idx * 1.2;
          ctx.beginPath();
          ctx.arc(W - 48 + Math.cos(a) * 10, H - 46 + Math.sin(a) * 10, 4.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      hudTimer += dt;
      if (hudTimer >= 0.12) {
        hudTimer = 0;
        setHud((prev) => ({
          ...prev,
          paperHp: Math.round(st.paperHp),
          caughtCount: st.caughtCount,
          coinsEarned: st.coinsEarned,
          timeLeft: Math.ceil(st.timeLeft),
        }));
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onFinish]);

  const updatePointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    stateRef.current.poiX = Math.max(
      34,
      Math.min(canvas.width - 34, (e.clientX - rect.left) * scaleX)
    );
    stateRef.current.poiY = Math.max(
      34,
      Math.min(canvas.height - 34, (e.clientY - rect.top) * scaleY)
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs">
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span className="text-amber-300 font-bold">Đã vớt: {hud.caughtCount} con</span>
          <span className="text-emerald-300 font-bold">+{hud.coinsEarned} Xu</span>
          <span
            className={`font-bold ${
              hud.paperHp > 40 ? 'text-cyan-300' : 'text-red-400'
            }`}
          >
            Độ bền vợt: {hud.paperHp}%
          </span>
        </div>
        <div className="font-mono tabular-nums font-bold text-white">
          Còn {hud.timeLeft}s
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        onPointerMove={updatePointerPos}
        onPointerDown={(e) => {
          updatePointerPos(e);
          triggerScoopRef.current();
        }}
        className="w-full h-auto rounded-xl border border-slate-700 cursor-crosshair touch-none block bg-sky-950"
      />

      <div className="flex items-center justify-between gap-3 text-xs text-slate-300">
        <span>{hud.statusText}</span>
        <button
          onClick={() => triggerScoopRef.current()}
          className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
        >
          Nhấc Vợt Vớt Cá (Space)
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 2. TAKOYAKI GRILL GAME - FLIP GOLDEN BALLS AT THE RIGHT TIME
// ============================================================================
interface TakoyakiSlot {
  id: number;
  progress: number; // 0..110 (60..88 is golden sweet spot)
  rate: number;
  flippedOnce: boolean;
  state: 'COOKING' | 'BURNT';
}

const TakoyakiGrillGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const [slots, setSlots] = useState<TakoyakiSlot[]>(() =>
    Array.from({ length: 6 }, (_, i) => ({
      id: i,
      progress: (i * 14) % 45,
      rate: 16 + (i % 3) * 4,
      flippedOnce: false,
      state: 'COOKING',
    }))
  );
  const [served, setServed] = useState(0);
  const [burntCount, setBurntCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(28);
  const [feedback, setFeedback] = useState(
    'Chờ viên bánh lên màu Vàng Giòn (60%–88%) rồi bấm vào để lật & gắp ra đĩa!'
  );
  const doneRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (!doneRef.current) {
            doneRef.current = true;
            const finalCoins = Math.max(10, served * 6);
            const finalEnergy = Math.min(28, 10 + served * 2);
            onFinish(
              served,
              finalCoins,
              finalEnergy,
              `Đã nướng chuẩn vị ${served} viên Takoyaki vàng giòn (${burntCount} viên cháy).`
            );
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [served, burntCount, onFinish]);

  useEffect(() => {
    const tick = window.setInterval(() => {
      setSlots((prev) =>
        prev.map((s) => {
          const nextProg = s.progress + s.rate * 0.1;
          if (nextProg >= 100) {
            // Reset slot after brief burnt flash
            if (nextProg >= 112) {
              setBurntCount((b) => b + 1);
              return {
                ...s,
                progress: 0,
                rate: 17 + Math.floor(Math.random() * 7),
                flippedOnce: false,
                state: 'COOKING',
              };
            }
            return { ...s, progress: nextProg, state: 'BURNT' };
          }
          return { ...s, progress: nextProg, state: 'COOKING' };
        })
      );
    }, 100);
    return () => clearInterval(tick);
  }, []);

  const handleTapSlot = (id: number) => {
    const target = slots.find((s) => s.id === id);
    if (!target) return;

    if (target.progress >= 60 && target.progress <= 90) {
      conanAudio.playEpiphany();
      setServed((c) => c + 1);
      setFeedback('Chuẩn vị! Viên Takoyaki vàng giòn thơm phức đã lên đĩa!');
      setSlots((prev) =>
        prev.map((s) =>
          s.id === id
            ? { ...s, progress: 0, rate: 17 + Math.floor(Math.random() * 8), state: 'COOKING' }
            : s
        )
      );
    } else if (target.progress < 60) {
      conanAudio.playClueFound();
      setFeedback('Bánh còn hơi non, chờ vàng thêm chút nữa nhé!');
    } else {
      conanAudio.playDramaticShock();
      setBurntCount((b) => b + 1);
      setFeedback('Ối, viên này bị khét rồi! Đổ mẻ bột mới!');
      setSlots((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, progress: 0, state: 'COOKING' } : s
        )
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-4">
          <span className="text-amber-300 font-bold">Đã phục vụ: {served} viên</span>
          <span className="text-rose-400">Cháy: {burntCount}</span>
        </div>
        <span className="text-white font-bold">Còn {timeLeft}s</span>
      </div>

      <div className="grid grid-cols-3 gap-4 p-5 bg-slate-950 border border-slate-800 rounded-xl">
        {slots.map((s) => {
          const isGolden = s.progress >= 60 && s.progress <= 90;
          const isBurnt = s.progress > 90;
          const bgClass = isBurnt
            ? 'bg-stone-900 border-red-500 text-red-300'
            : isGolden
              ? 'bg-amber-500 border-yellow-200 text-slate-950 shadow-lg scale-[1.03]'
              : 'bg-amber-100/20 border-amber-700/50 text-amber-100';

          return (
            <button
              key={s.id}
              onClick={() => handleTapSlot(s.id)}
              className={`h-28 rounded-full border-2 flex flex-col items-center justify-center gap-1 transition-transform cursor-pointer active:scale-95 ${bgClass}`}
            >
              <span className="text-sm font-bold">
                {isBurnt ? 'Bị cháy!' : isGolden ? 'Lật & Gắp!' : 'Đang nướng'}
              </span>
              <span className="text-xs font-mono tabular-nums font-semibold">
                {Math.min(100, Math.round(s.progress))}%
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-slate-300">{feedback}</p>
    </div>
  );
};

// ============================================================================
// 3. KAKIGORI SHAVED ICE GAME - SHAVE ICE & ADD MATCHING SYRUPS
// ============================================================================
const SYRUPS = [
  { id: 'STRAWBERRY', label: 'Siro Dâu Tây', color: 'bg-rose-600 hover:bg-rose-500' },
  { id: 'MATCHA', label: 'Matcha Uji', color: 'bg-emerald-600 hover:bg-emerald-500' },
  { id: 'BLUE_HAWAII', label: 'Biển Xanh', color: 'bg-sky-600 hover:bg-sky-500' },
  { id: 'MILK', label: 'Sữa Đặc', color: 'bg-amber-200 hover:bg-amber-100 text-slate-950' },
] as const;

const KakigoriShaveGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const [orderIdx, setOrderIdx] = useState(0);
  const [icePct, setIcePct] = useState(0);
  const [pickedSyrups, setPickedSyrups] = useState<string[]>([]);
  const [cupsDone, setCupsDone] = useState(0);
  const [timeLeft, setTimeLeft] = useState(32);
  const [statusMsg, setStatusMsg] = useState('Bấm liên tục "Quay Bào Đá" cho đầy 100% ly!');
  const doneRef = useRef(false);

  const orders = [
    { customer: 'Genta', need: ['STRAWBERRY', 'MILK'] },
    { customer: 'Ayumi', need: ['BLUE_HAWAII', 'MILK'] },
    { customer: 'Mitsuhiko', need: ['MATCHA', 'MILK'] },
    { customer: 'Ran', need: ['STRAWBERRY', 'MATCHA'] },
  ];
  const currentOrder = orders[orderIdx % orders.length];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (!doneRef.current) {
            doneRef.current = true;
            onFinish(
              cupsDone,
              Math.max(10, cupsDone * 12),
              Math.min(25, 10 + cupsDone * 4),
              `Hoàn thành ${cupsDone} ly đá bào Kakigori đúng vị cho khách lễ hội.`
            );
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cupsDone, onFinish]);

  const handleShave = () => {
    if (icePct >= 100) return;
    conanAudio.playClueFound();
    const next = Math.min(100, icePct + 25);
    setIcePct(next);
    if (next >= 100) {
      setStatusMsg('Ly đã đầy đá tuyết! Hãy rưới đúng 2 vị siro bên dưới.');
    }
  };

  const handlePickSyrup = (id: string) => {
    if (icePct < 100) {
      setStatusMsg('Hãy quay bào đá cho đầy 100% ly trước khi rưới siro!');
      return;
    }
    if (pickedSyrups.includes(id)) return;
    const nextPicked = [...pickedSyrups, id];
    setPickedSyrups(nextPicked);

    if (nextPicked.length === 2) {
      const correct = currentOrder.need.every((req) => nextPicked.includes(req));
      if (correct) {
        conanAudio.playEpiphany();
        setCupsDone((c) => c + 1);
        setStatusMsg(`${currentOrder.customer} khen ngon tuyệt! Đơn tiếp theo!`);
      } else {
        conanAudio.playDramaticShock();
        setStatusMsg('Nhầm vị siro rồi, làm lại ly mới cho khách tiếp theo nhé!');
      }
      setOrderIdx((idx) => idx + 1);
      setIcePct(0);
      setPickedSyrups([]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-mono tabular-nums">
        <span className="text-cyan-300 font-bold">Đã giao: {cupsDone} ly Kakigori</span>
        <span className="text-white font-bold">Còn {timeLeft}s</span>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-white">
            Đơn của {currentOrder.customer}:{' '}
            <span className="text-amber-300">
              {currentOrder.need
                .map((id) => SYRUPS.find((s) => s.id === id)?.label)
                .join(' + ')}
            </span>
          </div>
          <div className="text-xs font-mono tabular-nums text-cyan-300 font-bold">
            Đá tuyết trong ly: {icePct}%
          </div>
        </div>

        <div className="w-full h-4 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
          <div
            className="h-full bg-cyan-400 transition-all duration-150"
            style={{ width: `${icePct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            onClick={handleShave}
            disabled={icePct >= 100}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer active:scale-95 whitespace-nowrap ${
              icePct < 100
                ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {icePct < 100 ? 'Quay Bào Đá (+25%)' : 'Đã Đầy Đá'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {SYRUPS.map((sy) => {
              const selected = pickedSyrups.includes(sy.id);
              return (
                <button
                  key={sy.id}
                  onClick={() => handlePickSyrup(sy.id)}
                  disabled={icePct < 100 || selected}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                    icePct < 100
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : selected
                        ? 'bg-emerald-700 text-white ring-2 ring-white'
                        : `${sy.color} text-white`
                  }`}
                >
                  {sy.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-300">{statusMsg}</p>
    </div>
  );
};

// ============================================================================
// 4. WANAGE RING TOSS GAME - AIM & HOLD POWER TO THROW RINGS ONTO PRIZE PEGS
// ============================================================================
const WanageRingTossGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    ringsLeft: 6,
    score: 0,
    powerPct: 0,
    statusMsg: 'Di ngang chỉnh hướng · Nhấn giữ để nạp lực rồi thả ra ném vòng!',
  });

  const stRef = useRef({
    aimX: 320,
    charging: false,
    power: 0,
    powerDir: 1,
    ringsLeft: 6,
    score: 0,
    finished: false,
    flyingRing: null as null | {
      startX: number;
      startY: number;
      targetX: number;
      targetY: number;
      t: number;
    },
    pegs: [
      { id: 1, x: 160, y: 185, label: 'Mặt Nạ Cáo', pts: 15, color: '#f43f5e', hit: false },
      { id: 2, x: 320, y: 185, label: 'Kẹo Táo', pts: 10, color: '#fb923c', hit: false },
      { id: 3, x: 480, y: 185, label: 'Mặt Nạ Cáo', pts: 15, color: '#f43f5e', hit: false },
      { id: 4, x: 220, y: 105, label: 'Cúp Siêu Xe', pts: 25, color: '#38bdf8', hit: false },
      { id: 5, x: 420, y: 105, label: 'Đèn Lồng Vàng', pts: 30, color: '#facc15', hit: false },
    ],
  });

  useEffect(() => {
    const W = 640;
    const H = 340;
    const st = stRef.current;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (st.finished) return;

      if (st.charging) {
        st.power += st.powerDir * 95 * dt;
        if (st.power >= 100) {
          st.power = 100;
          st.powerDir = -1;
        } else if (st.power <= 10) {
          st.power = 10;
          st.powerDir = 1;
        }
      }

      if (st.flyingRing) {
        st.flyingRing.t += dt * 2.1;
        if (st.flyingRing.t >= 1) {
          const rx = st.flyingRing.targetX;
          const ry = st.flyingRing.targetY;
          st.flyingRing = null;

          let landedPeg = null;
          for (const p of st.pegs) {
            if (!p.hit && Math.hypot(p.x - rx, p.y - ry) <= 32) {
              landedPeg = p;
              break;
            }
          }

          if (landedPeg) {
            landedPeg.hit = true;
            st.score += landedPeg.pts;
            conanAudio.playEpiphany();
            setHud({
              ringsLeft: st.ringsLeft,
              score: st.score,
              powerPct: 0,
              statusMsg: `Trúng cọc "${landedPeg.label}" (+${landedPeg.pts} Xu)!`,
            });
          } else {
            conanAudio.playClueFound();
            setHud({
              ringsLeft: st.ringsLeft,
              score: st.score,
              powerPct: 0,
              statusMsg: 'Trượt nhẹ rồi! Chỉnh lại lực ném nhé!',
            });
          }

          if (st.ringsLeft <= 0 || st.pegs.every((p) => p.hit)) {
            st.finished = true;
            window.setTimeout(() => {
              onFinish(
                st.score,
                Math.max(10, st.score),
                12,
                `Ném vòng trúng giải thưởng trị giá ${st.score} Xu Conan tại Sạp Mặt Nạ!`
              );
            }, 420);
            return;
          }
        }
      }

      // Render Wooden Wanage Booth
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#291d16';
        ctx.fillRect(0, 0, W, H);

        // Display platform floor
        ctx.fillStyle = '#472d1f';
        ctx.fillRect(24, 52, W - 48, 200);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 52, W - 48, 200);

        // Prize pegs
        for (const p of st.pegs) {
          ctx.fillStyle = p.hit ? '#22c55e' : p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();

          if (p.hit) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + 4, 24, 12, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${p.label} (+${p.pts})`, p.x, p.y + 32);
        }

        // Aim guide line + player ring at bottom
        const previewY = 230 - (st.charging ? (st.power / 100) * 155 : 0);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(st.aimX, H - 30);
        ctx.lineTo(st.aimX, previewY);
        ctx.stroke();
        ctx.setLineDash([]);

        if (st.charging) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(st.aimX, previewY, 18, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Flying ring
        if (st.flyingRing) {
          const t = st.flyingRing.t;
          const cx =
            st.flyingRing.startX +
            (st.flyingRing.targetX - st.flyingRing.startX) * t;
          const arcLift = Math.sin(t * Math.PI) * 48;
          const cy =
            st.flyingRing.startY +
            (st.flyingRing.targetY - st.flyingRing.startY) * t -
            arcLift;
          const rad = 28 - t * 6;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rad, rad * 0.55, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Idle ring ready to throw
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(st.aimX, H - 32, 26, 13, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (st.charging) {
        setHud((prev) => ({ ...prev, powerPct: Math.round(st.power) }));
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [onFinish]);

  const setAimFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    stRef.current.aimX = Math.max(
      70,
      Math.min(canvas.width - 70, (e.clientX - rect.left) * scaleX)
    );
  };

  const startCharge = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setAimFromEvent(e);
    const st = stRef.current;
    if (st.finished || st.flyingRing || st.ringsLeft <= 0) return;
    st.charging = true;
    st.power = 20;
    st.powerDir = 1;
  };

  const releaseThrow = () => {
    const st = stRef.current;
    if (!st.charging) return;
    st.charging = false;
    if (st.flyingRing || st.ringsLeft <= 0) return;
    st.ringsLeft -= 1;
    const targetY = 230 - (st.power / 100) * 155;
    st.flyingRing = {
      startX: st.aimX,
      startY: 308,
      targetX: st.aimX,
      targetY,
      t: 0,
    };
    setHud((prev) => ({ ...prev, ringsLeft: st.ringsLeft, powerPct: Math.round(st.power) }));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-4">
          <span className="text-amber-300 font-bold">Vòng còn lại: {hud.ringsLeft}</span>
          <span className="text-emerald-300 font-bold">Thắng: {hud.score} Xu</span>
        </div>
        <span className="text-cyan-300 font-bold">Lực ném: {hud.powerPct}%</span>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={340}
        onPointerMove={setAimFromEvent}
        onPointerDown={startCharge}
        onPointerUp={releaseThrow}
        onPointerCancel={releaseThrow}
        className="w-full h-auto rounded-xl border border-slate-700 cursor-crosshair touch-none block"
      />

      <p className="text-xs text-slate-300">{hud.statusMsg}</p>
    </div>
  );
};
