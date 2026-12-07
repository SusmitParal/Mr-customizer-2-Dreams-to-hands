import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronRight,
  LayoutGrid,
  Sparkles,
  ArrowLeft,
  Loader2,
  Image as ImageIcon,
  Type,
  Palette,
  Save,
  X,
  Trash2,
  Check,
  Box,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { STUDIO_CATEGORIES } from '../data';
import {
  DesignPlacement,
  FontStyleKey,
  StudioDesign,
} from '../types';
import {
  saveStudioDesignToFirestore,
  deleteStudioDesignFromFirestore,
} from '../lib/firestore';
import {
  exportDesignCanvasBlob,
  loadImageElement,
  PLACEMENT_OPTIONS,
} from '../utils/designCanvas';
import { uploadDesignImage } from '../utils/uploadImage';
import { DesignCanvas2D } from './DesignCanvas2D';
import { StudioCanvas3D } from './StudioCanvas3D';
import { PhotoQuickControls, TextQuickControls } from './CustomizeControls';

const KEYCHAIN_SHAPES = [
  { id: 'circle', name: 'Circle' },
  { id: 'square', name: 'Square' },
  { id: 'heart', name: 'Heart' },
];

const BASE_COLORS = ['#FFFFFF', '#231F1C', '#AD603D', '#3B4252', '#E5DDD0', '#1E3A5F', '#2E5A44'];

interface StudioInitialConfig {
  category: string;
  keychainShape?: string;
  baseColor?: string;
  customText?: string;
  textColor?: string;
  fontStyle?: FontStyleKey;
  textSize?: number;
  placement?: DesignPlacement;
  photoX?: number;
  photoY?: number;
  photoScale?: number;
  photoRotation?: number;
  sourcePhotoUrl?: string;
}

interface StudioViewportProps {
  config: StudioInitialConfig;
  userId?: string | null;
  onBack: () => void;
  onNotify?: (msg: string) => void;
}

type StudioDrawerTab = 'none' | 'color' | 'photo' | 'text';

