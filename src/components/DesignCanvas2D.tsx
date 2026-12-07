import React, { useEffect, useRef } from 'react';
import { DesignPlacement, FontStyleKey } from '../types';
import { DESIGN_CANVAS_SIZE, renderDesignToCanvas } from '../utils/designCanvas';

interface DesignCanvas2DProps {
  category?: string;
  baseColor: string;
  photoElement?: HTMLImageElement | null;
  productImageElement?: HTMLImageElement | null;
  photoX?: number;
  photoY?: number;
  photoScale?: number;
  photoRotation?: number;
  text?: string;
  textColor?: string;
  fontStyle?: FontStyleKey;
  textSize?: number;
  placement?: DesignPlacement;
  showSafeGuide?: boolean;
  className?: string;
}

export const DesignCanvas2D: React.FC<DesignCanvas2DProps> = ({
  category,
  baseColor,
  photoElement,
  productImageElement,
  photoX = 0,
  photoY = 0,
  photoScale = 1,
  photoRotation = 0,
  text = '',
  textColor = '#AD603D',
  fontStyle = 'sans',
  textSize = 64,
  placement = 'center',
  showSafeGuide = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderDesignToCanvas(
      {
        category,
        baseColor,
        includeBaseBackground: true,
        showSafeGuide,
        photoElement,
        productImageElement,
        photoX,
        photoY,
        photoScale,
        photoRotation,
        text,
        textColor,
        fontStyle,
        textSize,
        placement,
      },
      canvasRef.current
    );
  }, [
    category,
    baseColor,
    photoElement,
    productImageElement,
    photoX,
    photoY,
    photoScale,
    photoRotation,
    text,
    textColor,
    fontStyle,
    textSize,
    placement,
    showSafeGuide,
  ]);

  return (
    <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
      <canvas
        ref={canvasRef}
        width={DESIGN_CANVAS_SIZE}
        height={DESIGN_CANVAS_SIZE}
        className="w-full h-full object-contain max-w-full max-h-full select-none"
      />
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-bold uppercase tracking-wider text-white">
        2D Mockup · {placement}
      </div>
    </div>
  );
};
