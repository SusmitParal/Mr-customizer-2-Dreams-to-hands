import React from 'react';
import { Upload, Trash2, RotateCcw } from 'lucide-react';
import { DesignPlacement, FontStyleKey } from '../types';
import {
  FONT_STYLE_OPTIONS,
  PLACEMENT_OPTIONS,
  TEXT_COLOR_PRESETS,
} from '../utils/designCanvas';

interface PhotoControlsProps {
  hasPhoto: boolean;
  photoX: number;
  photoY: number;
  photoScale: number;
  photoRotation: number;
  onUploadFile: (file: File) => void;
  onRemovePhoto: () => void;
  onChange: (patch: {
    photoX?: number;
    photoY?: number;
    photoScale?: number;
    photoRotation?: number;
  }) => void;
  onResetTransforms: () => void;
  darkSurface?: boolean;
}

export const PhotoQuickControls: React.FC<PhotoControlsProps> = ({
  hasPhoto,
  photoX,
  photoY,
  photoScale,
  photoRotation,
  onUploadFile,
  onRemovePhoto,
  onChange,
  onResetTransforms,
  darkSurface = false,
}) => {
  const cardCls = darkSurface
    ? 'bg-white/6 border-white/12 text-white'
    : 'bg-bg-secondary border-border-main text-text-main';
  const mutedCls = darkSurface ? 'text-white/60' : 'text-text-muted';

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <label
          className={`flex-1 flex items-center justify-center gap-2 h-11 rounded-xl border border-dashed cursor-pointer transition-colors text-xs font-bold ${
            darkSurface
              ? 'border-[#CE8966]/45 bg-white/5 text-white hover:border-[#CE8966]'
              : 'border-accent-border/45 bg-bg-secondary text-text-main hover:border-accent-primary'
          }`}
        >
          <Upload className="w-4 h-4 text-[#CE8966]" />
          <span>{hasPhoto ? 'Replace Photo (Local Preview)' : 'Upload Photo from Device'}</span>
          <input
            type="file"
            className="hidden"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
              e.target.value = '';
            }}
          />
        </label>

        {hasPhoto && (
          <button
            type="button"
            onClick={onRemovePhoto}
            aria-label="Remove photo"
            className={`h-11 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              darkSurface
                ? 'border-red-400/30 bg-red-500/12 text-red-300 hover:bg-red-500/20'
                : 'border-red-300 bg-red-50 text-red-600 hover:bg-red-100'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove Photo
          </button>
        )}
      </div>

      {hasPhoto && (
        <div className={`rounded-2xl border p-3.5 space-y-3 ${cardCls}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${mutedCls}`}>
              Photo Transform (Instant Local Memory)
            </span>
            <button
              type="button"
              onClick={onResetTransforms}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#CE8966] hover:underline"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className={mutedCls}>Position X</span>
                <span className="tabular-nums">{Math.round(photoX * 100)}%</span>
              </div>
              <input
                type="range"
                min={-0.8}
                max={0.8}
                step={0.02}
                value={photoX}
                onChange={(e) => onChange({ photoX: Number(e.target.value) })}
                className="w-full accent-[#AD603D]"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className={mutedCls}>Position Y</span>
                <span className="tabular-nums">{Math.round(photoY * 100)}%</span>
              </div>
              <input
                type="range"
                min={-0.8}
                max={0.8}
                step={0.02}
                value={photoY}
                onChange={(e) => onChange({ photoY: Number(e.target.value) })}
                className="w-full accent-[#AD603D]"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className={mutedCls}>Scale</span>
                <span className="tabular-nums">{Math.round(photoScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={2.2}
                step={0.05}
                value={photoScale}
                onChange={(e) => onChange({ photoScale: Number(e.target.value) })}
                className="w-full accent-[#AD603D]"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className={mutedCls}>Rotation</span>
                <span className="tabular-nums">{Math.round(photoRotation)}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={2}
                value={photoRotation}
                onChange={(e) => onChange({ photoRotation: Number(e.target.value) })}
                className="w-full accent-[#AD603D]"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};

interface TextControlsProps {
  text: string;
  textColor: string;
  fontStyle: FontStyleKey;
  textSize: number;
  placement: DesignPlacement;
  onChange: (patch: {
    text?: string;
    textColor?: string;
    fontStyle?: FontStyleKey;
    textSize?: number;
    placement?: DesignPlacement;
  }) => void;
  darkSurface?: boolean;
}

export const TextQuickControls: React.FC<TextControlsProps> = ({
  text,
  textColor,
  fontStyle,
  textSize,
  placement,
  onChange,
  darkSurface = false,
}) => {
  const inputCls = darkSurface
    ? 'bg-black/45 border-white/15 text-white placeholder:text-white/40 focus:border-[#CE8966]'
    : 'bg-bg-secondary border-border-main text-text-main placeholder:text-text-muted/60 focus:border-accent-primary';
  const mutedCls = darkSurface ? 'text-white/60' : 'text-text-muted';
  const pillIdleCls = darkSurface
    ? 'bg-white/6 border-white/12 text-white/75 hover:text-white'
    : 'bg-bg-secondary border-border-main text-text-muted hover:text-text-main';

  return (
    <div className="space-y-3.5">
      <div>
        <label className={`text-[11px] font-bold uppercase tracking-wider block mb-1.5 ${mutedCls}`}>
          Custom Text / Name
        </label>
        <input
          type="text"
          value={text}
          maxLength={120}
          onChange={(e) => onChange({ text: e.target.value })}
          placeholder="Type custom text or name..."
          className={`w-full h-11 rounded-xl border px-3.5 text-sm outline-none ${inputCls}`}
        />
      </div>

      <div>
        <span className={`text-[11px] font-bold uppercase tracking-wider block mb-2 ${mutedCls}`}>
          Placement
        </span>
        <div className="grid grid-cols-3 gap-2">
          {PLACEMENT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ placement: opt.id })}
              className={`h-9 rounded-xl border text-xs font-bold transition-all ${
                placement === opt.id ? 'copper-btn border-transparent' : pillIdleCls
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className={`text-[11px] font-bold uppercase tracking-wider block mb-2 ${mutedCls}`}>
          Text Color
        </span>
        <div className="flex flex-wrap gap-2">
          {TEXT_COLOR_PRESETS.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => onChange({ textColor: col })}
              aria-label={`Select text color ${col}`}
              className={`w-7 h-7 rounded-full border-2 transition-transform ${
                textColor === col ? 'border-[#CE8966] scale-110' : 'border-white/25'
              }`}
              style={{ backgroundColor: col }}
            />
          ))}
        </div>
      </div>

      <div>
        <span className={`text-[11px] font-bold uppercase tracking-wider block mb-2 ${mutedCls}`}>
          Font Style
        </span>
        <div className="flex flex-wrap gap-1.5">
          {FONT_STYLE_OPTIONS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChange({ fontStyle: f.id })}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                fontStyle === f.id ? 'copper-btn border-transparent' : pillIdleCls
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <label className="space-y-1 block">
        <div className="flex justify-between text-[11px] font-semibold">
          <span className={mutedCls}>Text Size</span>
          <span className={`tabular-nums ${darkSurface ? 'text-white' : 'text-text-main'}`}>
            {Math.round(textSize)}px
          </span>
        </div>
        <input
          type="range"
          min={28}
          max={128}
          step={2}
          value={textSize}
          onChange={(e) => onChange({ textSize: Number(e.target.value) })}
          className="w-full accent-[#AD603D]"
        />
      </label>
    </div>
  );
};
