import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  X,
  Crop,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Loader2,
  AlertCircle,
  Sparkles,
  Box,
  Image as ImageIcon,
} from 'lucide-react';
import {
  Customization,
  FontStyleKey,
  Product,
  TextAlignment,
} from '../types';
import {
  DESIGN_CANVAS_SIZE,
  FONT_STYLE_OPTIONS,
  PERSONALIZE_BG_SWATCHES,
  TEXT_COLOR_PRESETS,
  exportPersonalizeLayoutBlob,
  loadImageElement,
  renderPersonalizeLayoutCanvas,
  resolveBackgroundSwatch,
} from '../utils/designCanvas';
import { uploadDesignImage } from '../utils/uploadImage';
import { ImageCropModal } from './ImageCropModal';
import { StudioCanvas3D } from './StudioCanvas3D';

type WizardStep = 'upload' | 'layout' | 'preview3d';

interface PhotoSlotState {
  originalUrl?: string;
  originalFile?: File;
  croppedUrl?: string;
  croppedBlob?: Blob;
  remoteUrl?: string;
}

interface PersonalizeFlowProps {
  product: Product;
  initialCustomization?: Customization;
  initialQuantity?: number;
  onClose: () => void;
  onComplete: (customization: Customization, quantity: number) => void;
}

function getProductNoun(product: Product): string {
  const combined = `${product.category} ${product.name}`.toLowerCase();
  if (combined.includes('mug')) return 'Mug';
  if (combined.includes('cushion') || combined.includes('pillow')) return 'Cushion';
  if (combined.includes('hoodie')) return 'Hoodie';
  if (combined.includes('shirt') || combined.includes('tee')) return 'T-Shirt';
  if (combined.includes('frame')) return 'Frame';
  if (combined.includes('phone') || combined.includes('case')) return 'Phone Case';
  if (combined.includes('bottle')) return 'Bottle';
  if (combined.includes('cap')) return 'Cap';
  if (combined.includes('key')) return 'Keychain';
  return product.category || 'Item';
}

