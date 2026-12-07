import { DesignPlacement, FontStyleKey, TextAlignment } from '../types';

export const DESIGN_CANVAS_SIZE = 1024;

export interface BackgroundSwatchOption {
  id: string;
  label: string;
  previewCss: string;
  baseHex: string;
  gradientTo?: string;
}

export const PERSONALIZE_BG_SWATCHES: BackgroundSwatchOption[] = [
  { id: 'ceramic-white', label: 'Pure White', previewCss: '#FFFFFF', baseHex: '#FFFFFF' },
  { id: 'warm-cream', label: 'Warm Cream', previewCss: '#F6EFE6', baseHex: '#F6EFE6' },
  {
    id: 'blush-rose',
    label: 'Blush Rose',
    previewCss: 'linear-gradient(135deg, #FDE8EE 0%, #F7CED8 100%)',
    baseHex: '#FDE8EE',
    gradientTo: '#F7CED8',
  },
  {
    id: 'sky-frost',
    label: 'Sky Frost',
    previewCss: 'linear-gradient(135deg, #EAF4FE 0%, #CFE5FC 100%)',
    baseHex: '#EAF4FE',
    gradientTo: '#CFE5FC',
  },
  {
    id: 'mint-sage',
    label: 'Mint Sage',
    previewCss: 'linear-gradient(135deg, #E8F6EE 0%, #CDE8D8 100%)',
    baseHex: '#E8F6EE',
    gradientTo: '#CDE8D8',
  },
  {
    id: 'copper-glow',
    label: 'Copper Glow',
    previewCss: 'linear-gradient(135deg, #F7E4D8 0%, #E7B89C 100%)',
    baseHex: '#F7E4D8',
    gradientTo: '#E7B89C',
  },
  {
    id: 'charcoal-ink',
    label: 'Charcoal',
    previewCss: '#231F1C',
    baseHex: '#231F1C',
  },
  {
    id: 'obsidian-night',
    label: 'Midnight',
    previewCss: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
    baseHex: '#1E293B',
    gradientTo: '#0F172A',
  },
];

export const TEXT_COLOR_PRESETS = [
  '#FFFFFF',
  '#231F1C',
  '#AD603D',
  '#CE8966',
  '#E11D48',
  '#1D4ED8',
  '#059669',
  '#D97706',
];

export const FONT_STYLE_OPTIONS: {
  id: FontStyleKey;
  label: string;
  canvasFont: string;
}[] = [
  { id: 'sans', label: 'Modern Sans', canvasFont: 'Inter, system-ui, -apple-system, sans-serif' },
  { id: 'serif', label: 'Editorial Serif', canvasFont: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', label: 'Studio Mono', canvasFont: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
  { id: 'display', label: 'Bold Display', canvasFont: '"Arial Black", Impact, system-ui, sans-serif' },
  { id: 'script', label: 'Brush Script', canvasFont: '"Brush Script MT", "Snell Roundhand", cursive, serif' },
];

export const PLACEMENT_OPTIONS: { id: DesignPlacement; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'center', label: 'Center' },
  { id: 'back', label: 'Back' },
];

export interface DesignRenderOptions {
  category?: string;
  baseColor?: string;
  includeBaseBackground?: boolean;
  showSafeGuide?: boolean;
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
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!/^(blob:|data:)/i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image into local canvas memory.'));
    img.src = src;
  });
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function getFontFamily(style?: FontStyleKey): string {
  return FONT_STYLE_OPTIONS.find((f) => f.id === style)?.canvasFont || FONT_STYLE_OPTIONS[0].canvasFont;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${currentLine} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }
  return lines.slice(0, 4);
}

export function isDarkHex(hex: string): boolean {
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length !== 6) return false;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return false;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

export function resolveBackgroundSwatch(backgroundStyle?: string): BackgroundSwatchOption {
  if (!backgroundStyle) return PERSONALIZE_BG_SWATCHES[0];
  const matched = PERSONALIZE_BG_SWATCHES.find((s) => s.id === backgroundStyle);
  if (matched) return matched;
  if (backgroundStyle.startsWith('#')) {
    return {
      id: backgroundStyle,
      label: backgroundStyle,
      previewCss: backgroundStyle,
      baseHex: backgroundStyle,
    };
  }
  return PERSONALIZE_BG_SWATCHES[0];
}

