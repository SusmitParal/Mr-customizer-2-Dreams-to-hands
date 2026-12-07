import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, RotateCcw, Check, X, ZoomIn, ZoomOut } from 'lucide-react';
import { DESIGN_CANVAS_SIZE, loadImageElement } from '../utils/designCanvas';

interface ImageCropModalProps {
  imageSrc: string;
  onCancel: () => void;
  onApply: (result: { croppedUrl: string; croppedBlob: Blob }) => void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  onCancel,
  onApply,
}) => {
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0); // degrees: 0, 90, 180, 270...
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isApplying, setIsApplying] = useState(false);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    let cancelled = false;
    loadImageElement(imageSrc)
      .then((img) => {
        if (!cancelled) setImageEl(img);
      })
      .catch(() => {
        if (!cancelled) setImageEl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [imageSrc]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || dragStateRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    const limit = 220 * zoom;
    setOffset({
      x: Math.max(-limit, Math.min(limit, dragStateRef.current.origX + dx)),
      y: Math.max(-limit, Math.min(limit, dragStateRef.current.origY + dy)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.pointerId === e.pointerId) {
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleReset = () => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleApplyCrop = async () => {
    if (!imageEl || isApplying) return;
    setIsApplying(true);

    try {
      const frameSize = frameRef.current?.clientWidth || 300;
      const outSize = DESIGN_CANVAS_SIZE;
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outSize, outSize);

      const scaleToOut = outSize / frameSize;
      const normalizedRot = ((rotation % 360) + 360) % 360;
      const swapped = normalizedRot === 90 || normalizedRot === 270;

      const rotW = swapped ? imageEl.naturalHeight : imageEl.naturalWidth;
      const rotH = swapped ? imageEl.naturalWidth : imageEl.naturalHeight;

      // Cover crop box cleanly at zoom = 1
      const coverScale = Math.max(frameSize / rotW, frameSize / rotH);
      const drawWidth = imageEl.naturalWidth * coverScale * zoom * scaleToOut;
      const drawHeight = imageEl.naturalHeight * coverScale * zoom * scaleToOut;

      ctx.save();
      ctx.translate(
        outSize / 2 + offset.x * scaleToOut,
        outSize / 2 + offset.y * scaleToOut
      );
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(imageEl, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      ctx.restore();

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Crop export failed'))),
          'image/jpeg',
          0.92
        );
      });

      const croppedUrl = URL.createObjectURL(blob);
      onApply({ croppedUrl, croppedBlob: blob });
    } finally {
      setIsApplying(false);
    }
  };

  const frameDisplayScale = (() => {
    if (!imageEl) return { w: '100%', h: '100%' };
    const normalizedRot = ((rotation % 360) + 360) % 360;
    const swapped = normalizedRot === 90 || normalizedRot === 270;
    const rotW = swapped ? imageEl.naturalHeight : imageEl.naturalWidth;
    const rotH = swapped ? imageEl.naturalWidth : imageEl.naturalHeight;
    const aspect = rotW / rotH;
    if (aspect >= 1) {
      return {
        w: `${aspect * 100}%`,
        h: '100%',
      };
    }
    return {
      w: '100%',
      h: `${(1 / aspect) * 100}%`,
    };
  })();

  return (
    <div className="fixed inset-0 z-[130] bg-[#0E0D0C] text-white flex flex-col select-none">
      {/* Header */}
      <div className="px-4 sm:px-6 h-14 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={onCancel}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center -ml-2 text-white/80 hover:text-white rounded-full"
          aria-label="Cancel crop"
        >
          <X className="w-5 h-5" />
        </button>
        <h2 className="text-sm font-bold tracking-tight">Crop &amp; Rotate</h2>
        <button
          type="button"
          onClick={handleReset}
          className="min-h-[44px] px-2.5 text-xs font-bold text-[#CE8966] hover:text-white inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Interactive Crop Frame */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 overflow-hidden relative">
        <div
          ref={frameRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-[min(78vw,340px)] aspect-square overflow-visible cursor-grab active:cursor-grabbing touch-none flex items-center justify-center"
        >
          {/* Image Surface */}
          <div className="absolute inset-0 overflow-hidden rounded-2xl bg-[#191614]">
            {imageEl && (
              <div
                className="w-full h-full flex items-center justify-center"
                style={{
                  transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
                }}
              >
                <img
                  src={imageSrc}
                  alt="Crop preview"
                  draggable={false}
                  className="max-w-none max-h-none object-cover pointer-events-none"
                  style={{
                    width:
                      rotation % 180 === 0
                        ? frameDisplayScale.w
                        : frameDisplayScale.h,
                    height:
                      rotation % 180 === 0
                        ? frameDisplayScale.h
                        : frameDisplayScale.w,
                    transform: `rotate(${rotation}deg)`,
                  }}
                />
              </div>
            )}
          </div>

          {/* Dimmed outer mask & bright crop border with rule-of-thirds grid */}
          <div className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-white shadow-[0_0_0_9999px_rgba(14,13,12,0.68)]">
            <div className="w-full h-full grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div
                  key={idx}
                  className="border border-white/20"
                />
              ))}
            </div>
            {/* Corner brackets */}
            <span className="absolute -top-0.5 -left-0.5 w-5 h-5 border-t-[3px] border-l-[3px] border-[#CE8966] rounded-tl-xl" />
            <span className="absolute -top-0.5 -right-0.5 w-5 h-5 border-t-[3px] border-r-[3px] border-[#CE8966] rounded-tr-xl" />
            <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 border-b-[3px] border-l-[3px] border-[#CE8966] rounded-bl-xl" />
            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 border-b-[3px] border-r-[3px] border-[#CE8966] rounded-br-xl" />
          </div>
        </div>

        <p className="mt-6 text-xs font-medium text-white/70 text-center relative z-10">
          Move and zoom to crop your image
        </p>
      </div>

      {/* Controls & Apply Footer */}
      <div className="px-5 pt-4 pb-6 bg-[#171412] border-t border-white/10 space-y-4 shrink-0 relative z-10">
        <div className="max-w-md mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="p-2 rounded-xl bg-white/8 text-white/75 hover:text-white"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={0.8}
            max={3.2}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-[#CE8966]"
            aria-label="Zoom slider"
          />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="p-2 rounded-xl bg-white/8 text-white/75 hover:text-white"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleRotate}
            className="ml-1 h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RotateCw className="w-4 h-4 text-[#CE8966]" />
            <span>Rotate</span>
          </button>
        </div>

        <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-12 rounded-2xl bg-white/8 border border-white/15 text-sm font-bold text-white hover:bg-white/12 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApplyCrop}
            disabled={!imageEl || isApplying}
            className="h-12 rounded-2xl copper-btn text-sm font-bold flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 active:scale-[0.98]"
          >
            <Check className="w-4 h-4" />
            <span>{isApplying ? 'Applying...' : 'Apply'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
