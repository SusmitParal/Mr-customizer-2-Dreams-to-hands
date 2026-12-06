import React, { useState, useEffect } from 'react';
import {
  Shirt,
  Coffee,
  KeyRound,
  Smartphone,
  ShoppingBag,
  Sparkles,
  Watch,
  Frame,
  Sticker,
  Package,
  PenTool,
  Award,
  Layers,
} from 'lucide-react';

export function getCategoryIcon(category: string) {
  const c = (category || '').toLowerCase();
  if (c.includes('shirt') || c.includes('hoodie') || c.includes('cap')) return Shirt;
  if (c.includes('mug') || c.includes('bottle') || c.includes('tumbler')) return Coffee;
  if (c.includes('key') || c.includes('tag')) return KeyRound;
  if (c.includes('phone') || c.includes('earphone') || c.includes('laptop')) return Smartphone;
  if (c.includes('tote') || c.includes('wallet') || c.includes('card')) return ShoppingBag;
  if (c.includes('watch') || c.includes('bracelet') || c.includes('ring') || c.includes('necklace')) return Watch;
  if (c.includes('frame') || c.includes('poster') || c.includes('clock')) return Frame;
  if (c.includes('sticker') || c.includes('badge') || c.includes('magnet')) return Sticker;
  if (c.includes('pen') || c.includes('notebook') || c.includes('diary')) return PenTool;
  if (c.includes('plaque') || c.includes('led')) return Award;
  if (c.includes('gift') || c.includes('box') || c.includes('chocolate')) return Package;
  if (c.includes('add-on') || c.includes('coaster') || c.includes('cushion')) return Layers;
  return Sparkles;
}

interface ProductVisualProps {
  image?: string;
  imageUrl?: string;
  name: string;
  category: string;
  color?: string;
  className?: string;
  iconSizeClass?: string;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  image,
  imageUrl,
  name,
  category,
  color,
  className = 'w-full h-full',
  iconSizeClass = 'w-7 h-7',
}) => {
  const src = (imageUrl || image || '').trim();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        className={`${className} object-cover`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  const Icon = getCategoryIcon(category);

  return (
    <div
      className={`${className} relative flex flex-col items-center justify-center bg-gradient-to-br from-bg-secondary via-bg-primary to-accent-primary/10 p-3 text-center select-none`}
      style={color ? { boxShadow: `inset 0 0 0 1px ${color}25` } : undefined}
    >
      <div className="w-11 h-11 rounded-2xl bg-bg-secondary border border-border-main flex items-center justify-center shadow-xs">
        <Icon className={`${iconSizeClass} text-accent-primary stroke-[1.7]`} />
      </div>
      <span className="mt-2 text-[10px] font-bold uppercase tracking-wider text-text-muted truncate max-w-full">
        {category || 'Custom Studio'}
      </span>
    </div>
  );
};