function drawCategorySilhouette(
  ctx: CanvasRenderingContext2D,
  category: string,
  baseColor: string
) {
  const cat = category.toLowerCase();
  const darkBase = isDarkHex(baseColor);
  const stroke = darkBase ? 'rgba(255,255,255,0.16)' : 'rgba(35,31,28,0.14)';

  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4;
  ctx.setLineDash([]);

  if (cat.includes('mug')) {
    ctx.beginPath();
    ctx.roundRect(232, 200, 480, 624, 36);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(730, 512, 140, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else if (cat.includes('shirt') || cat.includes('hoodie')) {
    ctx.beginPath();
    ctx.moveTo(310, 150);
    ctx.lineTo(150, 290);
    ctx.lineTo(235, 410);
    ctx.lineTo(310, 350);
    ctx.lineTo(310, 880);
    ctx.lineTo(714, 880);
    ctx.lineTo(714, 350);
    ctx.lineTo(789, 410);
    ctx.lineTo(874, 290);
    ctx.lineTo(714, 150);
    ctx.closePath();
    ctx.stroke();
  } else if (cat.includes('bottle')) {
    ctx.beginPath();
    ctx.roundRect(352, 230, 320, 660, 54);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(442, 130, 140, 100, 18);
    ctx.stroke();
  } else if (cat.includes('phone') || cat.includes('case')) {
    ctx.beginPath();
    ctx.roundRect(292, 110, 440, 804, 64);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(340, 156, 130, 130, 28);
    ctx.stroke();
  } else if (cat.includes('key')) {
    ctx.beginPath();
    ctx.arc(512, 540, 310, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 270, 26, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(172, 172, 680, 680, 56);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderDesignToCanvas(
  options: DesignRenderOptions,
  targetCanvas?: HTMLCanvasElement | null
): HTMLCanvasElement {
  const canvas = targetCanvas || document.createElement('canvas');
  if (canvas.width !== DESIGN_CANVAS_SIZE) canvas.width = DESIGN_CANVAS_SIZE;
  if (canvas.height !== DESIGN_CANVAS_SIZE) canvas.height = DESIGN_CANVAS_SIZE;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const size = DESIGN_CANVAS_SIZE;
  const center = size / 2;
  const baseColor = options.baseColor || '#FFFFFF';

  ctx.clearRect(0, 0, size, size);

  if (options.includeBaseBackground) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    const vignette = ctx.createRadialGradient(center, center * 0.85, 80, center, center, size * 0.78);
    vignette.addColorStop(0, 'rgba(255,255,255,0.12)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);

    if (options.productImageElement && options.productImageElement.naturalWidth > 0) {
      const prodImg = options.productImageElement;
      const ratio = Math.min((size * 0.88) / prodImg.naturalWidth, (size * 0.88) / prodImg.naturalHeight);
      const pw = prodImg.naturalWidth * ratio;
      const ph = prodImg.naturalHeight * ratio;
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(prodImg, center - pw / 2, center - ph / 2, pw, ph);
      ctx.restore();
    } else if (options.showSafeGuide && options.category) {
      drawCategorySilhouette(ctx, options.category, baseColor);
    }

    if (options.showSafeGuide) {
      ctx.save();
      ctx.strokeStyle = isDarkHex(baseColor) ? 'rgba(255,255,255,0.24)' : 'rgba(173,96,61,0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.strokeRect(182, 182, 660, 660);
      ctx.restore();
    }
  }

  const hasPhoto = Boolean(options.photoElement && options.photoElement.naturalWidth > 0);
  if (hasPhoto && options.photoElement) {
    const img = options.photoElement;
    const fitRatio = Math.min(620 / img.naturalWidth, 620 / img.naturalHeight);
    const drawW = img.naturalWidth * fitRatio;
    const drawH = img.naturalHeight * fitRatio;
    const offsetX = Math.max(-1, Math.min(1, options.photoX ?? 0)) * 320;
    const offsetY = Math.max(-1, Math.min(1, options.photoY ?? 0)) * 320;
    const scale = Math.max(0.1, Math.min(4, options.photoScale ?? 1));
    const rotationRad = ((options.photoRotation ?? 0) * Math.PI) / 180;

    ctx.save();
    if (options.includeBaseBackground && options.showSafeGuide) {
      ctx.beginPath();
      ctx.rect(140, 140, 744, 744);
      ctx.clip();
    }
    ctx.translate(center + offsetX, center + offsetY);
    ctx.rotate(rotationRad);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  const trimmedText = options.text?.trim() || '';
  if (trimmedText) {
    const fontPx = Math.max(24, Math.min(160, Math.round(options.textSize ?? 64)));
    const fontFamily = getFontFamily(options.fontStyle);
    const fill = options.textColor || '#AD603D';

    ctx.save();
    ctx.font = `800 ${fontPx}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const lines = wrapCanvasText(ctx, trimmedText, 820);
    const lineHeight = fontPx * 1.18;
    const totalHeight = lines.length * lineHeight;

    let anchorY = center;
    if (hasPhoto) {
      anchorY = options.placement === 'back' ? 235 : 790;
    } else if (options.placement === 'front') {
      anchorY = 580;
    } else if (options.placement === 'back') {
      anchorY = 440;
    }

    const startY = anchorY - totalHeight / 2 + lineHeight / 2;

    ctx.shadowColor = isDarkHex(fill) ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = Math.max(4, Math.round(fontPx * 0.14));
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = fill;

    lines.forEach((line, idx) => {
      ctx.fillText(line, center, startY + idx * lineHeight, 840);
    });
    ctx.restore();
  }

  return canvas;
}

export interface PersonalizeLayoutOptions {
  photos: (HTMLImageElement | null)[];
  cloneCount?: 1 | 2 | 3;
  backgroundStyle?: string;
  includeBackground?: boolean;
  text?: string;
  textColor?: string;
  fontStyle?: FontStyleKey;
  textSize?: number;
  textAlign?: TextAlignment;
  width?: number;
  height?: number;
}

function drawRoundedImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  darkBg: boolean
) {
  ctx.save();
  ctx.shadowColor = darkBg ? 'rgba(0,0,0,0.42)' : 'rgba(24,18,14,0.16)';
  ctx.shadowBlur = Math.max(10, Math.round(Math.min(w, h) * 0.05));
  ctx.shadowOffsetY = Math.max(4, Math.round(Math.min(w, h) * 0.015));

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) * 0.008));
  ctx.strokeStyle = darkBg ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.85)';
  ctx.stroke();
  ctx.restore();
}

export function renderPersonalizeLayoutCanvas(
  options: PersonalizeLayoutOptions,
  targetCanvas?: HTMLCanvasElement | null
): HTMLCanvasElement {
  const width = options.width || DESIGN_CANVAS_SIZE;
  const height = options.height || DESIGN_CANVAS_SIZE;
  const canvas = targetCanvas || document.createElement('canvas');
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, width, height);

  const swatch = resolveBackgroundSwatch(options.backgroundStyle);
  const darkBg = isDarkHex(swatch.baseHex);

  if (options.includeBackground !== false) {
    if (swatch.gradientTo) {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, swatch.baseHex);
      grad.addColorStop(1, swatch.gradientTo);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = swatch.baseHex;
    }
    ctx.fillRect(0, 0, width, height);
  }

  const validPhotos = options.photos.filter(
    (p): p is HTMLImageElement => Boolean(p && p.naturalWidth > 0)
  );
  const clones = options.cloneCount ?? 1;
  const trimmedText = options.text?.trim() || '';

  // Reserve bottom band if custom text is present alongside photos
  const outerPadX = Math.round(width * 0.065);
  const outerPadY = Math.round(height * 0.065);
  const textReserve = trimmedText && validPhotos.length > 0 ? Math.round(height * 0.16) : 0;
  const areaX = outerPadX;
  const areaY = outerPadY;
  const areaW = width - outerPadX * 2;
  const areaH = height - outerPadY * 2 - textReserve;

  if (validPhotos.length > 0) {
    const tiles: HTMLImageElement[] = [];
    for (let c = 0; c < clones; c++) {
      validPhotos.forEach((img) => tiles.push(img));
    }

    const total = tiles.length;
    const isWide = width > height * 1.35;

    let cols = total;
    let rows = 1;
    if (!isWide) {
      if (total <= 1) {
        cols = 1;
        rows = 1;
      } else if (total === 2) {
        cols = 2;
        rows = 1;
      } else if (total === 3) {
        cols = 3;
        rows = 1;
      } else if (total === 4) {
        cols = 2;
        rows = 2;
      } else if (total <= 6) {
        cols = 3;
        rows = 2;
      } else {
        cols = 3;
        rows = 3;
      }
    } else {
      // Wide cylindrical wrap: keep tiles cleanly distributed along the wrap circumference
      if (total <= 4) {
        cols = total;
        rows = 1;
      } else if (total <= 6) {
        cols = Math.ceil(total / 2);
        rows = 2;
      } else {
        cols = Math.ceil(total / 2);
        rows = 2;
      }
    }

    const gap = Math.round(Math.min(areaW, areaH) * (total > 1 ? 0.036 : 0));
    const cellW = (areaW - gap * (cols - 1)) / cols;
    const cellH = (areaH - gap * (rows - 1)) / rows;
    const sideTarget = Math.min(cellW, cellH * (rows === 1 && cols > 1 ? 1.15 : 1));
    const drawW = cols === 1 && rows === 1 ? Math.min(areaW, areaH) * 0.88 : Math.min(cellW, sideTarget * 1.1);
    const drawH = rows === 1 && cols === 1 ? Math.min(areaW, areaH) * 0.88 : Math.min(cellH, sideTarget * 1.1);

    const gridTotalH = rows * drawH + (rows - 1) * gap;
    const startY = areaY + (areaH - gridTotalH) / 2;

    for (let r = 0; r < rows; r++) {
      const itemsInRow = r === rows - 1 ? total - r * cols : cols;
      const rowTotalW = itemsInRow * drawW + (itemsInRow - 1) * gap;
      const rowStartX = areaX + (areaW - rowTotalW) / 2;

      for (let c = 0; c < itemsInRow; c++) {
        const idx = r * cols + c;
        const img = tiles[idx];
        if (!img) continue;
        const x = rowStartX + c * (drawW + gap);
        const y = startY + r * (drawH + gap);
        const radius = Math.max(14, Math.round(Math.min(drawW, drawH) * 0.065));
        drawRoundedImageCover(ctx, img, x, y, drawW, drawH, radius, darkBg);
      }
    }
  }

  if (trimmedText) {
    const scaleFactor = height / DESIGN_CANVAS_SIZE;
    const fontPx = Math.max(26, Math.min(130, Math.round((options.textSize ?? 56) * scaleFactor)));
    const fontFamily = getFontFamily(options.fontStyle);
    const align: TextAlignment = options.textAlign || 'center';
    const fill = options.textColor || (darkBg ? '#FFFFFF' : '#231F1C');

    ctx.save();
    ctx.font = `800 ${fontPx}px ${fontFamily}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';

    const maxTextWidth = width - outerPadX * 2.4;
    const lines = wrapCanvasText(ctx, trimmedText, maxTextWidth);
    const lineHeight = fontPx * 1.18;
    const totalTextH = lines.length * lineHeight;

    const anchorY =
      validPhotos.length > 0
        ? height - outerPadY - textReserve * 0.48
        : height / 2;

    const textAnchorX =
      align === 'left'
        ? outerPadX * 1.2
        : align === 'right'
        ? width - outerPadX * 1.2
        : width / 2;

    const startY = anchorY - totalTextH / 2 + lineHeight / 2;

    ctx.shadowColor = isDarkHex(fill) ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = Math.max(3, Math.round(fontPx * 0.1));
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = fill;

    lines.forEach((line, idx) => {
      ctx.fillText(line, textAnchorX, startY + idx * lineHeight, maxTextWidth);
    });
    ctx.restore();
  }

  return canvas;
}

export async function exportPersonalizeLayoutBlob(
  options: {
    photoSrcs: (string | null | undefined)[];
    cloneCount?: 1 | 2 | 3;
    backgroundStyle?: string;
    text?: string;
    textColor?: string;
    fontStyle?: FontStyleKey;
    textSize?: number;
    textAlign?: TextAlignment;
  },
  quality = 0.84
): Promise<Blob> {
  const loadedPhotos = await Promise.all(
    options.photoSrcs.map((src) =>
      src ? loadImageElement(src).catch(() => null) : Promise.resolve(null)
    )
  );

  const canvas = renderPersonalizeLayoutCanvas({
    photos: loadedPhotos,
    cloneCount: options.cloneCount ?? 1,
    backgroundStyle: options.backgroundStyle,
    includeBackground: true,
    text: options.text,
    textColor: options.textColor,
    fontStyle: options.fontStyle,
    textSize: options.textSize,
    textAlign: options.textAlign,
  });

  const clampedQuality = Math.max(0.7, Math.min(0.92, quality));

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Could not export personalized design image.'));
        }
      },
      'image/jpeg',
      clampedQuality
    );
  });
}

export async function exportDesignCanvasBlob(
  options: {
    category?: string;
    baseColor?: string;
    photoSrc?: string | null;
    productImageSrc?: string | null;
    photoX?: number;
    photoY?: number;
    photoScale?: number;
    photoRotation?: number;
    text?: string;
    textColor?: string;
    fontStyle?: FontStyleKey;
    textSize?: number;
    placement?: DesignPlacement;
  },
  quality = 0.84
): Promise<Blob> {
  const [photoElement, productImageElement] = await Promise.all([
    options.photoSrc ? loadImageElement(options.photoSrc).catch(() => null) : Promise.resolve(null),
    options.productImageSrc
      ? loadImageElement(options.productImageSrc).catch(() => null)
      : Promise.resolve(null),
  ]);

  const canvas = renderDesignToCanvas({
    category: options.category,
    baseColor: options.baseColor,
    includeBaseBackground: true,
    showSafeGuide: false,
    photoElement,
    productImageElement,
    photoX: options.photoX,
    photoY: options.photoY,
    photoScale: options.photoScale,
    photoRotation: options.photoRotation,
    text: options.text,
    textColor: options.textColor,
    fontStyle: options.fontStyle,
    textSize: options.textSize,
    placement: options.placement,
  });

  const clampedQuality = Math.max(0.7, Math.min(0.92, quality));

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Could not export design canvas preview.'));
        }
      },
      'image/jpeg',
      clampedQuality
    );
  });
}
