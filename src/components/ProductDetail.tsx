import React, { useState } from 'react';
import { X, Upload, ShoppingBag, Maximize2, Heart } from 'lucide-react';
import { Product, Customization } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { QuantityControl } from './QuantityControl';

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
      color: product.colors?.[0] || '#000000',
      isModified: false,
    }
  );
  const [quantity, setQuantity] = useState(Math.max(1, initialQuantity));
  const [activeTab, setActiveTab] = useState<'info' | 'customize'>(initialTab);
  const [isZoomed, setIsZoomed] = useState(false);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setCustomization(prev => ({ ...prev, overlayImage: url, isModified: true }));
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
            onClick={onClose}
            aria-label="Close"
            className="absolute top-6 left-6 z-10 bg-bg-secondary/80 hover:bg-bg-secondary p-3 rounded-full backdrop-blur-xl transition-all active:scale-90 shadow-sm border border-border-main/20"
          >
            <X className="w-6 h-6 text-text-main" />
          </button>

          {onToggleWishlist && (
            <button
              onClick={(e) => onToggleWishlist(product.id, e)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              className={`absolute top-6 right-6 z-10 p-3 rounded-full backdrop-blur-xl transition-all active:scale-90 shadow-sm border border-border-main/30 ${
                isWishlisted
                  ? 'copper-btn'
                  : 'bg-bg-secondary/85 hover:bg-bg-secondary text-text-main'
              }`}
            >
              <Heart className={`w-6 h-6 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          )}

          <div 
            className="aspect-[4/5] relative bg-bg-secondary cursor-zoom-in group"
            onClick={() => setIsZoomed(true)}
          >
            <div 
              className="absolute inset-0 transition-colors duration-500"
              style={{ backgroundColor: customization.color + '15' }}
            />
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover mix-blend-multiply opacity-90 transition-transform duration-700 group-hover:scale-105"
            />
            
            {/* Zoom Indicator */}
            <div className="absolute bottom-10 right-10 p-4 rounded-full bg-white/10 backdrop-blur-md border border-white/20 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-4 group-hover:translate-y-0">
              <Maximize2 className="w-5 h-5 text-white" />
            </div>

            {customization.overlayImage && (
              <div className="absolute inset-0 flex items-center justify-center p-20 pointer-events-none">
                <img 
                  src={customization.overlayImage} 
                  className="max-w-full max-h-full object-contain opacity-95 drop-shadow-xl" 
                  alt="Overlay"
                />
              </div>
            )}
          </div>

          <div className="p-8 space-y-8 -mt-12 relative bg-bg-primary rounded-t-[50px] border-t border-border-main/30 shadow-2xl">
            <div className="flex justify-between items-start">
              <div className="space-y-1.5">
                <h2 className="text-3xl font-black text-text-main leading-tight uppercase tracking-tight">{product.name}</h2>
                <p className="text-accent-primary font-black uppercase text-[10px] tracking-[0.3em]">{product.category}</p>
              </div>
              <p className="text-2xl font-black text-text-main tracking-tighter">₹{product.price}</p>
            </div>

            <div className="flex bg-bg-secondary p-1.5 rounded-[50px] border border-accent-border/10">
              <button
                onClick={() => setActiveTab('info')}
                className={`flex-1 py-3 rounded-[50px] text-[10px] font-black uppercase tracking-widest transition-all ${
                  activeTab === 'info' ? 'copper-btn shadow-lg shadow-accent-border/20' : 'text-text-muted hover:text-text-main'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('customize')}
                className={`flex-1 py-3 rounded-[50px] text-[10px] font-black uppercase tracking-widest transition-all ${
                  activeTab === 'customize' ? 'copper-btn shadow-lg shadow-accent-border/20' : 'text-text-muted hover:text-text-main'
                }`}
              >
                Modify
              </button>
            </div>

            <div className="min-h-[140px]">
              {activeTab === 'info' ? (
                <div className="space-y-3">
                  <p className="text-text-muted leading-relaxed text-sm font-medium">{product.description}</p>
                  <p className="text-xs text-accent-border font-semibold bg-accent-primary/10 border border-accent-primary/25 rounded-xl px-3.5 py-2.5">
                    Want changes? Switch to Modify to personalize color, artwork, or text. Otherwise you will receive this exact item as printed.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <label className="text-[9px] uppercase tracking-[0.3em] text-text-muted font-black mb-4 block">
                      Base Chromatics
                    </label>
                    <div className="flex gap-4">
                      {product.colors?.map((color) => (
                        <button
                          key={color}
                          onClick={() => setCustomization(prev => ({ ...prev, color, isModified: true }))}
                          className={`w-10 h-10 rounded-full border-2 transition-all duration-300 ${
                            customization.color === color ? 'border-accent-primary scale-110 shadow-lg' : 'border-accent-border/30'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] uppercase tracking-[0.3em] text-text-muted font-black mb-3 block">
                      Custom Text / Name
                    </label>
                    <input
                      type="text"
                      value={customization.text || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomization(prev => ({
                          ...prev,
                          text: val,
                          isModified: Boolean(val.trim() || prev.overlayImage || prev.color !== (product.colors?.[0] || '#000000')),
                        }));
                      }}
                      placeholder="Add custom text, name, or note (optional)"
                      className="w-full h-11 bg-bg-secondary border border-border-main focus:border-accent-primary rounded-xl px-3.5 text-sm font-medium text-text-main placeholder:text-text-muted/60 outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] uppercase tracking-[0.3em] text-text-muted font-black mb-4 block">
                      Visual Synthesis
                    </label>
                    <label className="flex items-center justify-center w-full h-16 bg-bg-secondary border-2 border-dashed border-accent-border/20 rounded-2xl cursor-pointer hover:border-accent-primary/30 transition-all">
                      <div className="flex items-center gap-3 text-text-muted text-[10px] font-black uppercase tracking-widest">
                        <Upload className="w-4 h-4" />
                        <span>{customization.overlayImage ? 'Update Asset' : 'Import Asset'}</span>
                      </div>
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="fixed bottom-0 inset-x-0 p-6 bg-gradient-to-t from-bg-primary via-bg-primary to-transparent pointer-events-none">
          <div className="max-w-lg mx-auto flex items-center gap-3 pointer-events-auto">
            <QuantityControl
              quantity={quantity}
              onChange={(nextQty) => setQuantity(Math.max(1, nextQty))}
              min={1}
              className="h-12 bg-bg-secondary shadow-md shrink-0"
            />
            <button
              onClick={() => onAddToCart(product, customization, quantity)}
              className="flex-1 btn-primary h-12 flex items-center justify-center gap-2.5 transition-all shadow-2xl shadow-accent-primary/10 active:scale-[0.98]"
            >
              <ShoppingBag className="w-5 h-5" />
              Add to bag
            </button>
          </div>
        </div>
      </motion.div>

      {/* Lightbox / Zoom Overlay */}
      <AnimatePresence>
        {isZoomed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <button 
              onClick={() => setIsZoomed(false)}
              className="absolute top-10 right-10 z-10 text-white/60 hover:text-white p-4 transition-colors"
            >
              <X className="w-10 h-10" />
            </button>

            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative w-full h-full flex items-center justify-center"
            >
              <motion.div 
                className="relative cursor-grab active:cursor-grabbing w-full h-full flex items-center justify-center"
                drag
                dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
                dragElastic={0.2}
              >
                <motion.img
                  src={product.image}
                  className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-[0_30px_60px_rgba(0,0,0,0.5)] select-none"
                  whileHover={{ scale: 1.1 }}
                  transition={{ duration: 0.5 }}
                />
                
                {customization.overlayImage && (
                  <div className="absolute inset-0 flex items-center justify-center p-20 pointer-events-none">
                    <motion.img 
                      src={customization.overlayImage} 
                      className="max-w-[50%] max-h-[50%] object-contain opacity-95 drop-shadow-2xl" 
                      alt="Overlay"
                      layoutId="overlay-image"
                    />
                  </div>
                )}
              </motion.div>
            </motion.div>

            <div className="absolute bottom-10 left-1/2 -translate-x-1/2 text-white/40 text-[10px] font-black uppercase tracking-[0.3em]">
              Drag to pan • Pinch or click to explore
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
