import React, { useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  Blocks,
  Bot,
  Car,
  CircleDot,
  Coins,
  Disc,
  Gamepad2,
  Gift,
  Heart,
  Plane,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { conanAudio } from '../audio/conanSoundEngine';
import { conanVoice } from '../audio/voiceEngine';
import { ToyPlayGameId } from '../data/toysData';

export type { ToyPlayGameId };

interface ToyGamesModalProps {
  initialToy: ToyPlayGameId;
  onClose: () => void;
  onReward: (coinsGain: number, energyGain: number, label: string) => void;
}

type ModalPhase = 'TITLE' | 'PLAYING' | 'SUMMARY';

const TOY_META: Record<
  ToyPlayGameId,
  {
    title: string;
    subtitle: string;
    rules: string;
  }
> = {
  MINI_4WD: {
    title: 'Đường Đua Xe Điều Khiển Mini 4WD',
    subtitle: 'Bấm tăng tốc & chuyển làn vượt xe trên đường đua Beika',
    rules:
      'Bấm nút "Tăng Tốc Nitro" hoặc giữ phím Space/W để phóng xe Mini 4WD bứt tốc tạo tia lửa neon, và bấm "Chuyển Làn" (A/D hoặc chạm màn hình) để né chướng ngại vật ăn sao vàng!',
  },
  DRONE_FLIGHT: {
    title: 'Máy Bay Drone Trinh Sát Mini',
    subtitle: 'Điều khiển Drone bay qua vòng sáng & chụp ảnh trinh sát',
    rules:
      'Di chuột hoặc chạm/bấm mũi tên để lái Drone bay xuyên qua các vòng sáng phát quang và nhấn "Chụp Ảnh" (Space) để kích hoạt hiệu ứng quét laser thu thập manh mối!',
  },
  PLUSH_BOUNCE: {
    title: 'Tung Hứng Thú Bông Conan & Kaito Kid',
    subtitle: 'Chạm để tung hứng thú bông nảy tưng bừng kèm hiệu ứng tim sao',
    rules:
      'Nhấp hoặc chạm vào gấu bông Conan và Kaito Kid mỗi khi rơi xuống để giữ chúng bay lơ lửng, tạo chuỗi combo tim sao và tiếng kêu chít chít vui nhộn!',
  },
  BRICK_BUILD: {
    title: 'Xếp Hình Văn Phòng Thám Tử 1200 Mảnh',
    subtitle: 'Lắp ghép từng khối gạch theo bản thiết kế phố Beika',
    rules:
      'Chọn khối gạch màu đang phát sáng phía dưới rồi bấm vào ô trống khớp màu trên mô hình Văn phòng Mouri để nghe tiếng khớp tách và hoàn thành công trình!',
  },
  GACHA_MACHINE: {
    title: 'Máy Quay Trứng Gacha Đồ Chơi',
    subtitle: 'Vặn cần quay lồng kính & khui trứng nhận mô hình hiếm',
    rules:
      'Bấm giữ hoặc nhấn nút "Vặn Cần Quay" để khuấy đảo các quả trứng bên trong lồng kính và mở nắp nhận mô hình đồ chơi cùng Xu Conan may mắn!',
  },
  SOCCER_KICK: {
    title: 'Sút Bóng Đá Siêu Phẩm & Đai Agasa',
    subtitle: 'Căn góc sút trái/giữa/phải vượt thủ môn robot Beika',
    rules:
      'Chọn hướng sút Trái, Giữa hoặc Phải (hoặc phím 1 / 2 / 3 / Space) để bật Đai Thắt Lưng phóng Bóng Đá Siêu Phẩm tạo vệt sáng xoáy ghi bàn qua thủ môn!',
  },
  SKATE_DASH: {
    title: 'Lướt Ván Trượt Phản Lực Mặt Trời',
    subtitle: 'Phóng ván trượt neon trên đại lộ Beika, nhảy & lộn vòng 360°',
    rules:
      'Bấm nút "Nhảy Lộn Vòng (Space)" hoặc chạm vào đường đua để bật phản lực nhảy qua chướng ngại vật, thực hiện cú lộn ván ăn pin năng lượng mặt trời!',
  },
  MECHA_SLASH: {
    title: 'Robot Chiến Giáp Beika Mecha',
    subtitle: 'Điều khiển Robot Mecha chém tia kiếm năng lượng hạ drone mục tiêu',
    rules:
      'Chạm hoặc nhấp vào các drone mục tiêu xuất hiện trên đấu trường 3D giả lập để Robot Mecha tung nhát chém laser rực sáng ghi điểm!',
  },
  YOYO_SPIN: {
    title: 'Con Quay Yoyo Phát Sáng Đêm Tokyo',
    subtitle: 'Canh đúng vòng sáng vàng để tung chiêu Yoyo quay vòng cực đại',
    rules:
      'Nhấn nút "Tung Chiêu Yoyo!" hoặc Space đúng khoảnh khắc vòng năng lượng thu vào vùng vàng phát sáng để tạo dải hào quang neon liên hoàn!',
  },
};

export const ToyGamesModal: React.FC<ToyGamesModalProps> = ({
  initialToy,
  onClose,
  onReward,
}) => {
  const [activeToy, setActiveToy] = useState<ToyPlayGameId>(initialToy);
  const [phase, setPhase] = useState<ModalPhase>('TITLE');
  const [summary, setSummary] = useState<{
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

  const handleSelectTab = (toyId: ToyPlayGameId) => {
    setActiveToy(toyId);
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
    onReward(coins, energy, TOY_META[activeToy].title);
    conanAudio.playEpiphany();
    conanVoice.speak(
      'CONAN',
      'Chơi đồ chơi ở Beika Toy Kingdom vui hết sảy! Tinh thần sảng khoái hẳn lên!'
    );
  };

  const meta = TOY_META[activeToy];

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
            aria-label="Đóng trò chơi đồ chơi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toy Switcher Tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-950/70 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'MINI_4WD', label: 'Đua Mini 4WD', Icon: Car },
              { id: 'DRONE_FLIGHT', label: 'Lái Drone', Icon: Plane },
              { id: 'PLUSH_BOUNCE', label: 'Thú Bông', Icon: Heart },
              { id: 'BRICK_BUILD', label: 'Xếp Hình Brick', Icon: Blocks },
              { id: 'GACHA_MACHINE', label: 'Quay Gacha', Icon: Gift },
              { id: 'SOCCER_KICK', label: 'Bóng Đá Nhí', Icon: CircleDot },
              { id: 'SKATE_DASH', label: 'Ván Trượt', Icon: Zap },
              { id: 'MECHA_SLASH', label: 'Robot Mecha', Icon: Bot },
              { id: 'YOYO_SPIN', label: 'Yoyo Sáng', Icon: Disc },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeToy === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTab(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-slate-950'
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
              <div className="flex items-start gap-3">
                <div className="p-3 rounded-xl bg-slate-900 border border-sky-500/40 shrink-0">
                  <Gamepad2 className="w-6 h-6 text-sky-400" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-white">{meta.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {meta.rules}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
                <span className="text-xs text-slate-400">
                  Hiệu ứng chơi tương tác trực tiếp · Thưởng Xu Conan & Thể lực
                </span>
                <button
                  type="button"
                  onClick={() => {
                    conanAudio.playClueFound();
                    setPhase('PLAYING');
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Chơi Đồ Chơi Ngay</span>
                </button>
              </div>
            </div>
          )}

          {phase === 'PLAYING' && activeToy === 'MINI_4WD' && (
            <Mini4WdToyGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeToy === 'DRONE_FLIGHT' && (
            <DroneToyGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeToy === 'PLUSH_BOUNCE' && (
            <PlushToyGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeToy === 'BRICK_BUILD' && (
            <BrickToyGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeToy === 'GACHA_MACHINE' && (
            <GachaToyGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeToy === 'SOCCER_KICK' && (
            <SoccerKickToyGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeToy === 'SKATE_DASH' && (
            <SkateDashToyGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeToy === 'MECHA_SLASH' && (
            <MechaSlashToyGame onFinish={handleFinish} />
          )}
          {phase === 'PLAYING' && activeToy === 'YOYO_SPIN' && (
            <YoyoSpinToyGame onFinish={handleFinish} />
          )}

          {phase === 'SUMMARY' && summary && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-6 space-y-5 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-500/20 border border-sky-400/50 flex items-center justify-center">
                <Trophy className="w-7 h-7 text-sky-300" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">Hoàn Thành Lượt Chơi!</h3>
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
                  <div className="text-[11px] text-slate-400">Tinh thần</div>
                  <div className="text-base font-mono tabular-nums font-bold text-emerald-300 mt-0.5 flex items-center justify-center gap-1">
                    <BatteryCharging className="w-3.5 h-3.5" />+{summary.energy}%
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPhase('PLAYING')}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Chơi Lại</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 cursor-pointer"
                >
                  Quay Lại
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
// TOY 1: MINI 4WD PLAYABLE RACING CANVAS WITH NITRO SPARKS & SPEED LINES
// =========================================================================
const Mini4WdToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(18);
  const [nitroActive, setNitroActive] = useState(false);

  const stateRef = useRef({
    lane: 1,
    carY: 160,
    speed: 240,
    nitroUntil: 0,
    score: 0,
    stars: [] as Array<{ x: number; lane: number; kind: 'STAR' | 'CONE' }>,
    sparks: [] as Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }>,
    roadOffset: 0,
  });

  const triggerLane = (dir: -1 | 1) => {
    const st = stateRef.current;
    st.lane = Math.max(0, Math.min(2, st.lane + dir));
    conanAudio.playBowtieDial();
  };

  const triggerNitro = () => {
    const st = stateRef.current;
    st.nitroUntil = performance.now() + 1400;
    setNitroActive(true);
    conanAudio.playToyRcZoom();
    for (let i = 0; i < 14; i++) {
      st.sparks.push({
        x: 92,
        y: [85, 150, 215][st.lane] + (Math.random() - 0.5) * 14,
        vx: -120 - Math.random() * 140,
        vy: (Math.random() - 0.5) * 90,
        life: 0.45,
        color: i % 2 === 0 ? '#38bdf8' : '#facc15',
      });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') triggerLane(-1);
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') triggerLane(1);
      if (e.key === ' ' || e.key === 'Shift') {
        e.preventDefault();
        triggerNitro();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(timer);
          const sc = stateRef.current.score;
          onFinish(
            sc,
            Math.max(15, Math.min(45, 12 + Math.floor(sc / 4))),
            18,
            `Bạn đã điều khiển xe Mini 4WD đạt ${sc} điểm tốc độ với những pha bứt phá rực lửa!`
          );
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    let spawnAccum = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      const hasNitro = now < st.nitroUntil;
      setNitroActive(hasNitro);
      const curSpeed = hasNitro ? 430 : 250;
      st.roadOffset = (st.roadOffset + curSpeed * dt) % 48;

      const laneCenters = [85, 150, 215];
      const targetY = laneCenters[st.lane];
      st.carY += (targetY - st.carY) * Math.min(1, dt * 14);

      spawnAccum += dt;
      if (spawnAccum >= (hasNitro ? 0.42 : 0.65)) {
        spawnAccum = 0;
        st.stars.push({
          x: 680,
          lane: Math.floor(Math.random() * 3),
          kind: Math.random() < 0.72 ? 'STAR' : 'CONE',
        });
      }

      if (hasNitro && Math.random() < 0.65) {
        st.sparks.push({
          x: 84,
          y: st.carY + (Math.random() - 0.5) * 10,
          vx: -180 - Math.random() * 100,
          vy: (Math.random() - 0.5) * 50,
          life: 0.35,
          color: Math.random() < 0.5 ? '#22d3ee' : '#facc15',
        });
      }

      // Draw track
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Speed lines background
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 48, canvas.width, 204);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 48);
      ctx.lineTo(canvas.width, 48);
      ctx.moveTo(0, 252);
      ctx.lineTo(canvas.width, 252);
      ctx.stroke();

      // Dashed lane dividers
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([24, 24]);
      ctx.lineDashOffset = st.roadOffset;
      for (const ly of [118, 182]) {
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(canvas.width, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Update items
      for (let i = st.stars.length - 1; i >= 0; i--) {
        const item = st.stars[i];
        item.x -= curSpeed * dt;
        const iy = laneCenters[item.lane];

        if (Math.abs(item.x - 110) < 34 && Math.abs(iy - st.carY) < 26) {
          if (item.kind === 'STAR') {
            st.score += hasNitro ? 15 : 10;
            conanAudio.playToyBrickSnap();
            for (let p = 0; p < 10; p++) {
              const a = (p / 10) * Math.PI * 2;
              st.sparks.push({
                x: item.x,
                y: iy,
                vx: Math.cos(a) * 110,
                vy: Math.sin(a) * 110,
                life: 0.4,
                color: '#fde047',
              });
            }
          } else {
            st.score = Math.max(0, st.score - 5);
            conanAudio.playTick(true);
          }
          setScore(st.score);
          st.stars.splice(i, 1);
          continue;
        }

        if (item.x < -30) {
          st.stars.splice(i, 1);
          continue;
        }

        if (item.kind === 'STAR') {
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(item.x, iy, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(item.x - 3, iy - 3, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(item.x, iy - 13);
          ctx.lineTo(item.x + 12, iy + 11);
          ctx.lineTo(item.x - 12, iy + 11);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Draw sparks
      for (let i = st.sparks.length - 1; i >= 0; i--) {
        const sp = st.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
        if (sp.life <= 0) {
          st.sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, sp.life * 2.5);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw Mini 4WD RC Car
      ctx.save();
      ctx.translate(110, st.carY);
      if (hasNitro) {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(-26, -8);
        ctx.lineTo(-56 - Math.random() * 18, 0);
        ctx.lineTo(-26, 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-26, -15, 52, 30);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-4, -11, 20, 22);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(20, -13, 7, 26);
      ctx.restore();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-amber-300 font-bold">Điểm: {score}</span>
        <span className="text-cyan-300 font-bold">
          {nitroActive ? 'NITRO ĐANG CHÁY!' : 'Tốc độ chuẩn'}
        </span>
        <span className="text-slate-300">Còn: {timeLeft}s</span>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={290}
        className="w-full h-56 sm:h-64 rounded-xl border border-slate-700 bg-slate-950"
      />

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => triggerLane(-1)}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer active:scale-95"
        >
          Làn Trên (W / ▲)
        </button>
        <button
          type="button"
          onClick={triggerNitro}
          className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer active:scale-95"
        >
          <Zap className="w-4 h-4" />
          <span>Tăng Tốc Nitro (Space)</span>
        </button>
        <button
          type="button"
          onClick={() => triggerLane(1)}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer active:scale-95"
        >
          Làn Dưới (S / ▼)
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// TOY 2: DRONE FLIGHT + SCAN SHUTTER FLASH EFFECT
// =========================================================================
const DroneToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(18);

  const stateRef = useRef({
    dx: 120,
    dy: 145,
    targetX: 120,
    targetY: 145,
    rings: [
      { x: 460, y: 90, r: 28, hit: false },
      { x: 340, y: 195, r: 28, hit: false },
      { x: 540, y: 165, r: 28, hit: false },
    ],
    pulses: [] as Array<{ x: number; y: number; r: number; alpha: number }>,
    rotorAngle: 0,
    score: 0,
  });

  const triggerScanFlash = () => {
    const st = stateRef.current;
    conanAudio.playToyDroneFly();
    st.pulses.push({ x: st.dx, y: st.dy, r: 12, alpha: 1 });
    st.rings.forEach((ring) => {
      if (!ring.hit && Math.hypot(ring.x - st.dx, ring.y - st.dy) < ring.r + 36) {
        ring.hit = true;
        st.score += 15;
        setScore(st.score);
        conanAudio.playClueFound();
      }
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = stateRef.current;
      if (e.key === 'ArrowUp' || e.key === 'w') st.targetY = Math.max(36, st.targetY - 26);
      if (e.key === 'ArrowDown' || e.key === 's') st.targetY = Math.min(254, st.targetY + 26);
      if (e.key === 'ArrowLeft' || e.key === 'a') st.targetX = Math.max(40, st.targetX - 28);
      if (e.key === 'ArrowRight' || e.key === 'd') st.targetX = Math.min(600, st.targetX + 28);
      if (e.key === ' ') {
        e.preventDefault();
        triggerScanFlash();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(timer);
          const sc = stateRef.current.score;
          onFinish(
            sc,
            Math.max(15, Math.min(45, 14 + Math.floor(sc / 4))),
            18,
            `Drone Trinh Sát Mini đã quét chính xác ${Math.round(sc / 15)} vòng mục tiêu trên bầu trời Beika!`
          );
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      st.rotorAngle += dt * 28;
      st.dx += (st.targetX - st.dx) * Math.min(1, dt * 10);
      st.dy += (st.targetY - st.dy) * Math.min(1, dt * 10);

      // Respawn hit rings
      st.rings.forEach((ring) => {
        if (ring.hit) {
          ring.hit = false;
          ring.x = 120 + Math.random() * 440;
          ring.y = 55 + Math.random() * 180;
        }
      });

      ctx.fillStyle = '#082f49';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid sky
      ctx.strokeStyle = 'rgba(56,189,248,0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Draw Rings
      st.rings.forEach((ring) => {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r - 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Scan Pulses
      for (let i = st.pulses.length - 1; i >= 0; i--) {
        const p = st.pulses[i];
        p.r += 210 * dt;
        p.alpha -= 1.8 * dt;
        if (p.alpha <= 0) {
          st.pulses.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(56, 189, 248, ${p.alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw Drone
      ctx.save();
      ctx.translate(st.dx, st.dy);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-18, -14);
      ctx.lineTo(18, 14);
      ctx.moveTo(18, -14);
      ctx.lineTo(-18, 14);
      ctx.stroke();

      [
        [-18, -14],
        [18, -14],
        [-18, 14],
        [18, 14],
      ].forEach(([rx, ry]) => {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, 9, st.rotorAngle, st.rotorAngle + Math.PI * 1.4);
        ctx.stroke();
      });

      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 640;
    const y = ((e.clientY - rect.top) / rect.height) * 290;
    stateRef.current.targetX = x;
    stateRef.current.targetY = y;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-sky-300 font-bold">Điểm Quét: {score}</span>
        <span className="text-slate-300">Rê chuột tới vòng vàng & bấm Chụp!</span>
        <span className="text-amber-300">Còn: {timeLeft}s</span>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={290}
        onPointerMove={handlePointer}
        onPointerDown={(e) => {
          handlePointer(e);
          triggerScanFlash();
        }}
        className="w-full h-56 sm:h-64 rounded-xl border border-sky-500/40 cursor-crosshair touch-none"
      />

      <div className="flex justify-center">
        <button
          type="button"
          onClick={triggerScanFlash}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs cursor-pointer active:scale-95"
        >
          <Sparkles className="w-4 h-4" />
          <span>Phát Sóng Quét Laser (Space)</span>
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// TOY 3: BOUNCING PLUSH TOYS WITH HEART/STAR BURSTS & SQUEAK FX
// =========================================================================
const PlushToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const [bounces, setBounces] = useState(0);
  const [plushPos, setPlushPos] = useState({
    conan: { x: 30, y: 55, rot: -6, squash: false },
    kid: { x: 68, y: 48, rot: 6, squash: false },
  });
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; text: string }>>([]);

  const handleBouncePlush = (who: 'conan' | 'kid') => {
    conanAudio.playToySqueak();
    setBounces((b) => {
      const next = b + 1;
      if (next >= 10) {
        window.setTimeout(() => {
          onFinish(
            next * 10,
            24,
            20,
            'Bạn đã tung hứng gấu bông Conan & Kaito Kid 10 nhịp liên tiếp cực kỳ vui nhộn!'
          );
        }, 320);
      }
      return next;
    });

    const nx = who === 'conan' ? 18 + Math.random() * 28 : 54 + Math.random() * 28;
    const ny = 18 + Math.random() * 48;
    setPlushPos((prev) => ({
      ...prev,
      [who]: {
        x: nx,
        y: ny,
        rot: Math.round((Math.random() - 0.5) * 32),
        squash: true,
      },
    }));

    const pid = Date.now() + Math.random();
    setParticles((prev) => [
      ...prev.slice(-8),
      { id: pid, x: nx, y: ny, text: who === 'conan' ? '💙' : '✨' },
    ]);

    window.setTimeout(() => {
      setPlushPos((prev) => ({
        ...prev,
        [who]: { ...prev[who], squash: false },
      }));
    }, 180);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-pink-300 font-bold">Nhịp Tung Hứng: {bounces}/10</span>
        <span className="text-slate-300">Bấm vào 2 thú bông để nảy & phát tiếng kêu!</span>
      </div>

      <div className="relative w-full h-64 rounded-xl bg-gradient-to-b from-slate-950 to-indigo-950/60 border border-pink-500/40 overflow-hidden select-none">
        {particles.map((p) => (
          <span
            key={p.id}
            className="pointer-events-none absolute text-xl animate-bounce"
            style={{ left: `${p.x}%`, top: `${Math.max(5, p.y - 12)}%` }}
          >
            {p.text}
          </span>
        ))}

        <button
          type="button"
          onClick={() => handleBouncePlush('conan')}
          className="absolute -translate-x-1/2 -translate-y-1/2 p-4 rounded-2xl bg-blue-600/90 hover:bg-blue-500 border-2 border-sky-300 shadow-xl cursor-pointer transition-all duration-200"
          style={{
            left: `${plushPos.conan.x}%`,
            top: `${plushPos.conan.y}%`,
            transform: `translate(-50%, -50%) rotate(${plushPos.conan.rot}deg) scale(${plushPos.conan.squash ? 1.18 : 1})`,
          }}
        >
          <div className="text-3xl">🧸</div>
          <div className="text-[11px] font-bold text-white mt-1">Gấu Conan</div>
        </button>

        <button
          type="button"
          onClick={() => handleBouncePlush('kid')}
          className="absolute -translate-x-1/2 -translate-y-1/2 p-4 rounded-2xl bg-slate-100 hover:bg-white border-2 border-amber-300 shadow-xl cursor-pointer transition-all duration-200"
          style={{
            left: `${plushPos.kid.x}%`,
            top: `${plushPos.kid.y}%`,
            transform: `translate(-50%, -50%) rotate(${plushPos.kid.rot}deg) scale(${plushPos.kid.squash ? 1.18 : 1})`,
          }}
        >
          <div className="text-3xl">🎩</div>
          <div className="text-[11px] font-bold text-slate-900 mt-1">Gấu Kid</div>
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// TOY 4: INTERACTIVE BRICK BUILDING WITH SNAP EFFECTS
// =========================================================================
const BRICK_SLOTS = [
  { id: 0, label: 'Mái Đỏ', color: 'bg-red-500' },
  { id: 1, label: 'Tầng 2 Văn Phòng', color: 'bg-amber-400' },
  { id: 2, label: 'Cửa Kính', color: 'bg-sky-400' },
  { id: 3, label: 'Quán Poirot', color: 'bg-emerald-500' },
  { id: 4, label: 'Biển Hiệu', color: 'bg-violet-500' },
  { id: 5, label: 'Nền Đá', color: 'bg-slate-400' },
];

const BrickToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const [placed, setPlaced] = useState<number[]>([]);
  const [flashId, setFlashId] = useState<number | null>(null);

  const handlePlaceBrick = (slotId: number) => {
    if (placed.includes(slotId)) return;
    conanAudio.playToyBrickSnap();
    setFlashId(slotId);
    const next = [...placed, slotId];
    setPlaced(next);
    window.setTimeout(() => setFlashId(null), 260);
    if (next.length >= BRICK_SLOTS.length) {
      window.setTimeout(() => {
        onFinish(
          120,
          28,
          18,
          'Bạn đã lắp ghép hoàn chỉnh mô hình Brick Văn Phòng Thám Tử Mouri & Cafe Poirot!'
        );
      }, 360);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-emerald-300 font-bold">
          Đã ghép: {placed.length}/{BRICK_SLOTS.length} khối
        </span>
        <span className="text-slate-300">Bấm vào từng ô trống để lắp gạch!</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
        {BRICK_SLOTS.map((slot) => {
          const isPlaced = placed.includes(slot.id);
          const isFlashing = flashId === slot.id;
          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => handlePlaceBrick(slot.id)}
              className={`h-24 rounded-xl border-2 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isPlaced
                  ? `${slot.color} text-slate-950 border-white shadow-lg ${isFlashing ? 'scale-110' : 'scale-100'}`
                  : 'bg-slate-900/80 border-dashed border-slate-600 text-slate-400 hover:border-amber-400 hover:text-amber-300'
              }`}
            >
              <Blocks className="w-6 h-6" />
              <span className="text-xs font-bold">
                {isPlaced ? `Đã Khớp: ${slot.label}` : `Lắp ${slot.label}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// =========================================================================
// TOY 5: INTERACTIVE GASHAPON GACHA MACHINE WITH TUMBLING CAPSULES
// =========================================================================
const GachaToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const [crankTurns, setCrankTurns] = useState(0);
  const [shaking, setShaking] = useState(false);

  const handleTurnCrank = () => {
    conanAudio.playToyGachaSpin();
    setShaking(true);
    window.setTimeout(() => setShaking(false), 260);
    setCrankTurns((c) => {
      const next = c + 1;
      if (next >= 3) {
        const prizes = [
          { name: 'Siêu Xe Pagani Zonda Mini Vàng', coins: 35, energy: 15 },
          { name: 'Mô Hình Kaito Kid Phiên Bản Ánh Trăng', coins: 30, energy: 18 },
          { name: 'Mô Hình Conan Ván Trượt Turbo', coins: 28, energy: 16 },
        ];
        const picked = prizes[Math.floor(Math.random() * prizes.length)];
        window.setTimeout(() => {
          onFinish(100, picked.coins, picked.energy, `Khui trứng Gacha trúng "${picked.name}"!`);
        }, 380);
      }
      return next;
    });
  };

  return (
    <div className="space-y-4 text-center">
      <div className="p-6 rounded-2xl bg-slate-950 border border-sky-500/40 max-w-sm mx-auto space-y-4">
        <div
          className={`relative mx-auto w-36 h-36 rounded-full bg-sky-950/60 border-4 border-sky-400 flex flex-wrap items-center justify-center gap-2 p-4 transition-transform duration-150 ${
            shaking ? 'rotate-12 scale-105' : 'rotate-0 scale-100'
          }`}
        >
          <span className="w-8 h-8 rounded-full bg-rose-500 border-2 border-white shadow" />
          <span className="w-8 h-8 rounded-full bg-amber-400 border-2 border-white shadow" />
          <span className="w-8 h-8 rounded-full bg-emerald-400 border-2 border-white shadow" />
          <span className="w-8 h-8 rounded-full bg-violet-400 border-2 border-white shadow" />
        </div>

        <div className="text-xs font-mono text-sky-300">
          Vòng quay cần gạt: {crankTurns}/3 vòng
        </div>

        <button
          type="button"
          onClick={handleTurnCrank}
          className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer active:scale-95 shadow-lg"
        >
          {crankTurns < 2 ? 'Vặn Cần Quay Trứng Gacha!' : 'Vặn Nhát Cuối Mở Trứng!'}
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// TOY 6: SOCCER SHOOTOUT WITH SUPER BELT & POWER CURVE TRAIL
// =========================================================================
const SoccerKickToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  const stateRef = useRef({
    shots: 0,
    goals: 0,
    goalieX: 300,
    goalieDir: 1,
    ball: null as null | { x: number; y: number; tx: number; ty: number; t: number; lane: number },
    feedback: 'Chọn hướng sút Trái / Giữa / Phải!',
    ended: false,
  });

  const [hud, setHud] = useState({ shots: 0, goals: 0, feedback: 'Chọn hướng sút Trái / Giữa / Phải!' });

  const shootLane = (lane: 0 | 1 | 2) => {
    const s = stateRef.current;
    if (s.ball || s.ended || s.shots >= 5) return;
    conanAudio.playToyKickBoom();
    const targetXs = [195, 300, 405];
    s.ball = { x: 300, y: 245, tx: targetXs[lane], ty: 68, t: 0, lane };
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') shootLane(0);
      if (e.key === '2' || e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') shootLane(1);
      if (e.key === '3' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') shootLane(2);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      s.goalieX += s.goalieDir * 175 * dt;
      if (s.goalieX > 405) {
        s.goalieX = 405;
        s.goalieDir = -1;
      } else if (s.goalieX < 195) {
        s.goalieX = 195;
        s.goalieDir = 1;
      }

      if (s.ball) {
        s.ball.t += dt * 2.5;
        if (s.ball.t >= 1) {
          const hitDist = Math.abs(s.ball.tx - s.goalieX);
          s.shots += 1;
          if (hitDist > 48) {
            s.goals += 1;
            s.feedback = 'VÀO! Cú sút Đai Thắt Lưng xoáy rách lưới!';
            conanAudio.playClueFound();
          } else {
            s.feedback = 'Thủ môn robot cản phá được rồi! Thử góc khác!';
            conanAudio.playToySqueak();
          }
          s.ball = null;
          setHud({ shots: s.shots, goals: s.goals, feedback: s.feedback });

          if (s.shots >= 5 && !s.ended) {
            s.ended = true;
            const score = s.goals * 40 + 30;
            const coins = 22 + s.goals * 6;
            window.setTimeout(() => {
              finishRef.current(
                score,
                coins,
                25,
                `Ghi ${s.goals}/5 bàn bằng Bóng Đá Siêu Phẩm & Đai Agasa!`
              );
            }, 420);
          }
        }
      }

      // Render pitch & goal
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(0, 0, 600, 280);
      ctx.fillStyle = '#047857';
      for (let i = 0; i < 6; i++) {
        if (i % 2 === 0) ctx.fillRect(i * 100, 0, 100, 280);
      }
      // Goal frame
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.strokeRect(150, 26, 300, 72);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      for (let gx = 165; gx < 450; gx += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, 26);
        ctx.lineTo(gx, 98);
        ctx.stroke();
      }

      // Goalie robot
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(s.goalieX - 24, 58, 48, 36);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(s.goalieX - 14, 66, 28, 10);

      // Lane targets
      [195, 300, 405].forEach((lx) => {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(lx, 68, 16, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Soccer ball & arc trail
      const bx = s.ball ? s.ball.x + (s.ball.tx - s.ball.x) * s.ball.t : 300;
      const by = s.ball
        ? s.ball.y + (s.ball.ty - s.ball.y) * s.ball.t - Math.sin(s.ball.t * Math.PI) * 32
        : 242;
      if (s.ball) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(300, 245);
        ctx.quadraticCurveTo((300 + bx) / 2, 130, bx, by);
        ctx.stroke();
      }
      const radius = s.ball ? 18 - s.ball.t * 6 : 18;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx, by, radius, 0, Math.PI * 2);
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
        <span className="text-emerald-300 font-bold">Bàn thắng: {hud.goals}/5 (Lượt {hud.shots}/5)</span>
        <span className="text-amber-300">{hud.feedback}</span>
      </div>
      <canvas ref={canvasRef} width={600} height={280} className="w-full h-auto rounded-xl border border-slate-800 bg-slate-950" />
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => shootLane(0)}
          className="py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer active:scale-95"
        >
          Sút Góc Trái (1)
        </button>
        <button
          type="button"
          onClick={() => shootLane(1)}
          className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer active:scale-95"
        >
          Sút Thẳng (Space)
        </button>
        <button
          type="button"
          onClick={() => shootLane(2)}
          className="py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer active:scale-95"
        >
          Sút Góc Phải (3)
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// TOY 7: SOLAR TURBO SKATEBOARD RUNNER WITH 360 KICKFLIP JUMPS
// =========================================================================
const SkateDashToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  const stateRef = useRef({
    timeLeft: 14,
    score: 0,
    playerY: 0,
    playerVy: 0,
    spinAngle: 0,
    obstacles: [
      { x: 460, type: 'cone' as 'cone' | 'star' },
      { x: 700, type: 'star' as 'cone' | 'star' },
    ],
    ended: false,
  });

  const [hud, setHud] = useState({ timeLeft: 14, score: 0 });

  const triggerJump = () => {
    const s = stateRef.current;
    if (s.ended || s.playerY > 4) return;
    s.playerVy = 460;
    s.spinAngle = 0.1;
    conanAudio.playToyKickBoom();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        triggerJump();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      s.timeLeft = Math.max(0, s.timeLeft - dt);
      if (s.playerY > 0 || s.playerVy > 0) {
        s.playerY += s.playerVy * dt;
        s.playerVy -= 1180 * dt;
        s.spinAngle += dt * 11;
        if (s.playerY <= 0) {
          s.playerY = 0;
          s.playerVy = 0;
          s.spinAngle = 0;
        }
      }

      for (const ob of s.obstacles) {
        ob.x -= 280 * dt;
        if (ob.x < -30) {
          ob.x = 630 + Math.random() * 140;
          ob.type = Math.random() > 0.4 ? 'star' : 'cone';
          s.score += 12;
        }
        const nearX = Math.abs(ob.x - 110) < 26;
        if (nearX) {
          if (ob.type === 'star' && s.playerY > 18) {
            s.score += 25;
            conanAudio.playClueFound();
            ob.x = 660 + Math.random() * 120;
          } else if (ob.type === 'cone' && s.playerY < 26) {
            s.score = Math.max(0, s.score - 5);
            conanAudio.playToySqueak();
            ob.x = 660 + Math.random() * 120;
          }
        }
      }

      setHud({ timeLeft: Math.ceil(s.timeLeft), score: s.score });

      // Draw scene
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 600, 260);
      // Road
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 200, 600, 60);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, 198, 600, 3);

      // Obstacles & Solar stars
      for (const ob of s.obstacles) {
        if (ob.type === 'cone') {
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(ob.x, 166);
          ctx.lineTo(ob.x - 15, 200);
          ctx.lineTo(ob.x + 15, 200);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(ob.x, 128, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Skater & Turbo Board
      const px = 110;
      const py = 186 - s.playerY;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(s.spinAngle);
      // Jet flame
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(-26, 2);
      ctx.lineTo(-48 - Math.random() * 12, 7);
      ctx.lineTo(-26, 12);
      ctx.fill();
      // Board
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-26, 2, 52, 8);
      // Conan cap
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-10, -24, 20, 24);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-8, -14, 16, 4);
      ctx.restore();

      if (s.timeLeft <= 0 && !s.ended) {
        s.ended = true;
        finishRef.current(
          s.score + 40,
          28,
          32,
          `Bạn đã phóng Ván Trượt Phản Lực đạt ${s.score + 40} điểm trên đại lộ Beika!`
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
        <span className="text-amber-300 font-bold">Điểm Lướt Ván: {hud.score}</span>
        <span className="text-cyan-300 font-bold">Còn lại: {hud.timeLeft}s</span>
      </div>
      <canvas
        ref={canvasRef}
        width={600}
        height={260}
        onClick={triggerJump}
        className="w-full h-auto rounded-xl border border-slate-800 bg-slate-950 cursor-pointer"
      />
      <button
        type="button"
        onClick={triggerJump}
        className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-sm cursor-pointer active:scale-95"
      >
        Nhảy & Lộn Ván 360° (Space)
      </button>
    </div>
  );
};

// =========================================================================
// TOY 8: BEIKA MECHA ROBOT LASER SLASH ARENA
// =========================================================================
const MechaSlashToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const [hits, setHits] = useState(0);
  const [target, setTarget] = useState({ x: 52, y: 42 });
  const [slashFx, setSlashFx] = useState<{ x: number; y: number; key: number } | null>(null);

  const handleSlashTarget = () => {
    conanAudio.playToyMechaLaser();
    setSlashFx({ x: target.x, y: target.y, key: Date.now() });
    setHits((h) => {
      const next = h + 1;
      if (next >= 8) {
        window.setTimeout(() => {
          onFinish(
            next * 20,
            34,
            38,
            'Robot Chiến Giáp Beika Mecha đã tung 8 nhát kiếm plasma hạ gục toàn bộ mục tiêu!'
          );
        }, 320);
      }
      return next;
    });
    setTarget({
      x: 16 + Math.random() * 68,
      y: 20 + Math.random() * 58,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-violet-300 font-bold">Nhát Chém Mecha: {hits}/8</span>
        <span className="text-slate-300">Bấm vào Drone Mục Tiêu để phóng kiếm laser!</span>
      </div>

      <div className="relative w-full h-64 rounded-xl bg-gradient-to-br from-slate-950 via-violet-950/60 to-slate-900 border border-violet-500/40 overflow-hidden select-none">
        {slashFx && (
          <div
            key={slashFx.key}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-24 h-2 bg-cyan-300 rotate-45 shadow-[0_0_16px_#22d3ee]"
            style={{ left: `${slashFx.x}%`, top: `${slashFx.y}%` }}
          />
        )}

        <button
          type="button"
          onClick={handleSlashTarget}
          className="absolute -translate-x-1/2 -translate-y-1/2 p-3.5 rounded-2xl bg-rose-600/90 hover:bg-rose-500 border-2 border-amber-300 shadow-2xl cursor-pointer transition-all active:scale-90"
          style={{ left: `${target.x}%`, top: `${target.y}%` }}
        >
          <div className="text-2xl">🤖</div>
          <div className="text-[10px] font-black text-white mt-0.5">Mục Tiêu!</div>
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// TOY 9: TOKYO NIGHT GLOW YOYO RHYTHM RING
// =========================================================================
const YoyoSpinToyGame: React.FC<{
  onFinish: (score: number, coins: number, energy: number, detail: string) => void;
}> = ({ onFinish }) => {
  const [tricks, setTricks] = useState(0);
  const [score, setScore] = useState(0);
  const [ringRadius, setRingRadius] = useState(85);
  const [status, setStatus] = useState('Nhấn khi vòng hồng thu vào vòng vàng!');
  const ringRef = useRef(85);
  const dirRef = useRef(-1);
  const tricksRef = useRef(0);
  const scoreRef = useRef(0);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ringRef.current += dirRef.current * 82 * dt;
      if (ringRef.current <= 24) {
        ringRef.current = 24;
        dirRef.current = 1;
      } else if (ringRef.current >= 96) {
        ringRef.current = 96;
        dirRef.current = -1;
      }
      setRingRadius(Math.round(ringRef.current));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const triggerYoyoTrick = () => {
    if (tricksRef.current >= 6) return;
    conanAudio.playToyMechaLaser();
    const diff = Math.abs(ringRef.current - 52);
    const pts = diff <= 14 ? 30 : diff <= 26 ? 18 : 10;
    const msg =
      diff <= 14
        ? 'XUẤT SẮC! Vòng sáng Yoyo phát quang rực rỡ!'
        : diff <= 26
          ? 'TỐT! Yoyo quay tít bùng ánh sáng neon!'
          : 'TẠM ĐƯỢC! Hãy canh sát vòng vàng hơn!';

    tricksRef.current += 1;
    scoreRef.current += pts;
    setTricks(tricksRef.current);
    setScore(scoreRef.current);
    setStatus(msg);

    if (tricksRef.current >= 6) {
      window.setTimeout(() => {
        finishRef.current(
          scoreRef.current,
          24,
          20,
          `Bạn đã biểu diễn 6 vòng quay Yoyo Phát Sáng Đêm Tokyo đạt ${scoreRef.current} điểm!`
        );
      }, 360);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        triggerYoyoTrick();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="space-y-4 text-center">
      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-slate-950 border border-slate-800 rounded-xl px-4 py-2">
        <span className="text-pink-300 font-bold">Nhịp Yoyo: {tricks}/6</span>
        <span className="text-amber-300 font-bold">Điểm: {score}</span>
      </div>

      <div className="relative h-52 rounded-xl bg-slate-950 border border-pink-500/40 flex flex-col items-center justify-center overflow-hidden">
        <div className="relative w-40 h-40 flex items-center justify-center">
          {/* Sweet-spot gold ring */}
          <div className="w-24 h-24 rounded-full border-4 border-amber-400/75" />
          {/* Pulsing neon ring */}
          <div
            className="absolute rounded-full border-4 border-pink-400"
            style={{ width: `${ringRadius * 1.6}px`, height: `${ringRadius * 1.6}px` }}
          />
          <div className="absolute w-10 h-10 rounded-full bg-cyan-400 border-2 border-white shadow-lg flex items-center justify-center text-xs font-black text-slate-950">
            YO
          </div>
        </div>
        <div className="text-xs font-semibold text-sky-200 mt-1">{status}</div>
      </div>

      <button
        type="button"
        onClick={triggerYoyoTrick}
        className="w-full py-3 rounded-xl bg-pink-500 hover:bg-pink-400 text-slate-950 font-black text-sm cursor-pointer active:scale-95"
      >
        Tung Chiêu Yoyo Sáng (Space)
      </button>
    </div>
  );
};
