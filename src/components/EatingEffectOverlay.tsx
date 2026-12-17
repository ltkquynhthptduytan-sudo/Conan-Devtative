import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, BatteryCharging, X } from 'lucide-react';
import { conanAudio } from '../audio/conanSoundEngine';

export interface EatingEffectPayload {
  id: number;
  dishName: string;
  energyGain: number;
  reactionLine?: string;
}

interface EatingEffectOverlayProps {
  effect: EatingEffectPayload | null;
  onDismiss: () => void;
}

interface CrumbParticle {
  id: number;
  angle: number;
  dist: number;
  size: number;
  color: string;
}

function getDishVisual(dishName: string): {
  emoji: string;
  accent: string;
  crumbColors: string[];
  actionWord: string;
} {
  const lower = dishName.toLowerCase();
  if (lower.includes('gà') || lower.includes('chicken') || lower.includes('combo')) {
    return {
      emoji: '🍗',
      accent: 'from-red-600/30 to-amber-500/20 border-amber-400/60',
      crumbColors: ['#facc15', '#fb923c', '#fde047', '#ef4444'],
      actionWord: 'RỤM RỤM!',
    };
  }
  if (lower.includes('mỳ') || lower.includes('spaghetti') || lower.includes('neapolitan')) {
    return {
      emoji: '🍝',
      accent: 'from-rose-600/30 to-amber-500/20 border-rose-400/60',
      crumbColors: ['#ef4444', '#facc15', '#fb923c', '#ffffff'],
      actionWord: 'XÌ XỤP!',
    };
  }
  if (lower.includes('burger') || lower.includes('bò') || lower.includes('sandwich')) {
    return {
      emoji: '🍔',
      accent: 'from-amber-600/30 to-orange-500/20 border-amber-400/60',
      crumbColors: ['#f59e0b', '#22c55e', '#ef4444', '#fde047'],
      actionWord: 'NGOẰM!',
    };
  }
  if (lower.includes('bánh') || lower.includes('đào') || lower.includes('khoai')) {
    return {
      emoji: '🥧',
      accent: 'from-yellow-500/30 to-orange-500/20 border-yellow-400/60',
      crumbColors: ['#fde047', '#fb923c', '#fbbf24', '#f8fafc'],
      actionWord: 'GIÒN TAN!',
    };
  }
  if (lower.includes('kem') || lower.includes('đá bào') || lower.includes('trà') || lower.includes('cà phê')) {
    return {
      emoji: lower.includes('cà phê') ? '☕' : '🍨',
      accent: 'from-cyan-500/30 to-sky-500/20 border-cyan-400/60',
      crumbColors: ['#38bdf8', '#f472b6', '#fef08a', '#ffffff'],
      actionWord: 'MÁT LẠNH!',
    };
  }
  if (lower.includes('sushi') || lower.includes('cá') || lower.includes('takoyaki')) {
    return {
      emoji: '🍣',
      accent: 'from-rose-500/30 to-orange-500/20 border-rose-400/60',
      crumbColors: ['#fb7185', '#f8fafc', '#34d399', '#fbbf24'],
      actionWord: 'TUYỆT VỜI!',
    };
  }
  return {
    emoji: '🍱',
    accent: 'from-emerald-600/30 to-amber-500/20 border-emerald-400/60',
    crumbColors: ['#fbbf24', '#34d399', '#fb7185', '#f8fafc'],
    actionWord: 'NGON QUÁ!',
  };
}

