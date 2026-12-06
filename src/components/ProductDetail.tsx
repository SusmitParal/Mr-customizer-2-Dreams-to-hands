import React, { useState } from 'react';
import { X, Upload, ShoppingBag, Maximize2, Heart } from 'lucide-react';
import { Product, Customization } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { QuantityControl } from './QuantityControl';
import { ProductVisual } from './ProductVisual';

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
  const [customization, setCustomization] = useState<Customization>(
    initialCustomization || {
      color: product.colors?.[0] || '#231F1C',
      isModified: false,
    }
  );
  const [quantity, setQuantity] = useState(Math.max(1, initialQuantity));
  const [activeTab, setActiveTab] = useState<'info' | 'customize'>(initialTab);
  const [isZoomed, setIsZoomed] = useState(false);

  const hasPhoto = Boolean((product.image_url || product.image || '').trim());

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setCustomization((prev) => ({ ...prev, overlayImage: url, isModified: true }));
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 50 }}
        className="fixed inset-0 z-50 bg-bg-primary overflow-y-auto no-scrollbar"
      >
        <div className="relative min-h-screen pb-32">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-6 left-6 z-10 bg-bg-secondary/85 hover:bg-bg-secondary p-3 rounded-full backdrop-blur-xl transition-all active:scale-90 shadow-sm border border-border-main/30"
          >
            <X className="w-5 h-5 text-text-main" />
          </button>

          {onToggleWishlist && (
            <button
              type="button"
              onClick={(e) => onToggleWishlist(product.id, e)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              className={`absolute top-6 right-6 z-10 p-3 rounded-full backdrop-blur-xl transition-all active:scale-90 shadow-sm border border-border-main/30 ${
                isWishlisted
                  ? 'copper-btn'
                  : 'bg-bg-secondary/85 hover:bg-bg-secondary text-text-main'
              }`}
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          )}

          <div
            className={`aspect-[4/5] relative bg-bg-secondary group ${
              hasPhoto ? 'cursor-zoom-in' : ''
            }`}
            onClick={() => hasPhoto && setIsZoomed(true)}
          >
            <div
              className="absolute inset-0 transition-colors duration-500"
              style={{ backgroundColor: customization.color + '15' }}
            />
            <ProductVisual
              image={product.image}
              imageUrl={product.image_url}
              name={product.name}
              category={product.category}
              color={customization.color}
              iconSizeClass="w-12 h-12"
              className="w-full h-full"
            />

            {hasPhoto && (
              <div className="absolute bottom-14 right-6 p-3 rounded-full bg-black/35 backdrop-blur-md border border-white/20 opacity-0 group-hover:opacity-100 transition-all duration-300">
                <Maximize2 className="w-4 h-4 text-white" />
              </div>
            )}

            {customization.overlayImage && (
              <div className="absolute inset-0 flex items-center justify-center p-20 pointer-events-none">
                <img
                  src={customization.overlayImage}
                  className="max-w-full max-h-full object-contain opacity-95 drop-shadow-xl"
                  alt="Custom artwork overlay"
                />
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8 space-y-6 -mt-10 relative bg-bg-primary rounded-t-[36px] border-t border-border-main shadow-2xl">
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-1 min-w-0">
                <h2 className="text-2xl font-black text-text-main leading-tight tracking-tight">
                  {product.name}
                </h2>
                <p className="text-accent-primary font-bold text-xs uppercase tracking-wider">
                  {product.category}
                </p>
              </div>
              <p className="text-2xl font-black text-text-main tracking-tight tabular-nums shrink-0">
                {product.price > 0 ? `₹${product.price}` : 'Custom Quote'}
              </p>
            </div>

            <div className="flex bg-bg-secondary p-1 rounded-2xl border border-border-main">
              <button
                type="button"
                onClick={() => setActiveTab('info')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'info' ? 'copper-btn shadow-sm' : 'text-text-muted hover:text-text-main'
                }`}
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('customize')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'customize' ? 'copper-btn shadow-sm' : 'text-text-muted hover:text-text-main'
                }`}
              >
                Modify
              </button>
            </div>

            <div className="min-h-[140px]">
              {activeTab === 'info' ? (
                <div className="space-y-3">
                  <p className="text-text-muted leading-relaxed text-sm">
                    {product.description || 'Crafted to order with studio-grade finishing.'}
                  </p>
                  <p className="text-xs text-accent-border font-semibold bg-accent-primary/10 border border-accent-primary/25 rounded-xl px-3.5 py-2.5">
                    Want changes? Switch to Modify to personalize color, artwork, or text.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {product.colors && product.colors.length > 0 && (
                    <div>
                      <label className="text-xs uppercase tracking-wider text-text-muted font-bold mb-3 block">
                        Base Color
                      </label>
                      <div className="flex gap-3">
                        {product.colors.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() =>
                              setCustomization((prev) => ({ ...prev, color, isModified: true }))
                            }
                            className={`w-9 h-9 rounded-full border-2 transition-all ${
                              customization.color === color
                                ? 'border-accent-primary scale-110 shadow-md'
                                : 'border-border-main'
                            }`}
                            style={{ backgroundColor: color }}
                            aria-label={`Select color ${color}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="text-xs uppercase tracking-wider text-text-muted font-bold mb-2 block">
                      Custom Text / Name
                    </label>
                    <input
                      type="text"
                      value={customization.text || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomization((prev) => ({
                          ...prev,
                          text: val,
                          isModified: Boolean(
                            val.trim() ||
                              prev.overlayImage ||
                              prev.color !== (product.colors?.[0] || '#231F1C')
                          ),
                        }));
                      }}
                      placeholder="Add custom text, name, or note (optional)"
                      className="w-full h-11 bg-bg-secondary border border-border-main focus:border-accent-primary rounded-xl px-3.5 text-sm text-text-main placeholder:text-text-muted/60 outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs uppercase tracking-wider text-text-muted font-bold mb-2 block">
                      Upload Artwork
                    </label>
                    <label className="flex items-center justify-center w-full h-14 bg-bg-secondary border border-dashed border-accent-border/40 rounded-2xl cursor-pointer hover:border-accent-primary transition-all">
                      <div className="flex items-center gap-2.5 text-text-muted text-xs font-bold">
                        <Upload className="w-4 h-4 text-accent-primary" />
                        <span>{customization.overlayImage ? 'Change Artwork' : 'Upload Image'}</span>
                      </div>
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="fixed bottom-0 inset-x-0 p-5 bg-gradient-to-t from-bg-primary via-bg-primary to-transparent pointer-events-none">
          <div className="max-w-lg mx-auto flex items-center gap-3 pointer-events-auto">
            <QuantityControl
              quantity={quantity}
              onChange={(nextQty) => setQuantity(Math.max(1, nextQty))}
              min={1}
              className="h-12 bg-bg-secondary shadow-md shrink-0"
            />
            <button
              type="button"
              onClick={() => onAddToCart(product, customization, quantity)}
              className="flex-1 btn-primary h-12 flex items-center justify-center gap-2.5 transition-all active:scale-[0.98]"
            >
              <ShoppingBag className="w-4 h-4" />
              Add to Bag
            </button>
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {isZoomed && hasPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              className="absolute top-6 right-6 z-10 text-white/75 hover:text-white p-3 transition-colors"
            >
              <X className="w-8 h-8" />
            </button>

            <motion.img
              src={product.image_url || product.image}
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
