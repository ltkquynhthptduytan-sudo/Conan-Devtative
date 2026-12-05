import React, { useState } from 'react';
import {
  ShaderPresetMode,
  ShaderSettings,
  DEFAULT_SHADER_SETTINGS,
  UNITY_URP_SHADER_CODE,
  UNITY_WALK_CONTROLLER_CS,
} from '../three/customShaders';
import { Sparkles, Sliders, Code2, Copy, Check, RotateCcw, Layers, X } from 'lucide-react';

interface UnityShaderPackModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ShaderSettings;
  onUpdateSettings: (next: ShaderSettings) => void;
}

const PRESETS: Array<{
  id: ShaderPresetMode;
  title: string;
  desc: string;
  badge: string;
}> = [
  {
    id: 'UNITY_URP',
    title: 'Unity URP (Bloom + ACES)',
    desc: 'Ánh sáng PBR chuẩn Unity URP kết hợp UnrealBloom và tia sáng Volumetric God-Rays.',
    badge: 'Mặc định',
  },
  {
    id: 'ANIME_TOON',
    title: 'Anime Cel-Shader',
    desc: 'Phân tầng sáng tối kiểu hoạt hình Conan kèm viền mực Sobel và Rim Light nổi bật.',
    badge: 'Anime',
  },
  {
    id: 'DETECTIVE_NOIR',
    title: 'Detective Noir (Đỏ & UV)',
    desc: 'Đơn sắc điện ảnh tương phản cao, giữ nguyên màu đỏ tang chứng và xanh UV Luminol.',
    badge: 'Noir',
  },
];

export const UnityShaderPackModal: React.FC<UnityShaderPackModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'LIVE' | 'UNITY_CODE'>('LIVE');
  const [copiedKey, setCopiedKey] = useState<'SHADER' | 'CSHARP' | null>(null);

  if (!isOpen) return null;

  const handleCopy = async (text: string, key: 'SHADER' | 'CSHARP') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-950 border border-cyan-500/40 text-cyan-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">Unity URP &amp; Custom GLSL Shaders</h3>
              <p className="text-xs text-slate-400">
                Tinh chỉnh Post-Processing, Shader thời gian thực &amp; xuất mã nguồn Unity
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 px-5 gap-2 pt-2">
          <button
            onClick={() => setActiveTab('LIVE')}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-t-lg border-b-2 transition-colors cursor-pointer ${
              activeTab === 'LIVE'
                ? 'border-cyan-400 text-cyan-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Cấu Hình Shader Trực Tiếp</span>
          </button>
          <button
            onClick={() => setActiveTab('UNITY_CODE')}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-t-lg border-b-2 transition-colors cursor-pointer ${
              activeTab === 'UNITY_CODE'
                ? 'border-amber-400 text-amber-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Mã Nguồn Unity (.shader &amp; C#)</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5 text-slate-200">
          {activeTab === 'LIVE' ? (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    Chọn Chế Độ Shader Rendering
                  </span>
                  <button
                    onClick={() => onUpdateSettings(DEFAULT_SHADER_SETTINGS)}
                    className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Mặc định</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PRESETS.map((p) => {
                    const selected = settings.preset === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => onUpdateSettings({ ...settings, preset: p.id })}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-cyan-950/60 border-cyan-400 ring-1 ring-cyan-400'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-white">{p.title}</span>
                        </div>
                        <span className="inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-800 text-cyan-300 mb-1.5">
                          {p.badge}
                        </span>
                        <p className="text-[11px] text-slate-400 leading-snug">{p.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 p-4 rounded-xl bg-slate-950/80 border border-slate-800">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-200">Cường độ Bloom Phát Sáng (UnrealBloom)</span>
                    <span className="font-mono text-cyan-300">{settings.bloomStrength.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.65"
                    step="0.02"
                    value={settings.bloomStrength}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, bloomStrength: parseFloat(e.target.value) })
                    }
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-200">Tia Sáng Volumetric (God-Rays Shader)</span>
                    <span className="font-mono text-amber-300">{settings.lightShaftIntensity.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.9"
                    step="0.05"
                    value={settings.lightShaftIntensity}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, lightShaftIntensity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-200">Viền Sáng Nhân Vật (Unity Rim Fresnel)</span>
                    <span className="font-mono text-emerald-300">{settings.rimIntensity.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.9"
                    step="0.05"
                    value={settings.rimIntensity}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, rimIntensity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800 bg-slate-900">
                  <span className="text-xs font-mono font-bold text-cyan-300">
                    ConanURPLuminol.shader (Unity URP HLSL)
                  </span>
                  <button
                    onClick={() => handleCopy(UNITY_URP_SHADER_CODE, 'SHADER')}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-white cursor-pointer"
                  >
                    {copiedKey === 'SHADER' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'SHADER' ? 'Đã chép' : 'Sao chép'}</span>
                  </button>
                </div>
                <pre className="p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-52 leading-relaxed">
                  {UNITY_URP_SHADER_CODE}
                </pre>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800 bg-slate-900">
                  <span className="text-xs font-mono font-bold text-amber-300">
                    DetectiveWalkController.cs (Unity C# Walk &amp; Inspect)
                  </span>
                  <button
                    onClick={() => handleCopy(UNITY_WALK_CONTROLLER_CS, 'CSHARP')}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-white cursor-pointer"
                  >
                    {copiedKey === 'CSHARP' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'CSHARP' ? 'Đã chép' : 'Sao chép'}</span>
                  </button>
                </div>
                <pre className="p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-52 leading-relaxed">
                  {UNITY_WALK_CONTROLLER_CS}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
