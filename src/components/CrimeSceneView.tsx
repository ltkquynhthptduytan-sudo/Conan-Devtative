import React, { useEffect, useRef, useState } from 'react';
import { Hotspot, EvidenceItem, CaseData } from '../types';
import {
  Search,
  Sparkles,
  CheckCircle2,
  Key,
  Timer,
  MapPin,
  Clock,
  Layers,
  Box,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { conanAudio } from '../audio/conanSoundEngine';
import { CrimeScene3DCanvas } from './CrimeScene3DCanvas';

interface CrimeSceneViewProps {
  currentCase: CaseData;
  characterId?: string;
  hotspots: Hotspot[];
  evidenceList: EvidenceItem[];
  activeGlassesMode: boolean;
  onCollectEvidence: (evidenceId: string) => void;
  onOpenPuzzle: () => void;
  isPixelBWMode?: boolean;
}

export const CrimeSceneView: React.FC<CrimeSceneViewProps> = ({
  currentCase,
  characterId = 'CHAR_CONAN',
  hotspots,
  evidenceList,
  activeGlassesMode,
  onCollectEvidence,
  onOpenPuzzle,
  isPixelBWMode = false,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [selectedHotspot, setSelectedHotspot] = useState<Hotspot | null>(null);
  const [isInspecting, setIsInspecting] = useState<boolean>(false);
  const [activeSceneIndex, setActiveSceneIndex] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D');
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);
  const [isCssFullscreen, setIsCssFullscreen] = useState<boolean>(false);

  const isFullscreen = isNativeFullscreen || isCssFullscreen;

  useEffect(() => {
    const syncNativeFs = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as unknown as { webkitFullscreenElement?: Element | null }).webkitFullscreenElement ||
        null;
      const active = Boolean(fsEl);
      setIsNativeFullscreen(active);
      if (active) {
        setIsCssFullscreen(false);
      }
    };

    document.addEventListener('fullscreenchange', syncNativeFs);
    document.addEventListener('webkitfullscreenchange', syncNativeFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncNativeFs);
      document.removeEventListener('webkitfullscreenchange', syncNativeFs);
    };
  }, []);

  useEffect(() => {
    if (!isCssFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCssFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCssFullscreen]);

  const exitFullscreenIfActive = () => {
    setIsCssFullscreen(false);
    const fsEl =
      document.fullscreenElement ||
      (document as unknown as { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;
    if (fsEl) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else {
        const docWithWebkit = document as unknown as { webkitExitFullscreen?: () => void };
        docWithWebkit.webkitExitFullscreen?.();
      }
    }
  };

  const handleToggleFullscreen = () => {
    conanAudio.playBowtieDial();
    if (isFullscreen) {
      exitFullscreenIfActive();
      return;
    }

    const el = viewportRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (!el) return;

    const canNativeFs =
      document.fullscreenEnabled !== false &&
      (typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function');

    if (canNativeFs) {
      try {
        const req = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.();
        if (req && typeof (req as Promise<void>).catch === 'function') {
          (req as Promise<void>).catch(() => {
            setIsCssFullscreen(true);
          });
        }
        // Fallback if sandboxed iframe suppresses fullscreenchange without throwing
        window.setTimeout(() => {
          const fsNow =
            document.fullscreenElement ||
            (document as unknown as { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;
          if (!fsNow) {
            setIsCssFullscreen(true);
          }
        }, 160);
        return;
      } catch {
        setIsCssFullscreen(true);
        return;
      }
    }

    setIsCssFullscreen(true);
  };

  const defaultImage = currentCase.crimeSceneImage;

  const subScenes = currentCase.subScenes || [
    { id: 'SCENE_MAIN', name: 'Góc 1: Hiện Trường Chính', image: defaultImage, description: 'Hiện trường chính nơi xảy ra vụ án' },
    { id: 'SCENE_SUB_1', name: 'Góc 2: Ban Công / Mái Che', image: defaultImage, description: 'Khu vực phụ 1 khảo sát xung quanh' },
    { id: 'SCENE_SUB_2', name: 'Góc 3: Khu Vực Mật', image: defaultImage, description: 'Khu vực phụ 2 nơi giấu manh mối kín' },
  ];

  const activeSubScene = subScenes[activeSceneIndex] || subScenes[0];
  const crimeSceneImage = activeSubScene.image || defaultImage;

  // Filter hotspots belonging to the active sub-scene (for 2D fallback)
  const activeHotspots = hotspots.filter(h => (h.sceneIndex ?? 0) === activeSceneIndex);

  const handleHotspotClick = (hotspot: Hotspot) => {
    setSelectedHotspot(hotspot);
    setIsInspecting(true);
    conanAudio.playClueFound();
  };

  const isPuzzleTriggerHotspot = (hotspotId: string) => {
    return hotspotId === 'HOTSPOT_DESK_SAFE' || hotspotId === 'HOTSPOT_BOMB_CASING';
  };

  const handleConfirmCollect = () => {
    if (!selectedHotspot) return;

    if (isPuzzleTriggerHotspot(selectedHotspot.id)) {
      setIsInspecting(false);
      exitFullscreenIfActive();
      onOpenPuzzle();
      return;
    }

    if (selectedHotspot.evidenceIdGranted) {
      onCollectEvidence(selectedHotspot.evidenceIdGranted);
      conanAudio.playEpiphany();
    }
    setIsInspecting(false);
  };

  const discoveredCount = hotspots.filter(h => {
    if (!h.evidenceIdGranted) return false;
    const ev = evidenceList.find(e => e.id === h.evidenceIdGranted);
    return ev && ev.collected;
  }).length;

  return (
    <div className="relative w-full min-h-[calc(100vh-65px)] bg-slate-950 p-1.5 sm:p-3 flex flex-col pb-24 lg:pb-16">
      {/* Top Banner / Case HUD */}
      <div className="mb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 sm:p-3 bg-slate-900/90 border border-slate-800 rounded-xl shadow-lg">
        <div className="flex-1 min-w-[200px]">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-red-400 font-mono font-bold tracking-wider">
            <span className="px-1.5 py-0.5 bg-red-950/60 border border-red-500/40 rounded">
              VỤ ÁN #{currentCase.caseNumber}
            </span>
            <span className="px-1.5 py-0.5 bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 rounded">
              3D STYLIZED
            </span>
            <span className="text-slate-400 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-red-400 shrink-0" />
              <span className="truncate max-w-[140px] sm:max-w-none">{currentCase.crimeLocation}</span>
            </span>
            <span className="text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400 shrink-0" />
              {currentCase.timeOfDeath}
            </span>
          </div>
          <h1 className="text-sm sm:text-base md:text-lg font-bold text-white tracking-wide mt-0.5 flex items-center gap-2">
            <span>{currentCase.title}</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
          {/* 3D / 2D Mode Switcher */}
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('3D')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                viewMode === '3D'
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D</span>
            </button>
            <button
              onClick={() => setViewMode('2D')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                viewMode === '2D'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>2D</span>
            </button>
          </div>

          {/* Fullscreen Toggle Button */}
          <button
            onClick={handleToggleFullscreen}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold border transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
              isFullscreen
                ? 'bg-cyan-600 border-cyan-400 text-white shadow-md'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200 hover:text-white'
            }`}
            title={isFullscreen ? 'Thu nhỏ màn hình (Esc / F)' : 'Mở rộng toàn màn hình (F)'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-white shrink-0" />
            ) : (
              <Maximize2 className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
            <span>{isFullscreen ? 'Thu Nhỏ' : 'Toàn Màn Hình'}</span>
          </button>

          {/* Quick Puzzle button */}
          <button
            onClick={() => {
              exitFullscreenIfActive();
              onOpenPuzzle();
            }}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-lg text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
            title="Mở giải đố khẩn cấp thời gian thực"
          >
            <Timer className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Giải Đố <span className="hidden sm:inline">Thời Gian Thực</span></span>
          </button>

          <div className="flex items-center gap-2 text-right">
            <div>
              <div className="text-[10px] sm:text-xs text-slate-400">Tiến độ</div>
              <div className="font-mono text-xs sm:text-sm font-bold text-red-400">
                {discoveredCount}/{hotspots.length}
              </div>
            </div>
            <div className="w-16 sm:w-24 bg-slate-800 h-2.5 rounded-full overflow-hidden border border-slate-700">
              <div
                className="bg-gradient-to-r from-red-600 to-amber-500 h-full transition-all duration-500 rounded-full"
                style={{ width: `${hotspots.length > 0 ? (discoveredCount / hotspots.length) * 100 : 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Scene Switcher Tabs (3 Cảnh cho mỗi hiện trường) */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 p-1.5 sm:p-2 border border-slate-800 rounded-xl">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none w-full sm:w-auto">
          {subScenes.map((sub, idx) => (
            <button
              key={sub.id}
              onClick={() => {
                setActiveSceneIndex(idx);
                conanAudio.playClueFound();
              }}
              className={`px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeSceneIndex === idx
                  ? 'bg-red-600 text-white border-red-500 shadow-md shadow-red-950/40 font-mono'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
            >
              <Layers className={`w-3.5 h-3.5 ${activeSceneIndex === idx ? 'text-amber-300' : 'text-slate-500'}`} />
              <span>{sub.name}</span>
            </button>
          ))}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400 font-mono italic">
          <span>📍 {activeSubScene.description}</span>
        </div>
      </div>

      {/* Main Crime Scene Interactive Viewport (Supports Native + CSS Expanded Fullscreen) */}
      <div
        ref={viewportRef}
        className={
          isCssFullscreen && !isNativeFullscreen
            ? 'fixed inset-0 z-[45] w-screen h-[100dvh] bg-slate-950 overflow-hidden select-none'
            : isNativeFullscreen
              ? 'relative w-full h-full bg-slate-950 overflow-hidden select-none'
              : 'relative w-full h-[calc(100vh-195px)] min-h-[540px] sm:min-h-[620px] lg:min-h-[680px] rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950 select-none'
        }
      >
        {viewMode === '3D' ? (
          <CrimeScene3DCanvas
            caseId={currentCase.id}
            characterId={characterId}
            hotspots={hotspots}
            evidenceList={evidenceList}
            activeSceneIndex={activeSceneIndex}
            activeGlassesMode={activeGlassesMode}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onSelectHotspot={handleHotspotClick}
            onChangeSceneIndex={(idx) => setActiveSceneIndex(idx)}
          />
        ) : (
          <>
            <img
              src={crimeSceneImage}
              alt={`Hiện trường ${currentCase.title}`}
              referrerPolicy="no-referrer"
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.dataset.fallbackTried) {
                  target.dataset.fallbackTried = 'true';
                  if (typeof currentCase.crimeSceneImage === 'string' && currentCase.crimeSceneImage) {
                    target.src = currentCase.crimeSceneImage;
                  }
                }
              }}
              className={`w-full h-full object-cover transition-all duration-700 select-none ${
                isPixelBWMode ? 'pixel-monochrome pixelated contrast-200 brightness-110' : ''
              } ${
                activeGlassesMode ? 'brightness-75 contrast-125 saturate-150 filter hue-rotate-15' : ''
              }`}
            />

            {/* Top-Right Fullscreen Button for 2D Scene Mode */}
            <button
              onClick={handleToggleFullscreen}
              className={`absolute top-3 right-3 z-30 flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold shadow-xl cursor-pointer transition-colors touch-manipulation whitespace-nowrap shrink-0 ${
                isFullscreen
                  ? 'bg-cyan-600 border-cyan-300 text-white'
                  : 'bg-slate-950/90 border-slate-700 text-slate-100 hover:border-cyan-400'
              }`}
              title={isFullscreen ? 'Thu nhỏ màn hình' : 'Toàn màn hình'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-white shrink-0" />
              ) : (
                <Maximize2 className="w-4 h-4 text-cyan-400 shrink-0" />
              )}
              <span>{isFullscreen ? 'Thu Nhỏ' : 'Toàn Màn Hình'}</span>
            </button>

            {activeGlassesMode && (
              <div className="absolute inset-0 bg-blue-950/30 mix-blend-screen pointer-events-none flex flex-col justify-between p-3 sm:p-4">
                <div className="flex justify-between items-center text-[10px] sm:text-xs font-mono text-cyan-400 bg-slate-950/90 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-cyan-500/40 w-fit">
                  <span>KÍNH LUMINOL & CẢM BIẾN NHIỆT BẬT</span>
                </div>
                <div className="text-right text-[10px] font-mono text-cyan-300 bg-slate-950/90 px-2.5 py-1 rounded border border-cyan-500/40 w-fit self-end">
                  HIỂN THỊ DẤU VẾT HÓA CHẤT & BẰNG CHỨNG
                </div>
              </div>
            )}

            {activeHotspots.map((hotspot) => {
              const isCollected = hotspot.evidenceIdGranted
                ? evidenceList.find(e => e.id === hotspot.evidenceIdGranted)?.collected
                : false;

              return (
                <button
                  key={hotspot.id}
                  onClick={() => handleHotspotClick(hotspot)}
                  style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 group z-20 focus:outline-none cursor-pointer p-2 touch-manipulation"
                  title={hotspot.title}
                >
                  <div
                    className={`w-11 h-11 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all ${
                      isCollected
                        ? 'bg-emerald-500/40 border-2 border-emerald-400 shadow-md shadow-emerald-500/30'
                        : 'bg-red-600/60 border-2 border-red-500 shadow-lg shadow-red-600/80'
                    }`}
                  >
                    {isCollected ? (
                      <CheckCircle2 className="w-5 h-5 sm:w-4 sm:h-4 text-emerald-300" />
                    ) : (
                      <Search className="w-5 h-5 sm:w-4 sm:h-4 text-white" />
                    )}
                  </div>

                  <div className="hidden group-hover:block absolute left-1/2 -translate-x-1/2 bottom-full mb-2 whitespace-nowrap px-2.5 py-1 bg-slate-900/95 text-[11px] text-white rounded-lg shadow-xl border border-slate-700 pointer-events-none z-30">
                    <div className="font-bold text-red-400">{hotspot.title}</div>
                    <div className="text-[10px] text-slate-300">
                      {isCollected ? '✓ Đã thu thập' : 'Nhấp để khảo sát'}
                    </div>
                  </div>
                </button>
              );
            })}
          </>
        )}

        {/* Slim Crime tape visual bar on bottom edge */}
        <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 bg-yellow-400 text-slate-950 font-black text-[9px] sm:text-[10px] tracking-widest py-0.5 px-3 flex justify-between select-none opacity-95 shadow-md">
          <span>POLICE LINE</span>
          <span className="hidden sm:inline">SỞ CẢNH SÁT METROPOLITAN TOKYO - KHU VỰC PHONG TỎA</span>
          <span>KEEP OUT</span>
        </div>

        {/* Inspection Modal rendered inside viewport so it works cleanly in native Fullscreen too */}
        {isInspecting && selectedHotspot && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
            <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 text-slate-100">
              <div className="flex items-start justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-red-600/20 rounded-xl border border-red-500/30">
                    <Search className="w-6 h-6 text-red-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">{selectedHotspot.title}</h3>
                    <p className="text-xs text-slate-400 font-mono">Khảo sát chi tiết hiện trường</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsInspecting(false)}
                  className="text-slate-400 hover:text-white p-1 rounded-lg text-lg cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="my-5 p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
                <p className="text-sm text-slate-200 leading-relaxed">
                  {selectedHotspot.description}
                </p>

                <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-950/30 p-2.5 rounded-lg border border-amber-500/30">
                  <Sparkles className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>{selectedHotspot.promptToInspect}</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleConfirmCollect}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-600 hover:bg-red-500 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-red-950/40 cursor-pointer"
                >
                  {isPuzzleTriggerHotspot(selectedHotspot.id) ? (
                    <>
                      <Key className="w-4 h-4" />
                      <span>Bắt Đầu Giải Mã Thời Gian Thực!</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Lưu Vào Sổ Tang Chứng</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => setIsInspecting(false)}
                  className="px-5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-sm rounded-xl transition-all cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