export const EatingEffectOverlay: React.FC<EatingEffectOverlayProps> = ({
  effect,
  onDismiss,
}) => {
  const [biteStage, setBiteStage] = useState<number>(0);
  const [crumbs, setCrumbs] = useState<CrumbParticle[]>([]);
  const timerRef = useRef<number[]>([]);

  const visual = effect ? getDishVisual(effect.dishName) : null;

  const spawnCrumbs = (colors: string[], burstIndex: number) => {
    const next: CrumbParticle[] = Array.from({ length: 12 }, (_, idx) => ({
      id: burstIndex * 100 + idx + Date.now(),
      angle: (idx / 12) * Math.PI * 2 + Math.random() * 0.4,
      dist: 42 + Math.random() * 54,
      size: 6 + Math.random() * 6,
      color: colors[idx % colors.length],
    }));
    setCrumbs(next);
  };

  useEffect(() => {
    timerRef.current.forEach((t) => window.clearTimeout(t));
    timerRef.current = [];
    if (!effect || !visual) return;

    setBiteStage(1);
    spawnCrumbs(visual.crumbColors, 1);

    const t1 = window.setTimeout(() => {
      setBiteStage(2);
      spawnCrumbs(visual.crumbColors, 2);
    }, 340);

    const t2 = window.setTimeout(() => {
      setBiteStage(3);
      spawnCrumbs(visual.crumbColors, 3);
    }, 700);

    const t3 = window.setTimeout(() => {
      onDismiss();
    }, 2600);

    timerRef.current = [t1, t2, t3];

    return () => {
      timerRef.current.forEach((t) => window.clearTimeout(t));
      timerRef.current = [];
    };
  }, [effect?.id]);

  if (!effect || !visual) return null;

  const handleExtraBite = () => {
    conanAudio.playEatCrunch();
    setBiteStage((s) => (s % 3) + 1);
    spawnCrumbs(visual.crumbColors, Date.now());
  };

  return (
    <div className="fixed bottom-20 right-4 sm:bottom-8 sm:right-6 z-50 pointer-events-auto max-w-xs w-[calc(100vw-2rem)]">
      <div
        onClick={handleExtraBite}
        className={`relative overflow-hidden rounded-2xl bg-slate-950/95 bg-gradient-to-br ${visual.accent} border p-4 shadow-2xl cursor-pointer select-none transition-transform duration-150 ${
          biteStage === 2 ? 'scale-[1.03]' : 'scale-100'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          className="absolute top-2.5 right-2.5 p-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          aria-label="Đóng hiệu ứng ăn"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* Center Animated Bite Stage + Crumb Particles */}
        <div className="flex items-center gap-3.5">
          <div className="relative w-16 h-16 rounded-2xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-center shrink-0">
            <span
              className={`text-4xl transition-transform duration-150 ${
                biteStage === 1
                  ? 'scale-125 -rotate-6'
                  : biteStage === 2
                    ? 'scale-95 rotate-6'
                    : 'scale-110 rotate-0'
              }`}
            >
              {visual.emoji}
            </span>

            {/* Bite notch overlay */}
            {biteStage >= 2 && (
              <span className="absolute -top-1 -right-1 text-[10px] font-black text-amber-300 bg-slate-950 border border-amber-400/60 px-1.5 py-0.5 rounded-md shadow">
                {visual.actionWord}
              </span>
            )}

            {/* Burst Crumbs */}
            {crumbs.map((c) => {
              const tx = Math.cos(c.angle) * c.dist;
              const ty = Math.sin(c.angle) * c.dist - 10;
              return (
                <span
                  key={c.id}
                  className="pointer-events-none absolute rounded-full opacity-90 transition-all duration-500"
                  style={{
                    width: `${c.size}px`,
                    height: `${c.size}px`,
                    backgroundColor: c.color,
                    transform: `translate(${tx}px, ${ty}px) scale(${biteStage === 3 ? 0.5 : 1})`,
                    opacity: biteStage === 3 ? 0.2 : 0.95,
                  }}
                />
              );
            })}
          </div>

          <div className="min-w-0 pr-5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>ĐANG THƯỞNG THỨC · BẤM CẮN THÊM</span>
            </div>
            <div className="text-sm font-black text-white truncate mt-0.5">
              {effect.dishName}
            </div>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-bold text-emerald-300">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                +{effect.energyGain}% Thể lực
              </span>
              <span className="text-[11px] text-slate-400">· Miếng {biteStage}/3</span>
            </div>
          </div>
        </div>

        {effect.reactionLine && (
          <p className="mt-2.5 text-[11px] text-slate-200 italic border-t border-slate-800/80 pt-2 leading-relaxed">
            "{effect.reactionLine}"
          </p>
        )}
      </div>
    </div>
  );
};