const StudioViewport: React.FC<StudioViewportProps> = ({
  config,
  userId,
  onBack,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [drawerTab, setDrawerTab] = useState<StudioDrawerTab>('none');

  const [keychainShape, setKeychainShape] = useState(config.keychainShape || 'circle');
  const [baseColor, setBaseColor] = useState(config.baseColor || '#FFFFFF');

  const [photoSrc, setPhotoSrc] = useState<string | null>(config.sourcePhotoUrl || null);
  const [sourcePhotoFile, setSourcePhotoFile] = useState<File | null>(null);
  const [uploadedSourceUrl, setUploadedSourceUrl] = useState<string | undefined>(config.sourcePhotoUrl);
  const [photoElement, setPhotoElement] = useState<HTMLImageElement | null>(null);
  const [photoX, setPhotoX] = useState(config.photoX ?? 0);
  const [photoY, setPhotoY] = useState(config.photoY ?? 0);
  const [photoScale, setPhotoScale] = useState(config.photoScale ?? 1);
  const [photoRotation, setPhotoRotation] = useState(config.photoRotation ?? 0);

  const [customText, setCustomText] = useState(config.customText || '');
  const [textColor, setTextColor] = useState(config.textColor || '#AD603D');
  const [fontStyle, setFontStyle] = useState<FontStyleKey>(config.fontStyle || 'sans');
  const [textSize, setTextSize] = useState(config.textSize ?? 64);
  const [placement, setPlacement] = useState<DesignPlacement>(config.placement || 'center');

  const [isSaving, setIsSaving] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!photoSrc) {
      setPhotoElement(null);
      return;
    }
    loadImageElement(photoSrc)
      .then((img) => {
        if (!cancelled) setPhotoElement(img);
      })
      .catch(() => {
        if (!cancelled) setPhotoElement(null);
      });
    return () => {
      cancelled = true;
    };
  }, [photoSrc]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current && objectUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const handleUploadLocalFile = (file: File) => {
    const nextUrl = URL.createObjectURL(file);
    if (objectUrlRef.current && objectUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    objectUrlRef.current = nextUrl;
    setSourcePhotoFile(file);
    setUploadedSourceUrl(undefined);
    setPhotoSrc(nextUrl);
    setSaveError(null);
  };

  const handleRemovePhoto = () => {
    if (objectUrlRef.current && objectUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSourcePhotoFile(null);
    setUploadedSourceUrl(undefined);
    setPhotoSrc(null);
    setPhotoElement(null);
    setPhotoX(0);
    setPhotoY(0);
    setPhotoScale(1);
    setPhotoRotation(0);
  };

  const handleSaveToCloud = async () => {
    if (!userId) {
      onNotify?.('Sign in via Profile to save your design to Firebase.');
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    setUploadStatus('Uploading design...');

    try {
      let nextSourcePhotoUrl = uploadedSourceUrl;
      if (sourcePhotoFile && !nextSourcePhotoUrl) {
        nextSourcePhotoUrl = await uploadDesignImage(sourcePhotoFile, 'sources');
        setUploadedSourceUrl(nextSourcePhotoUrl);
      }

      const compositedBlob = await exportDesignCanvasBlob(
        {
          category: config.category,
          baseColor,
          photoSrc,
          photoX,
          photoY,
          photoScale,
          photoRotation,
          text: customText,
          textColor,
          fontStyle,
          textSize,
          placement,
        },
        0.84
      );

      const designImageUrl = await uploadDesignImage(compositedBlob, 'designs');

      setUploadStatus('Saving to studio...');
      await saveStudioDesignToFirestore(userId, {
        category: config.category,
        keychainShape: config.category.toLowerCase().includes('key') ? keychainShape : undefined,
        baseColor,
        customText: customText.trim() || undefined,
        textColor,
        fontStyle,
        textSize,
        placement,
        photoX,
        photoY,
        photoScale,
        photoRotation,
        designImageUrl,
        sourcePhotoUrl: nextSourcePhotoUrl,
      });

      setSavedNotice(true);
      onNotify?.('Design uploaded & saved to your studio!');
      setTimeout(() => setSavedNotice(false), 2400);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Upload failed. Your local edits are safe — please try again.';
      setSaveError(msg);
      onNotify?.('Upload failed — local edits preserved.');
    } finally {
      setIsSaving(false);
      setUploadStatus(null);
    }
  };

  const isKeychain = config.category.toLowerCase().includes('key');

  return (
    <div className="flex-1 relative flex flex-col h-full overflow-hidden bg-[#14110F]">
      {/* Top Bar */}
      <div className="relative z-30 px-4 sm:px-6 pt-5 pb-3 flex flex-wrap justify-between items-center gap-3 border-b border-white/10 bg-[#14110F]/90 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 bg-white/8 border border-white/15 px-3.5 py-2 rounded-full text-white hover:bg-[#AD603D] hover:border-[#AD603D] transition-all active:scale-95 text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-white leading-tight">
              {config.category}
            </h2>
            <p className="text-[11px] font-medium text-white/55">
              {viewMode === '3d' ? 'Drag to orbit · Instant local canvas' : 'High-DPI 2D Mockup · 1024px'}
            </p>
          </div>
        </div>

        {/* 2D Mockup / 3D View Toggle */}
        <div className="flex items-center p-1 rounded-full bg-white/8 border border-white/15">
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
              viewMode === '2d' ? 'copper-btn' : 'text-white/70 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            2D Mockup
          </button>
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
              viewMode === '3d' ? 'copper-btn' : 'text-white/70 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            3D View
          </button>
        </div>
      </div>

      {/* Interactive Live Viewport (0 uploads while editing) */}
      <div className="flex-1 w-full relative overflow-hidden">
        {viewMode === '3d' ? (
          <StudioCanvas3D
            category={config.category}
            baseColor={baseColor}
            keychainShape={keychainShape}
            photoElement={photoElement}
            photoX={photoX}
            photoY={photoY}
            photoScale={photoScale}
            photoRotation={photoRotation}
            text={customText}
            textColor={textColor}
            fontStyle={fontStyle}
            textSize={textSize}
            placement={placement}
          />
        ) : (
          <div className="w-full h-full p-6 flex items-center justify-center">
            <div className="w-full max-w-md aspect-square rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-[#1C1714]">
              <DesignCanvas2D
                category={config.category}
                baseColor={baseColor}
                photoElement={photoElement}
                photoX={photoX}
                photoY={photoY}
                photoScale={photoScale}
                photoRotation={photoRotation}
                text={customText}
                textColor={textColor}
                fontStyle={fontStyle}
                textSize={textSize}
                placement={placement}
                showSafeGuide
              />
            </div>
          </div>
        )}

        {/* Quick Placement Pills floating neatly */}
        <div className="absolute top-3 right-4 z-20 flex items-center gap-1 p-1 rounded-full bg-black/55 backdrop-blur-md border border-white/12">
          {PLACEMENT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPlacement(opt.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                placement === opt.id ? 'copper-btn' : 'text-white/65 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Upload Failure Banner (preserves local edits) */}
        {saveError && (
          <div className="absolute top-14 inset-x-4 z-30 max-w-md mx-auto rounded-2xl bg-red-950/90 border border-red-400/40 px-4 py-3 text-xs text-red-100 flex items-start gap-2.5 backdrop-blur-md shadow-xl">
            <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-bold">Upload could not finish</p>
              <p className="text-red-200/90 mt-0.5 leading-snug">{saveError}</p>
            </div>
            <button
              type="button"
              onClick={() => setSaveError(null)}
              className="text-red-200 hover:text-white p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Drawer Overlay */}
        {drawerTab !== 'none' && (
          <div className="absolute inset-x-4 bottom-3 z-30 max-w-lg mx-auto max-h-[62vh] overflow-y-auto no-scrollbar rounded-3xl bg-[#1E1916]/96 border border-white/15 p-4 backdrop-blur-xl shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                {drawerTab === 'color'
                  ? 'Product Variant & Color'
                  : drawerTab === 'photo'
                  ? 'Photo & Placement'
                  : 'Text & Typography'}
              </span>
              <button
                type="button"
                onClick={() => setDrawerTab('none')}
                aria-label="Close panel"
                className="p-1.5 rounded-full bg-white/8 text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerTab === 'color' && (
              <div className="space-y-4">
                {isKeychain && (
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/60 block mb-2">
                      Keychain Shape
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {KEYCHAIN_SHAPES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setKeychainShape(s.id)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                            keychainShape === s.id
                              ? 'copper-btn border-transparent'
                              : 'bg-white/6 border-white/12 text-white/75 hover:text-white'
                          }`}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/60 block mb-2">
                    Base Color
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {BASE_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setBaseColor(col)}
                        aria-label={`Select color ${col}`}
                        className={`w-8 h-8 rounded-full border-2 transition-transform ${
                          baseColor === col ? 'border-[#CE8966] scale-110' : 'border-white/25'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {drawerTab === 'photo' && (
              <PhotoQuickControls
                hasPhoto={Boolean(photoSrc)}
                photoX={photoX}
                photoY={photoY}
                photoScale={photoScale}
                photoRotation={photoRotation}
                onUploadFile={handleUploadLocalFile}
                onRemovePhoto={handleRemovePhoto}
                onChange={(patch) => {
                  if (patch.photoX !== undefined) setPhotoX(patch.photoX);
                  if (patch.photoY !== undefined) setPhotoY(patch.photoY);
                  if (patch.photoScale !== undefined) setPhotoScale(patch.photoScale);
                  if (patch.photoRotation !== undefined) setPhotoRotation(patch.photoRotation);
                }}
                onResetTransforms={() => {
                  setPhotoX(0);
                  setPhotoY(0);
                  setPhotoScale(1);
                  setPhotoRotation(0);
                }}
                darkSurface
              />
            )}

            {drawerTab === 'text' && (
              <TextQuickControls
                text={customText}
                textColor={textColor}
                fontStyle={fontStyle}
                textSize={textSize}
                placement={placement}
                onChange={(patch) => {
                  if (patch.text !== undefined) setCustomText(patch.text);
                  if (patch.textColor !== undefined) setTextColor(patch.textColor);
                  if (patch.fontStyle !== undefined) setFontStyle(patch.fontStyle);
                  if (patch.textSize !== undefined) setTextSize(patch.textSize);
                  if (patch.placement !== undefined) setPlacement(patch.placement);
                }}
                darkSurface
              />
            )}
          </div>
        )}
      </div>

      {/* Bottom Dock */}
      <div className="relative z-30 px-4 sm:px-6 py-4 border-t border-white/10 bg-[#14110F]/95 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerTab((prev) => (prev === 'color' ? 'none' : 'color'))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
              drawerTab === 'color'
                ? 'copper-btn border-transparent'
                : 'bg-[#1E1916] border-white/15 text-white hover:border-[#CE8966]'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Color</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerTab((prev) => (prev === 'photo' ? 'none' : 'photo'))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
              drawerTab === 'photo'
                ? 'copper-btn border-transparent'
                : 'bg-[#1E1916] border-white/15 text-white hover:border-[#CE8966]'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>{photoSrc ? 'Photo ✓' : 'Photo'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerTab((prev) => (prev === 'text' ? 'none' : 'text'))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
              drawerTab === 'text'
                ? 'copper-btn border-transparent'
                : 'bg-[#1E1916] border-white/15 text-white hover:border-[#CE8966]'
            }`}
          >
            <Type className="w-4 h-4" />
            <span>{customText.trim() ? 'Text ✓' : 'Text'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleSaveToCloud}
          disabled={isSaving}
          className="px-5 py-2.5 copper-btn rounded-full text-xs font-bold flex items-center gap-2 shadow-lg disabled:opacity-65 ml-auto"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : savedNotice ? (
            <Check className="w-4 h-4" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{uploadStatus || (savedNotice ? 'Saved' : 'Save Design')}</span>
        </button>
      </div>
    </div>
  );
};

interface DesignerStudioProps {
  initialCategory?: string | null;
  userId?: string | null;
  savedDesigns?: StudioDesign[];
  categories?: string[];
  onNotify?: (msg: string) => void;
}

export const DesignerStudio: React.FC<DesignerStudioProps> = ({
  initialCategory = null,
  userId = null,
  savedDesigns = [],
  categories = STUDIO_CATEGORIES,
  onNotify,
}) => {
  const [selectedConfig, setSelectedConfig] = useState<StudioInitialConfig | null>(
    initialCategory ? { category: initialCategory } : null
  );

  useEffect(() => {
    if (initialCategory) {
      setSelectedConfig({ category: initialCategory });
    }
  }, [initialCategory]);

  const studioThemeClass = 'fixed inset-0 z-[100] bg-[#14110F] text-white flex flex-col no-scrollbar';

  const handleDeleteDesign = async (designId: string) => {
    if (!userId) return;
    try {
      await deleteStudioDesignFromFirestore(userId, designId);
      onNotify?.('Saved design removed.');
    } catch {
      onNotify?.('Could not remove design.');
    }
  };

  if (!selectedConfig) {
    return (
      <div className={studioThemeClass}>
        <div className="overflow-y-auto no-scrollbar pb-28 h-full">
          <div className="p-6 pt-10 flex justify-between items-center sticky top-0 bg-[#14110F]/90 backdrop-blur-xl z-40 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#AD603D]/15 flex items-center justify-center border border-[#AD603D]/30">
                <Sparkles className="w-5 h-5 text-[#CE8966]" />
              </div>
              <div>
                <h1 className="text-xl font-black tracking-tight text-white">3D Studio</h1>
                <p className="text-xs text-white/60">Instant local 2D/3D customizer · Zero upload until save</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('set-tab', { detail: 'home' }));
              }}
              aria-label="Close Studio"
              className="w-10 h-10 rounded-full bg-white/8 flex items-center justify-center border border-white/10 hover:bg-[#AD603D] transition-colors text-white/80 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 max-w-lg mx-auto space-y-8">
            {savedDesigns.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-white/60">
                  Saved in Firebase ({savedDesigns.length})
                </h2>
                <div className="space-y-2.5">
                  {savedDesigns.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#1E1916] border border-white/10"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedConfig({
                            category: d.category,
                            keychainShape: d.keychainShape,
                            baseColor: d.baseColor,
                            customText: d.customText,
                            textColor: d.textColor,
                            fontStyle: d.fontStyle,
                            textSize: d.textSize,
                            placement: d.placement,
                            photoX: d.photoX,
                            photoY: d.photoY,
                            photoScale: d.photoScale,
                            photoRotation: d.photoRotation,
                            sourcePhotoUrl: d.sourcePhotoUrl,
                          })
                        }
                        className="flex items-center gap-3 text-left flex-1 min-w-0"
                      >
                        {d.designImageUrl ? (
                          <img
                            src={d.designImageUrl}
                            alt={d.category}
                            className="w-10 h-10 rounded-xl object-cover border border-white/20 shrink-0"
                          />
                        ) : (
                          <span
                            className="w-10 h-10 rounded-xl border border-white/20 shrink-0"
                            style={{ backgroundColor: d.baseColor }}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{d.category}</p>
                          <p className="text-xs text-white/55 truncate">
                            {d.customText ? `“${d.customText}”` : 'Custom finish'}
                            {d.placement ? ` · ${d.placement}` : ''}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDesign(d.id)}
                        aria-label="Delete saved design"
                        className="p-2 text-white/50 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white/60">
                Studio Templates
              </h2>
              <div className="grid grid-cols-1 gap-2.5">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedConfig({ category })}
                    className="flex items-center justify-between p-4 rounded-2xl bg-[#1E1916] border border-white/10 hover:border-[#CE8966]/60 transition-all group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10">
                        <LayoutGrid className="w-4 h-4 text-[#CE8966]" />
                      </div>
                      <span className="text-sm font-bold text-white">{category}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/45 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={studioThemeClass}>
      <StudioViewport
        config={selectedConfig}
        userId={userId}
        onBack={() => setSelectedConfig(null)}
        onNotify={onNotify}
      />
    </div>
  );
};
