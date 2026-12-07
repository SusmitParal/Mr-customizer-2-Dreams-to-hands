import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ShoppingBag,
  Maximize2,
  Heart,
  Sparkles,
  Star,
  Layers,
  Box,
} from 'lucide-react';
import { Product, Customization } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { QuantityControl } from './QuantityControl';
import { ProductVisual } from './ProductVisual';
import { PersonalizeFlow } from './PersonalizeFlow';

interface ProductDetailProps {
  product: Product;
  onClose: () => void;
  onAddToCart: (product: Product, customization: Customization, quantity?: number) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string, e?: React.MouseEvent) => void;
  initialTab?: 'info' | 'customize';
  initialQuantity?: number;
  initialCustomization?: Customization;
}

export const ProductDetail: React.FC<ProductDetailProps> = ({
  product,
  onClose,
  onAddToCart,
  isWishlisted = false,
  onToggleWishlist,
  initialTab = 'info',
  initialQuantity = 1,
  initialCustomization,
}) => {
  const defaultColor = product.colors?.[0] || '#231F1C';

  const [customization, setCustomization] = useState<Customization>(
    initialCustomization || {
      color: defaultColor,
      photoX: 0,
      photoY: 0,
      photoScale: 1,
      photoRotation: 0,
      textColor: '#AD603D',
      fontStyle: 'sans',
      textSize: 54,
      placement: 'center',
      isModified: false,
    }
  );
  const [quantity, setQuantity] = useState(Math.max(1, initialQuantity));
  const [showPersonalizeFlow, setShowPersonalizeFlow] = useState(
    initialTab === 'customize'
  );
  const [isZoomed, setIsZoomed] = useState(false);

  const handedOffToCartRef = useRef(false);

  const productPhotoUrl = (product.image_url || product.image || '').trim();
  const displayPreviewUrl =
    customization.designImageUrl || customization.overlayImage || '';
  const hasAnyVisual = Boolean(displayPreviewUrl || productPhotoUrl);

  useEffect(() => {
    setShowPersonalizeFlow(initialTab === 'customize');
  }, [initialTab]);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        className="fixed inset-0 z-50 bg-bg-primary overflow-y-auto no-scrollbar"
      >
        <div className="relative min-h-screen pb-28">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-5 left-5 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center bg-bg-secondary/90 hover:bg-bg-secondary rounded-full backdrop-blur-xl transition-all active:scale-90 shadow-sm border border-border-main/40"
          >
            <X className="w-5 h-5 text-text-main" />
          </button>

          {onToggleWishlist && (
            <button
              type="button"
              onClick={(e) => onToggleWishlist(product.id, e)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              className={`absolute top-5 right-5 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full backdrop-blur-xl transition-all active:scale-90 shadow-sm border border-border-main/40 ${
                isWishlisted
                  ? 'copper-btn'
                  : 'bg-bg-secondary/90 hover:bg-bg-secondary text-text-main'
              }`}
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          )}

          {/* Product Showcase Image */}
          <div
            className={`aspect-[4/4.6] relative bg-bg-secondary group overflow-hidden ${
              hasAnyVisual ? 'cursor-zoom-in' : ''
            }`}
            onClick={() => hasAnyVisual && setIsZoomed(true)}
          >
            <div
              className="absolute inset-0 transition-colors duration-500"
              style={{ backgroundColor: `${customization.color}14` }}
            />

            {displayPreviewUrl ? (
              <img
                src={displayPreviewUrl}
                alt={product.name}
                className="w-full h-full object-contain p-8 pb-14"
              />
            ) : (
              <ProductVisual
                image={product.image}
                imageUrl={product.image_url}
                name={product.name}
                category={product.category}
                color={customization.color}
                iconSizeClass="w-12 h-12"
                className="w-full h-full"
              />
            )}

            {hasAnyVisual && (
              <div className="absolute bottom-14 right-5 p-2.5 rounded-full bg-black/40 backdrop-blur-md border border-white/20 opacity-85 group-hover:opacity-100 transition-opacity">
                <Maximize2 className="w-4 h-4 text-white" />
              </div>
            )}
          </div>

          {/* Product Details Sheet */}
          <div className="p-6 sm:p-7 space-y-5 -mt-10 relative bg-bg-primary rounded-t-[34px] border-t border-border-main shadow-2xl max-w-2xl mx-auto">
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-1.5 min-w-0">
                <p className="text-accent-primary font-bold text-xs uppercase tracking-wider">
                  {product.category}
                </p>
                <h2 className="text-2xl font-black text-text-main leading-tight tracking-tight">
                  {product.name}
                </h2>
              </div>
              <p className="text-2xl font-black text-text-main tracking-tight tabular-nums shrink-0">
                {product.price > 0 ? `₹${product.price}` : 'Custom Quote'}
              </p>
            </div>

            {/* Rating & Details Strip */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-bg-secondary border border-border-main font-bold text-text-main">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>4.9</span>
                <span className="text-text-muted font-medium">· Custom Print Studio</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-bg-secondary border border-border-main font-semibold text-text-muted">
                <Box className="w-3.5 h-3.5 text-accent-primary" />
                <span>Live 3D Preview</span>
              </div>
            </div>

            <p className="text-text-muted leading-relaxed text-sm">
              {product.description ||
                'Crafted to order with vivid high-definition photo wrapping, durable coating, and precision studio finish.'}
            </p>

            {/* Color Variants */}
            {product.colors && product.colors.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <label className="text-xs uppercase tracking-wider text-text-muted font-bold block">
                  Finish / Color
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() =>
                        setCustomization((prev) => ({
                          ...prev,
                          color,
                        }))
                      }
                      aria-label={`Select color ${color}`}
                      className={`w-9 h-9 rounded-full border-2 transition-all ${
                        customization.color === color
                          ? 'border-accent-primary scale-110 shadow-md'
                          : 'border-border-main'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Personalization Highlights + Quantity / Quick Add */}
            <div className="rounded-2xl bg-bg-secondary border border-border-main p-4 space-y-3.5">
              <div className="flex items-start gap-2.5">
                <Layers className="w-4 h-4 text-accent-primary shrink-0 mt-0.5" />
                <div className="text-xs text-text-muted leading-relaxed">
                  <span className="font-bold text-text-main block">
                    Personalize in 4 quick steps
                  </span>
                  Upload 1–3 photos, crop cleanly, choose clones &amp; background, then inspect in 360° 3D before saving.
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border-main/60">
                <QuantityControl
                  quantity={quantity}
                  onChange={(nextQty) => setQuantity(Math.max(1, nextQty))}
                  min={1}
                  className="h-10 bg-bg-primary shrink-0"
                />
                <button
                  type="button"
                  onClick={() => {
                    handedOffToCartRef.current = true;
                    onAddToCart(product, customization, quantity);
                  }}
                  className="h-10 px-4 rounded-xl bg-bg-primary border border-border-main hover:border-accent-primary text-xs font-bold text-text-main inline-flex items-center gap-1.5 transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-accent-primary" />
                  <span>Add Without Editing</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Prominent Full-Width Bottom "Customize Now" CTA */}
        <div className="fixed bottom-0 inset-x-0 p-4 pb-5 bg-gradient-to-t from-bg-primary via-bg-primary/95 to-transparent pointer-events-none z-30">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => setShowPersonalizeFlow(true)}
              className="w-full h-12 rounded-2xl copper-btn text-sm font-bold flex items-center justify-center gap-2 shadow-xl active:scale-[0.98] transition-transform"
            >
              <Sparkles className="w-4 h-4" />
              <span>Customize Now</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Multi-Step Personalization Wizard (Steps 1 -> 2 -> 3 -> 4) */}
      <AnimatePresence>
        {showPersonalizeFlow && (
          <PersonalizeFlow
            product={product}
            initialCustomization={customization}
            initialQuantity={quantity}
            onClose={() => {
              if (initialTab === 'customize') {
                onClose();
              } else {
                setShowPersonalizeFlow(false);
              }
            }}
            onComplete={(finalCustomization, qty) => {
              setCustomization(finalCustomization);
              setShowPersonalizeFlow(false);
              handedOffToCartRef.current = true;
              onAddToCart(product, finalCustomization, qty);
            }}
          />
        )}
      </AnimatePresence>

      {/* Fullscreen Image Zoom */}
      <AnimatePresence>
        {isZoomed && hasAnyVisual && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              aria-label="Close zoom"
              className="absolute top-6 right-6 z-10 text-white/75 hover:text-white p-3 transition-colors"
            >
              <X className="w-8 h-8" />
            </button>

            <motion.img
              src={displayPreviewUrl || product.image_url || product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl select-none"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
