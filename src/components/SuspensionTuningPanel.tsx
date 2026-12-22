import React from 'react';
import { Sliders, X, Zap } from 'lucide-react';
import {
  computeSuspensionSpecs,
  SUSPENSION_PRESETS,
  SuspensionConfig,
} from '../data/suspensionData';

interface SuspensionTuningPanelProps {
  config: SuspensionConfig;
  onChange: (next: SuspensionConfig) => void;
  onTestBounce: () => void;
  onClose: () => void;
}

export const SuspensionTuningPanel: React.FC<SuspensionTuningPanelProps> = ({
  config,
  onChange,
  onTestBounce,
  onClose,
}) => {
  const specs = computeSuspensionSpecs(config);
  const liftNorm = config.liftCm / 45;
  const travelNorm = (config.travelCm - 10) / 30;
  const stiffNorm = (config.springStiffness - 20) / 80;

  // Dynamic SVG coilover geometry reflecting live tuning
  const shockTopY = 20;
  const shockBotY = 128 + liftNorm * 32; // Taller shock as lift increases!
  const springStartY = 44;
  const springEndY = shockBotY - 22;
  const numCoils = Math.round(5 + stiffNorm * 4);
  const strokeW = 4.2 + stiffNorm * 3.8;
  const coilPoints: string[] = [];
  for (let i = 0; i <= numCoils * 2; i++) {
    const t = i / (numCoils * 2);
    const y = springStartY + (springEndY - springStartY) * t;
    const x = i === 0 || i === numCoils * 2 ? 40 : i % 2 === 1 ? 24 : 56;
    coilPoints.push(`${x},${y.toFixed(1)}`);
  }

  return (
    <div className="pointer-events-auto w-[310px] sm:w-[336px] max-h-[calc(100vh-140px)] overflow-y-auto bg-slate-950/95 border border-amber-500/50 rounded-2xl shadow-2xl p-3.5 text-slate-100 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40">
            <Sliders className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="text-xs font-black tracking-wide text-amber-300 uppercase">
              Độ Giảm Xóc 4×4
            </div>
            <div className="text-[10px] text-slate-400">
              Cập nhật trực tiếp lên khung gầm xe (Phím U)
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          aria-label="Đóng bảng độ giảm xóc"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-2 gap-1.5">
        {SUSPENSION_PRESETS.map((preset) => {
          const active = config.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onChange({
                  presetId: preset.id,
                  ...preset.config,
                })
              }
              className={`text-left px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div className="text-[11px] font-black leading-tight">{preset.name}</div>
              <div className="text-[9px] text-slate-400">{preset.badge}</div>
            </button>
          );
        })}
      </div>

      {/* Visual Coilover Diagram + Live Stats */}
      <div className="flex items-center gap-3 bg-slate-900/85 border border-slate-800 rounded-xl p-2.5">
        <svg viewBox="0 0 80 175" className="w-[70px] h-[146px] shrink-0">
          {/* Top Mount */}
          <rect x="26" y={shockTopY - 8} width="28" height="10" rx="3" fill="#475569" />
          <circle cx="40" cy={shockTopY - 3} r="3" fill="#0f172a" />
          {/* Inner Piston Shaft */}
          <rect x="36" y={shockTopY} width="8" height={shockBotY - shockTopY - 12} fill="#cbd5e1" />
          {/* Reservoir / Damper Body */}
          <rect
            x="29"
            y={shockTopY + 12}
            width="22"
            height={28 + travelNorm * 18}
            rx="4"
            fill="#1e293b"
            stroke="#64748b"
            strokeWidth="1.5"
          />
          {/* External Bypass Piggyback Reservoir */}
          <rect
            x="56"
            y={shockTopY + 14}
            width="10"
            height={24 + config.damping * 0.14}
            rx="4"
            fill={config.coilColor}
            opacity="0.88"
          />
          <line
            x1="51"
            y1={shockTopY + 20}
            x2="56"
            y2={shockTopY + 20}
            stroke="#94a3b8"
            strokeWidth="2.5"
          />
          {/* Coil Spring */}
          <polyline
            points={coilPoints.join(' ')}
            fill="none"
            stroke={config.coilColor}
            strokeWidth={strokeW}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Lower Spring Perch */}
          <rect x="20" y={springEndY} width="40" height="7" rx="2" fill="#334155" />
          {/* Bottom Axle Eyelet */}
          <rect x="31" y={shockBotY - 14} width="18" height="16" rx="4" fill="#475569" />
          <circle cx="40" cy={shockBotY - 5} r="4" fill="#0f172a" />
        </svg>

        <div className="flex-1 space-y-2 text-[10px]">
          <StatBar label="Độ êm ổ gà" value={specs.comfortScore} color="bg-emerald-400" />
          <StatBar label="Vượt đá 62m" value={specs.crawlerScore} color="bg-cyan-400" />
          <StatBar label="Độ ổn định cua" value={specs.stabilityScore} color="bg-amber-400" />
          <button
            type="button"
            onClick={onTestBounce}
            className="w-full mt-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer active:scale-95"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Nhún Thử Phuộc</span>
          </button>
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-2.5 text-[11px]">
        <TuningSlider
          label="Nâng gầm (Lift Kit)"
          valueText={`+${config.liftCm} cm`}
          value={config.liftCm}
          min={0}
          max={45}
          step={1}
          onChange={(liftCm) => onChange({ ...config, presetId: 'CUSTOM', liftCm })}
        />
        <TuningSlider
          label="Hành trình phuộc (Travel)"
          valueText={`${config.travelCm} cm`}
          value={config.travelCm}
          min={10}
          max={40}
          step={1}
          onChange={(travelCm) => onChange({ ...config, presetId: 'CUSTOM', travelCm })}
        />
        <TuningSlider
          label="Độ cứng lò xo"
          valueText={`${config.springStiffness}%`}
          value={config.springStiffness}
          min={20}
          max={100}
          step={1}
          onChange={(springStiffness) =>
            onChange({ ...config, presetId: 'CUSTOM', springStiffness })
          }
        />
        <TuningSlider
          label="Giảm chấn (Damping)"
          valueText={`${config.damping}%`}
          value={config.damping}
          min={20}
          max={100}
          step={1}
          onChange={(damping) => onChange({ ...config, presetId: 'CUSTOM', damping })}
        />
      </div>

      {/* Spring Color Swatches */}
      <div className="flex items-center justify-between pt-1 border-t border-slate-800">
        <span className="text-[10px] text-slate-400 font-bold">Màu lò xo</span>
        <div className="flex items-center gap-1.5">
          {['#facc15', '#f97316', '#ef4444', '#06b6d4', '#10b981', '#e2e8f0'].map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onChange({ ...config, coilColor: hex })}
              className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                config.coilColor === hex ? 'border-white scale-110' : 'border-slate-700'
              }`}
              style={{ backgroundColor: hex }}
              aria-label={`Chọn màu lò xo ${hex}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

const StatBar: React.FC<{ label: string; value: number; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="space-y-0.5">
    <div className="flex items-center justify-between font-mono font-bold">
      <span className="text-slate-300">{label}</span>
      <span className="text-white tabular-nums">{value}</span>
    </div>
    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
      <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${value}%` }} />
    </div>
  </div>
);

const TuningSlider: React.FC<{
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}> = ({ label, valueText, value, min, max, step, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between font-bold">
      <span className="text-slate-200">{label}</span>
      <span className="font-mono tabular-nums text-amber-300">{valueText}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
    />
  </div>
);
