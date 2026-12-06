import React, { useState, useMemo } from 'react';
import { Search, Loader2, ChevronRight, X } from 'lucide-react';
import { Product } from '../types';
import { STUDIO_CATEGORIES } from '../data';
import { getCategoryIcon } from './ProductVisual';

interface ShopProps {
  onSelectProduct: (product: Product) => void;
  wishlist: string[];
  onToggleWishlist: (productId: string, e?: React.MouseEvent) => void;
  products: Product[];
  loading: boolean;
  categories?: string[];
  onCategorySelect: (category: string) => void;
}

export const Shop: React.FC<ShopProps> = ({
  products,
  loading,
  categories,
  onCategorySelect,
}) => {
  const [search, setSearch] = useState('');

  const allCategories = useMemo(() => {
    const productCats = products.map((p) => p.category).filter(Boolean);
    const base = categories && categories.length > 0 ? categories : STUDIO_CATEGORIES;
    return Array.from(new Set([...productCats, ...base]));
  }, [products, categories]);

  const filteredCategories = useMemo(
    () =>
      allCategories.filter((cat) =>
        cat.toLowerCase().includes(search.trim().toLowerCase())
      ),
    [allCategories, search]
  );

  return (
    <div className="pb-32 bg-bg-primary min-h-screen">
      <div className="p-5 space-y-6 pt-6">
        <div className="flex justify-between items-baseline">
          <h2 className="text-base font-bold tracking-tight text-text-main">
            Studio Directory
          </h2>
          <span className="text-xs font-medium text-text-muted tabular-nums">
            {filteredCategories.length} categories
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter categories..."
            className="w-full h-11 bg-bg-secondary border border-border-main focus:border-accent-primary rounded-xl pl-10 pr-9 text-sm text-text-main placeholder:text-text-muted/60 outline-none transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear filter"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-main"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-24 flex justify-center items-center">
            <Loader2 className="w-6 h-6 text-accent-primary animate-spin opacity-60" />
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="py-20 text-center space-y-2 rounded-2xl bg-bg-secondary border border-border-main p-6">
            <p className="text-sm font-bold text-text-main">No matching categories</p>
            <p className="text-xs text-text-muted">Try another keyword.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5">
            {filteredCategories.map((category) => {
              const Icon = getCategoryIcon(category);
              const count = products.filter(
                (p) => p.category.toLowerCase() === category.toLowerCase()
              ).length;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onCategorySelect(category)}
                  className="group text-left rounded-2xl bg-bg-secondary border border-border-main hover:border-accent-primary/60 p-4 flex flex-col justify-between gap-4 transition-all active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-bg-primary border border-border-main flex items-center justify-center text-accent-primary group-hover:border-accent-primary/40 transition-colors">
                      <Icon className="w-5 h-5 stroke-[1.75]" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-accent-primary group-hover:translate-x-0.5 transition-all" />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-text-main leading-snug">
                      {category}
                    </p>
                    <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                      {count > 0 ? `${count} in catalog` : '3D customizable'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