export const PersonalizeFlow: React.FC<PersonalizeFlowProps> = ({
  product,
  initialCustomization,
  initialQuantity = 1,
  onClose,
  onComplete,
}) => {
  const productNoun = useMemo(() => getProductNoun(product), [product]);
  const initialImg =
    initialCustomization?.overlayImage || initialCustomization?.sourcePhotoUrl || undefined;

  const [step, setStep] = useState<WizardStep>(
    initialImg || initialCustomization?.text?.trim() ? 'layout' : 'upload'
  );
  const [imageCount, setImageCount] = useState<1 | 2 | 3>(
    initialCustomization?.imageCount || 1
  );
  const [slots, setSlots] = useState<PhotoSlotState[]>(() => {
    const arr: PhotoSlotState[] = [{}, {}, {}];
    if (initialImg) {
      arr[0] = {
        originalUrl: initialImg,
        croppedUrl: initialImg,
        remoteUrl: initialCustomization?.sourcePhotoUrl,
      };
    }
    return arr;
  });

  const [cloneCount, setCloneCount] = useState<1 | 2 | 3>(
    initialCustomization?.cloneCount || 1
  );
  const [backgroundStyle, setBackgroundStyle] = useState<string>(
    initialCustomization?.backgroundStyle ||
      (initialCustomization?.color &&
      PERSONALIZE_BG_SWATCHES.some(
        (s) => s.baseHex.toLowerCase() === initialCustomization.color.toLowerCase()
      )
        ? PERSONALIZE_BG_SWATCHES.find(
            (s) => s.baseHex.toLowerCase() === initialCustomization.color.toLowerCase()
          )!.id
        : 'ceramic-white')
  );
  const [customText, setCustomText] = useState<string>(initialCustomization?.text || '');
  const [textColor, setTextColor] = useState<string>(
    initialCustomization?.textColor || '#231F1C'
  );
  const [textAlign, setTextAlign] = useState<TextAlignment>(
    initialCustomization?.textAlign || 'center'
  );
  const [fontStyle, setFontStyle] = useState<FontStyleKey>(
    initialCustomization?.fontStyle || 'sans'
  );

  // Crop modal state
  const [cropSession, setCropSession] = useState<{
    slotIdx: number;
    src: string;
    pendingOriginalUrl?: string;
    pendingOriginalFile?: File;
    returnTo: WizardStep;
  } | null>(null);

  // Loaded HTMLImageElements for 2D & 3D canvases
  const [loadedElements, setLoadedElements] = useState<(HTMLImageElement | null)[]>([
    null,
    null,
    null,
  ]);

  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [slotNotice, setSlotNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickingSlotIdxRef = useRef<number>(0);
  const layoutCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Track every blob: URL created inside this flow for clean cleanup on cancel
  const ownedBlobUrlsRef = useRef<string[]>([]);
  const handedOffRef = useRef(false);

  const registerOwnedUrl = (url?: string) => {
    if (url && url.startsWith('blob:') && !ownedBlobUrlsRef.current.includes(url)) {
      ownedBlobUrlsRef.current.push(url);
    }
  };

  const revokeUrlNow = (url?: string) => {
    if (!url || !url.startsWith('blob:')) return;
    if (url === initialCustomization?.overlayImage) return;
    URL.revokeObjectURL(url);
    ownedBlobUrlsRef.current = ownedBlobUrlsRef.current.filter((u) => u !== url);
  };

  useEffect(() => {
    return () => {
      if (!handedOffRef.current) {
        ownedBlobUrlsRef.current.forEach((u) => {
          if (u !== initialCustomization?.overlayImage) {
            URL.revokeObjectURL(u);
          }
        });
      }
      ownedBlobUrlsRef.current = [];
    };
  }, [initialCustomization?.overlayImage]);

  // Active photo URLs up to chosen imageCount
  const activePhotoUrls = useMemo(
    () =>
      slots
        .slice(0, imageCount)
        .map((s) => s.croppedUrl || s.originalUrl || s.remoteUrl || null),
    [slots, imageCount]
  );

  // Load local HTMLImageElements whenever active photo URLs change
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      activePhotoUrls.map((src) =>
        src ? loadImageElement(src).catch(() => null) : Promise.resolve(null)
      )
    ).then((imgs) => {
      if (!cancelled) {
        setLoadedElements(imgs);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activePhotoUrls]);

  // Render live 2D preview in Step 3 whenever layout options change
  useEffect(() => {
    if (step !== 'layout' || !layoutCanvasRef.current) return;
    renderPersonalizeLayoutCanvas(
      {
        photos: loadedElements,
        cloneCount,
        backgroundStyle,
        includeBackground: true,
        text: customText,
        textColor,
        fontStyle,
        textSize: 54,
        textAlign,
      },
      layoutCanvasRef.current
    );
  }, [
    step,
    loadedElements,
    cloneCount,
    backgroundStyle,
    customText,
    textColor,
    fontStyle,
    textAlign,
  ]);

  const filledCount = slots
    .slice(0, imageCount)
    .filter((s) => Boolean(s.croppedUrl || s.originalUrl || s.remoteUrl)).length;

  const triggerPickForSlot = (idx: number) => {
    pickingSlotIdxRef.current = idx;
    setSlotNotice(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 18 * 1024 * 1024) {
      setSlotNotice('Please choose an image smaller than 18 MB.');
      return;
    }

    const idx = pickingSlotIdxRef.current;
    const objectUrl = URL.createObjectURL(file);
    registerOwnedUrl(objectUrl);

    setCropSession({
      slotIdx: idx,
      src: objectUrl,
      pendingOriginalUrl: objectUrl,
      pendingOriginalFile: file,
      returnTo: 'upload',
    });
  };

  const handleOpenReCrop = (idx: number, returnTo: WizardStep) => {
    const slot = slots[idx];
    const src = slot?.originalUrl || slot?.croppedUrl || slot?.remoteUrl;
    if (!src) {
      triggerPickForSlot(idx);
      return;
    }
    setCropSession({
      slotIdx: idx,
      src,
      returnTo,
    });
  };

  const handleRemoveSlot = (idx: number) => {
    const target = slots[idx];
    if (target.croppedUrl && target.croppedUrl !== target.originalUrl) {
      revokeUrlNow(target.croppedUrl);
    }
    if (target.originalUrl) {
      revokeUrlNow(target.originalUrl);
    }
    setSlots((prev) => {
      const next = [...prev];
      next[idx] = {};
      return next;
    });
  };

  const handleCropCancel = () => {
    if (!cropSession) return;
    if (cropSession.pendingOriginalUrl) {
      revokeUrlNow(cropSession.pendingOriginalUrl);
    }
    setCropSession(null);
  };

  const handleCropApply = ({
    croppedUrl,
    croppedBlob,
  }: {
    croppedUrl: string;
    croppedBlob: Blob;
  }) => {
    if (!cropSession) return;
    registerOwnedUrl(croppedUrl);

    const { slotIdx, pendingOriginalUrl, pendingOriginalFile, returnTo } = cropSession;
    const oldSlot = slots[slotIdx];

    if (oldSlot?.croppedUrl && oldSlot.croppedUrl !== oldSlot.originalUrl) {
      revokeUrlNow(oldSlot.croppedUrl);
    }
    if (pendingOriginalUrl && oldSlot?.originalUrl && oldSlot.originalUrl !== pendingOriginalUrl) {
      revokeUrlNow(oldSlot.originalUrl);
    }

    const updatedSlots = [...slots];
    updatedSlots[slotIdx] = {
      originalUrl: pendingOriginalUrl || oldSlot?.originalUrl || croppedUrl,
      originalFile: pendingOriginalFile || oldSlot?.originalFile,
      croppedUrl,
      croppedBlob,
      remoteUrl: undefined,
    };

    setSlots(updatedSlots);
    setCropSession(null);
    setSlotNotice(null);

    const nextFilled = updatedSlots
      .slice(0, imageCount)
      .filter((s) => Boolean(s.croppedUrl || s.originalUrl || s.remoteUrl)).length;

    if (returnTo === 'layout' || nextFilled >= imageCount) {
      setStep('layout');
    }
  };

  const handleStep1Next = () => {
    if (filledCount === 0) {
      setSlotNotice('Please select at least 1 photo to continue.');
      return;
    }
    setStep('layout');
  };

  const handleBackgroundSelect = (swatchId: string) => {
    setBackgroundStyle(swatchId);
    const swatch = resolveBackgroundSwatch(swatchId);
    // Keep default text color readable when toggling dark/light swatch if user hasn't picked a chromatic accent
    if (
      textColor === '#231F1C' &&
      (swatch.id === 'charcoal-ink' || swatch.id === 'obsidian-night')
    ) {
      setTextColor('#FFFFFF');
    } else if (
      textColor === '#FFFFFF' &&
      swatch.id !== 'charcoal-ink' &&
      swatch.id !== 'obsidian-night'
    ) {
      setTextColor('#231F1C');
    }
  };

  const handleSaveAndContinue = async () => {
    if (uploadStatus) return;
    setUploadStatus('Uploading design...');
    setUploadError(null);

    try {
      const primarySlot = slots
        .slice(0, imageCount)
        .find((s) => Boolean(s.croppedUrl || s.originalUrl || s.remoteUrl));

      let primarySourceUrl = primarySlot?.remoteUrl;
      if (!primarySourceUrl && primarySlot?.croppedBlob) {
        primarySourceUrl = await uploadDesignImage(primarySlot.croppedBlob, 'sources');
      } else if (!primarySourceUrl && primarySlot?.originalFile) {
        primarySourceUrl = await uploadDesignImage(primarySlot.originalFile, 'sources');
      }

      const finalBlob = await exportPersonalizeLayoutBlob(
        {
          photoSrcs: activePhotoUrls,
          cloneCount,
          backgroundStyle,
          text: customText,
          textColor,
          fontStyle,
          textSize: 54,
          textAlign,
        },
        0.84
      );

      const designImageUrl = await uploadDesignImage(finalBlob, 'designs');

      const resolvedSwatch = resolveBackgroundSwatch(backgroundStyle);
      const localPreviewUrl =
        primarySlot?.croppedUrl || primarySlot?.originalUrl || designImageUrl;

      handedOffRef.current = true;

      onComplete(
        {
          color: resolvedSwatch.baseHex,
          overlayImage: localPreviewUrl,
          sourcePhotoUrl: primarySourceUrl,
          designImageUrl,
          imageCount,
          cloneCount,
          backgroundStyle,
          text: customText.trim() || undefined,
          textColor,
          fontStyle,
          textSize: 54,
          textAlign,
          placement: 'center',
          isModified: true,
        },
        initialQuantity
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Upload failed. Your design edits are safely preserved — please retry.';
      setUploadError(msg);
    } finally {
      setUploadStatus(null);
    }
  };

  const resolvedSwatch = resolveBackgroundSwatch(backgroundStyle);

  return (
    <div className="fixed inset-0 z-[110] bg-[#FAF8F5] text-[#1C1917] flex flex-col overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Sticky Compact Top App Bar */}
      <header className="h-14 px-4 bg-white/90 backdrop-blur-md border-b border-[#E7E2DA] flex items-center justify-between shrink-0 z-20">
        <button
          type="button"
          onClick={() => {
            if (step === 'preview3d') {
              setStep('layout');
            } else if (step === 'layout') {
              setStep('upload');
            } else {
              onClose();
            }
          }}
          aria-label="Back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-full text-[#1C1917] hover:bg-[#F3EFE9] active:scale-95 transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0 px-2">
          <h1 className="text-sm font-black tracking-tight text-[#1C1917] truncate">
            {step === 'upload'
              ? 'Upload Personalize Image'
              : step === 'layout'
              ? 'Customize Design'
              : '3D Preview'}
          </h1>
          {step !== 'preview3d' && (
            <p className="text-[11px] font-semibold text-[#78716C] truncate">
              {product.name}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close personalization"
          className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full text-[#78716C] hover:text-[#1C1917] hover:bg-[#F3EFE9] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* STEP 1: IMAGE COUNT & SLOT SELECTION */}
      {step === 'upload' && (
        <>
          <div className="flex-1 overflow-y-auto px-5 py-6 pb-28">
            <div className="max-w-md mx-auto space-y-6">
              {/* Image Count Selector Pills */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
                    Number of Images
                  </span>
                  <span className="text-xs font-semibold text-[#AD603D]">
                    {imageCount} {imageCount === 1 ? 'Image' : 'Images'} on {productNoun}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {([1, 2, 3] as const).map((count) => {
                    const active = imageCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => {
                          setImageCount(count);
                          setSlotNotice(null);
                        }}
                        className={`h-11 rounded-2xl text-xs font-bold border transition-all active:scale-[0.98] ${
                          active
                            ? 'copper-btn border-transparent shadow-sm'
                            : 'bg-white border-[#E7E2DA] text-[#1C1917] hover:border-[#AD603D]/50'
                        }`}
                      >
                        {count} {count === 1 ? 'Image' : 'Images'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Square Upload Slots */}
              <div className="bg-white rounded-3xl border border-[#E7E2DA] p-5 shadow-xs space-y-4">
                <div
                  className={`grid gap-3.5 ${
                    imageCount === 1
                      ? 'grid-cols-1 max-w-[200px] mx-auto'
                      : imageCount === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                  }`}
                >
                  {Array.from({ length: imageCount }).map((_, idx) => {
                    const slot = slots[idx];
                    const previewUrl = slot?.croppedUrl || slot?.originalUrl || slot?.remoteUrl;
                    return (
                      <div key={idx} className="relative aspect-square">
                        {previewUrl ? (
                          <div className="w-full h-full rounded-2xl overflow-hidden border-2 border-[#AD603D] bg-[#F7F5F2] relative group">
                            <img
                              src={previewUrl}
                              alt={`Slot ${idx + 1}`}
                              onClick={() => handleOpenReCrop(idx, 'upload')}
                              className="w-full h-full object-cover cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveSlot(idx)}
                              aria-label={`Remove image ${idx + 1}`}
                              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenReCrop(idx, 'upload')}
                              className="absolute bottom-1.5 left-1.5 px-2 py-1 rounded-lg bg-black/70 text-white text-[10px] font-bold inline-flex items-center gap-1"
                            >
                              <Crop className="w-3 h-3 text-[#CE8966]" />
                              Crop
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => triggerPickForSlot(idx)}
                            className="w-full h-full rounded-2xl border-2 border-dashed border-[#D6CEC2] bg-[#FAF8F5] hover:border-[#AD603D] hover:bg-[#F7EFEA]/50 flex flex-col items-center justify-center gap-1.5 transition-all active:scale-[0.97]"
                          >
                            <div className="w-10 h-10 rounded-full bg-white border border-[#E7E2DA] shadow-xs flex items-center justify-center text-[#AD603D]">
                              <Plus className="w-5 h-5" />
                            </div>
                            <span className="text-[11px] font-bold text-[#78716C]">
                              Photo {idx + 1}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {slotNotice && (
                  <p className="text-xs font-bold text-red-600 text-center bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {slotNotice}
                  </p>
                )}
              </div>

              {/* Upload Guidelines */}
              <div className="rounded-2xl bg-[#F3EFE9] border border-[#E7E2DA] p-4 space-y-2">
                <p className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#AD603D]" />
                  Photo Guidelines
                </p>
                <ul className="text-xs text-[#57534E] space-y-1.5 leading-relaxed">
                  <li>• Supported formats: JPEG, PNG, or WebP from your device.</li>
                  <li>• Use bright, clear images for crisp print results on your {productNoun.toLowerCase()}.</li>
                  <li>• Instant local preview — nothing uploads until you tap Save &amp; Continue.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Sticky Bottom CTA */}
          <div className="p-4 pb-6 bg-gradient-to-t from-[#FAF8F5] via-[#FAF8F5] to-transparent border-t border-[#E7E2DA]/60 shrink-0">
            <div className="max-w-md mx-auto space-y-2">
              <button
                type="button"
                onClick={handleStep1Next}
                className="w-full h-12 rounded-2xl copper-btn text-sm font-bold shadow-md active:scale-[0.98] transition-transform"
              >
                Next
              </button>
              {filledCount === 0 && (
                <button
                  type="button"
                  onClick={() => setStep('layout')}
                  className="w-full py-1.5 text-xs font-bold text-[#78716C] hover:text-[#1C1917] transition-colors"
                >
                  Continue with text only
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* STEP 3: LAYOUT, CLONES, TEXT & BACKGROUND OPTIONS */}
      {step === 'layout' && (
        <>
          <div className="flex-1 overflow-y-auto px-5 py-5 pb-28">
            <div className="max-w-md mx-auto space-y-5">
              {/* Top Live Preview Card */}
              <div className="bg-white rounded-3xl border border-[#E7E2DA] p-4 shadow-xs">
                <div className="relative w-full max-w-[272px] aspect-square mx-auto rounded-2xl overflow-hidden border border-[#E7E2DA] shadow-sm bg-[#F7F5F2]">
                  <canvas
                    ref={layoutCanvasRef}
                    width={DESIGN_CANVAS_SIZE}
                    height={DESIGN_CANVAS_SIZE}
                    className="w-full h-full object-contain block"
                  />
                  {filledCount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleOpenReCrop(0, 'layout')}
                      className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-xl bg-black/72 text-white text-[11px] font-bold inline-flex items-center gap-1 backdrop-blur-md shadow-md hover:bg-black transition-colors"
                    >
                      <Crop className="w-3 h-3 text-[#CE8966]" />
                      Crop
                    </button>
                  )}
                </div>
              </div>

              {/* Clone Count Selector */}
              <div className="bg-white rounded-3xl border border-[#E7E2DA] p-4 shadow-xs space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
                      Clones
                    </label>
                    <span className="text-[11px] font-semibold text-[#AD603D]">
                      {cloneCount === 1
                        ? 'Single layout'
                        : `Repeat ${cloneCount}× across ${productNoun.toLowerCase()}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setCloneCount(cnt)}
                        className={`h-11 rounded-2xl text-xs font-bold border transition-all active:scale-[0.98] ${
                          cloneCount === cnt
                            ? 'copper-btn border-transparent shadow-xs'
                            : 'bg-[#FAF8F5] border-[#E7E2DA] text-[#1C1917] hover:border-[#AD603D]/50'
                        }`}
                      >
                        {cnt} {cnt === 1 ? 'Clone' : 'Clones'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Background Swatches */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
                      Background
                    </label>
                    <span className="text-[11px] font-semibold text-[#57534E]">
                      {resolvedSwatch.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {PERSONALIZE_BG_SWATCHES.map((swatch) => {
                      const active = backgroundStyle === swatch.id;
                      const isDark =
                        swatch.id === 'charcoal-ink' || swatch.id === 'obsidian-night';
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          onClick={() => handleBackgroundSelect(swatch.id)}
                          aria-label={`Select ${swatch.label} background`}
                          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-transform ${
                            active
                              ? 'border-[#AD603D] scale-110 shadow-md'
                              : 'border-[#D6CEC2] hover:scale-105'
                          }`}
                          style={{ background: swatch.previewCss }}
                        >
                          {active && (
                            <Check
                              className={`w-4 h-4 ${isDark ? 'text-white' : 'text-[#1C1917]'}`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Custom Text */}
                <div className="space-y-3 pt-2 border-t border-[#EFECE6]">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="personalize-text-input"
                      className="text-xs font-bold uppercase tracking-wider text-[#78716C]"
                    >
                      Custom Text (Optional)
                    </label>
                    <div className="flex items-center gap-1 rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-0.5">
                      {(
                        [
                          { id: 'left', icon: AlignLeft, label: 'Align left' },
                          { id: 'center', icon: AlignCenter, label: 'Align center' },
                          { id: 'right', icon: AlignRight, label: 'Align right' },
                        ] as const
                      ).map(({ id, icon: Icon, label }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setTextAlign(id)}
                          aria-label={label}
                          className={`p-1.5 rounded-lg transition-colors ${
                            textAlign === id
                              ? 'copper-btn'
                              : 'text-[#78716C] hover:text-[#1C1917]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    id="personalize-text-input"
                    type="text"
                    value={customText}
                    maxLength={80}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder="Add a name, date, or message..."
                    className="w-full h-11 px-3.5 rounded-2xl bg-[#FAF8F5] border border-[#E7E2DA] focus:border-[#AD603D] focus:outline-none text-sm font-semibold text-[#1C1917] placeholder:text-[#A8A29E]"
                  />

                  {customText.trim() && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {TEXT_COLOR_PRESETS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setTextColor(c)}
                            aria-label={`Text color ${c}`}
                            className={`w-7 h-7 rounded-full border-2 transition-transform ${
                              textColor === c ? 'border-[#AD603D] scale-110' : 'border-[#D6CEC2]'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {FONT_STYLE_OPTIONS.map((font) => (
                          <button
                            key={font.id}
                            type="button"
                            onClick={() => setFontStyle(font.id)}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                              fontStyle === font.id
                                ? 'copper-btn border-transparent'
                                : 'bg-[#FAF8F5] border-[#E7E2DA] text-[#57534E] hover:text-[#1C1917]'
                            }`}
                          >
                            {font.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Dual Bottom Bar: Edit + 3D Preview */}
          <div className="p-4 pb-6 bg-white/95 backdrop-blur-md border-t border-[#E7E2DA] shrink-0">
            <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="h-12 rounded-2xl bg-[#FAF8F5] border border-[#D6CEC2] text-sm font-bold text-[#1C1917] hover:border-[#AD603D]/60 active:scale-[0.98] transition-all"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setStep('preview3d')}
                className="h-12 rounded-2xl copper-btn text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all"
              >
                <Box className="w-4 h-4" />
                <span>3D Preview</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* STEP 4: REALISTIC GLOSSY 3D PREVIEW + DEFERRED UPLOAD ON SAVE & CONTINUE */}
      {step === 'preview3d' && (
        <>
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-28 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-4">
              {/* Soft Light-Neutral 3D Stage Card */}
              <div className="w-full aspect-[4/4.35] rounded-[28px] bg-[#F7F5F2] border border-[#E7E2DA] shadow-sm overflow-hidden relative">
                <StudioCanvas3D
                  category={product.category || product.name}
                  baseColor={resolvedSwatch.baseHex}
                  layoutPhotos={loadedElements}
                  cloneCount={cloneCount}
                  backgroundStyle={backgroundStyle}
                  text={customText}
                  textColor={textColor}
                  fontStyle={fontStyle}
                  textSize={54}
                  textAlign={textAlign}
                  placement="center"
                  compact
                  lightStage
                />

                <div className="pointer-events-none absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-white/85 backdrop-blur-md border border-[#E7E2DA] text-[10px] font-bold uppercase tracking-wider text-[#57534E] inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#AD603D]" />
                  {productNoun} · 360° Studio
                </div>
              </div>

              <p className="text-xs font-medium text-[#78716C] text-center">
                Hold and drag to rotate or preview your design
              </p>

              {uploadError && (
                <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold">Could not upload design</p>
                    <p className="mt-0.5 leading-snug">{uploadError}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Dual Bottom Bar: Edit + Save & Continue */}
          <div className="p-4 pb-6 bg-white/95 backdrop-blur-md border-t border-[#E7E2DA] shrink-0">
            <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={Boolean(uploadStatus)}
                onClick={() => setStep('layout')}
                className="h-12 rounded-2xl bg-[#FAF8F5] border border-[#D6CEC2] text-sm font-bold text-[#1C1917] hover:border-[#AD603D]/60 disabled:opacity-50 active:scale-[0.98] transition-all"
              >
                Edit
              </button>
              <button
                type="button"
                disabled={Boolean(uploadStatus)}
                onClick={handleSaveAndContinue}
                className="h-12 rounded-2xl copper-btn text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-75 active:scale-[0.98] transition-all"
              >
                {uploadStatus && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{uploadStatus || 'Save & Continue'}</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* STEP 2: DARK FULL-SCREEN CROP & ROTATE MODAL */}
      {cropSession && (
        <ImageCropModal
          imageSrc={cropSession.src}
          onCancel={handleCropCancel}
          onApply={handleCropApply}
        />
      )}
    </div>
  );
};
