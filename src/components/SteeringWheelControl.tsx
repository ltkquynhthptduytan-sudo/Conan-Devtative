import React, { useEffect, useRef, useState } from 'react';

interface SteeringWheelControlProps {
  /** Called with continuous analog steering in [-1, 1]: +1 = full left, -1 = full right */
  onSteerChange: (steerValue: number) => void;
  /** External steer value (e.g. from keyboard A/D) used to animate wheel when not dragging */
  externalSteer?: number;
  size?: number;
}

export const SteeringWheelControl: React.FC<SteeringWheelControlProps> = ({
  onSteerChange,
  externalSteer = 0,
  size = 138,
}) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [dragSteer, setDragSteer] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastAngle: number;
    wheelAngleDeg: number;
  }>({
    active: false,
    pointerId: null,
    lastAngle: 0,
    wheelAngleDeg: 0,
  });

  const onSteerChangeRef = useRef(onSteerChange);
  onSteerChangeRef.current = onSteerChange;

  const MAX_LOCK_DEG = 135;

  const getPointerAngle = (clientX: number, clientY: number): number => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    return Math.atan2(clientY - cy, clientX - cx);
  };

  useEffect(() => {
    return () => {
      onSteerChangeRef.current(0);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const el = wheelRef.current;
    if (!el) return;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }

    const startAng = getPointerAngle(e.clientX, e.clientY);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastAngle: startAng,
      wheelAngleDeg: -dragSteer * MAX_LOCK_DEG,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active || ds.pointerId !== e.pointerId) return;
    e.preventDefault();

    const curAng = getPointerAngle(e.clientX, e.clientY);
    let deltaRad = curAng - ds.lastAngle;
    if (deltaRad > Math.PI) deltaRad -= Math.PI * 2;
    if (deltaRad < -Math.PI) deltaRad += Math.PI * 2;
    ds.lastAngle = curAng;

    const nextDeg = Math.max(
      -MAX_LOCK_DEG,
      Math.min(MAX_LOCK_DEG, ds.wheelAngleDeg + (deltaRad * 180) / Math.PI * 1.25)
    );
    ds.wheelAngleDeg = nextDeg;

    // Positive clockwise rotation (+deg) = turn RIGHT (-steer), CCW (-deg) = turn LEFT (+steer)
    const steer = Math.max(-1, Math.min(1, -nextDeg / MAX_LOCK_DEG));
    setDragSteer(steer);
    onSteerChangeRef.current(steer);
  };

  const releaseWheel = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    try {
      wheelRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    ds.active = false;
    ds.pointerId = null;
    ds.wheelAngleDeg = 0;
    setIsDragging(false);
    setDragSteer(0);
    onSteerChangeRef.current(0);
  };

  const shownSteer = isDragging ? dragSteer : externalSteer;
  const rotationDeg = -shownSteer * MAX_LOCK_DEG;
  const pct = Math.round(Math.abs(shownSteer) * 100);

  return (
    <div className="flex flex-col items-center gap-1 select-none touch-none">
      <div
        ref={wheelRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={releaseWheel}
        onPointerCancel={releaseWheel}
        style={{ width: size, height: size }}
        className={`relative rounded-full cursor-grab active:cursor-grabbing flex items-center justify-center touch-none shadow-2xl ${
          isDragging ? 'scale-[1.03]' : ''
        } transition-transform duration-75`}
        aria-label="Vô lăng điều khiển xe"
      >
        {/* Outer Lock Indicator Ring */}
        <div className="absolute inset-0 rounded-full border-2 border-slate-700/80 bg-slate-950/75" />

        {/* Rotating Sports Steering Wheel SVG */}
        <svg
          viewBox="0 0 120 120"
          className="w-full h-full drop-shadow-lg"
          style={{
            transform: `rotate(${rotationDeg.toFixed(1)}deg)`,
            transition: isDragging ? 'none' : 'transform 120ms ease-out',
          }}
        >
          {/* Outer Rim */}
          <circle
            cx="60"
            cy="60"
            r="49"
            fill="none"
            stroke="#0f172a"
            strokeWidth="14"
          />
          <circle
            cx="60"
            cy="60"
            r="49"
            fill="none"
            stroke="#334155"
            strokeWidth="10"
          />
          {/* Left & Right Alcantara Grip Patches */}
          <path
            d="M 15 41 A 49 49 0 0 0 15 79"
            fill="none"
            stroke="#1e293b"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 105 41 A 49 49 0 0 1 105 79"
            fill="none"
            stroke="#1e293b"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Red 12-o'clock Racing Centering Stripe */}
          <rect x="56.5" y="5" width="7" height="12" rx="2" fill="#ef4444" />

          {/* 3 Metallic Spokes */}
          <path d="M 17 56 L 45 56 L 45 64 L 17 64 Z" fill="#64748b" />
          <path d="M 75 56 L 103 56 L 103 64 L 75 64 Z" fill="#64748b" />
          <path d="M 55 75 L 65 75 L 64 103 L 56 103 Z" fill="#475569" />

          {/* Center Horn Hub */}
          <circle cx="60" cy="60" r="18" fill="#0f172a" stroke="#94a3b8" strokeWidth="2.2" />
          <circle cx="60" cy="60" r="11" fill="#dc2626" />
          <polygon points="60,52 66,64 54,64" fill="#f8fafc" opacity="0.92" />
        </svg>
      </div>

      {/* Live Angle Label */}
      <div className="px-2 py-0.5 rounded-md bg-slate-950/90 border border-slate-700 text-[10px] font-mono font-bold text-slate-300">
        {pct < 4
          ? 'VÔ LĂNG · THẲNG'
          : shownSteer > 0
            ? `◀ TRÁI ${pct}%`
            : `PHẢI ${pct}% ▶`}
      </div>
    </div>
  );
};
