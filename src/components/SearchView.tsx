import React, { useState, useMemo, useEffect } from 'react';
import { Search, Clock, X, Heart, Brush } from 'lucide-react';
import { Product } from '../types';
import { STUDIO_CATEGORIES } from '../data';
import { QuantityControl } from './QuantityControl';
import { ProductVisual } from './ProductVisual';

interface SearchViewProps {
  products: Product[];
  wishlist: string[];
  onToggleWishlist: (productId: string, e?: React.MouseEvent) => void;
  onSelectProduct: (product: Product) => void;
  getCartQuantity: (productId: string) => number;
  onUpdateCartQuantity: (product: Product, delta: number) => void;
  onSetCartQuantity: (product: Product, quantity: number) => void;
  remoteHistory?: string[];
  onSaveHistory?: (history: string[]) => void;
  onOpenStudioCategory?: (category: string) => void;
  initialCategory?: string | null;
}

const HISTORY_KEY = 'mr_customizer_search_history';

export const SearchView: React.FC<SearchViewProps> = ({
  products,
  wishlist,
  onToggleWishlist,
  onSelectProduct,
  getCartQuantity,
  onUpdateCartQuantity,
  onSetCartQuantity,
  remoteHistory,
  onSaveHistory,
  onOpenStudioCategory,
  initialCategory = null,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(initialCategory);
  const [history, setHistory] = useState<string[]>(() => {
    if (remoteHistory && remoteHistory.length > 0) return remoteHistory;
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (remoteHistory) {
      setHistory(remoteHistory);
    }
  }, [remoteHistory]);

  const categories = useMemo(() => {
    const fromProducts = products.map((p) => p.category).filter(Boolean);
    const merged = Array.from(new Set([...fromProducts, ...STUDIO_CATEGORIES.slice(0, 12)]));
    return merged.slice(0, 16);
  }, [products]);

  const saveHistory = (next: string[]) => {
    const bounded = next.slice(0, 10);
    setHistory(bounded);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(bounded));
    } catch {
      // Ignore storage error
    }
    onSaveHistory?.(bounded);
  };

  const recordSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const deduped = [clean, ...history.filter((h) => h.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
    saveHistory(deduped);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    recordSearch(query);
  };

  const handleSelectCategory = (cat: string) => {
    if (activeCategory === cat) {
      setActiveCategory(null);
    } else {
      setActiveCategory(cat);
      recordSearch(cat);
    }
  };

  const handleHistoryClick = (term: string) => {
    setQuery(term);
    setActiveCategory(null);
    recordSearch(term);
  };

  const removeHistoryItem = (term: string, e: React.MouseEvent) => {
    e.stopPropagation();
    saveHistory(history.filter((h) => h !== term));
  };

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q && !activeCategory) return [];

    return products.filter((p) => {
      const matchesCategory = activeCategory
        ? p.category.toLowerCase() === activeCategory.toLowerCase()
        : true;
      const matchesQuery = q
        ? p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        : true;
      return matchesCategory && matchesQuery;
    });
  }, [products, query, activeCategory]);

  const showResults = Boolean(query.trim() || activeCategory);

  return (
    <div className="p-5 space-y-6 pb-28">
      <form onSubmit={handleSubmit} className="relative">
        <Search className="w-4 h-4 text-text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search catalog or studio items..."
          autoFocus
          className="w-full h-12 bg-bg-secondary border border-border-main/60 focus:border-accent-primary rounded-2xl pl-11 pr-10 text-sm font-medium text-text-main placeholder:text-text-muted/60 outline-none shadow-xs transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-text-muted hover:text-text-main"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Categories
          </h2>
          {activeCategory && (
            <button
              type="button"
              onClick={() => setActiveCategory(null)}
              className="text-xs font-bold text-accent-primary hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                  isActive
                    ? 'copper-btn'
                    : 'bg-bg-secondary text-text-main border-border-main hover:border-accent-primary/60'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Recent Searches
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => saveHistory([])}
              className="text-xs font-bold text-text-muted hover:text-accent-primary"
            >
              Clear All
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-text-muted bg-bg-secondary/60 border border-border-main/40 rounded-2xl px-4 py-3">
            Your recent searches sync to your account here.
          </p>
        ) : (
          <div className="rounded-2xl bg-bg-secondary border border-border-main/40 divide-y divide-border-main/30 overflow-hidden">
            {history.map((term) => (
              <div
                key={term}
                onClick={() => handleHistoryClick(term)}
                className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-bg-primary/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Clock className="w-4 h-4 text-text-muted shrink-0" />
                  <span className="text-sm font-medium text-text-main truncate">{term}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => removeHistoryItem(term, e)}
                  aria-label={`Remove ${term}`}
                  className="p-1 text-text-muted hover:text-text-main shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showResults && (
        <div className="space-y-3 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted tabular-nums">
            Catalog Results ({filteredProducts.length})
          </h2>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-bg-secondary border border-border-main p-6 text-center space-y-3">
              <p className="text-sm font-bold text-text-main">
                No published catalog items for &ldquo;{activeCategory || query.trim()}&rdquo; yet
              </p>
              <p className="text-xs text-text-muted">
                You can customize this item directly in our interactive 3D Studio.
              </p>
              {onOpenStudioCategory && (
                <button
                  type="button"
                  onClick={() => onOpenStudioCategory(activeCategory || query.trim() || 'T-Shirts')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl copper-btn text-xs font-bold"
                >
                  <Brush className="w-3.5 h-3.5" />
                  Customize in 3D Studio
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5">
              {filteredProducts.map((product) => {
                const qty = getCartQuantity(product.id);
                return (
                  <div
                    key={product.id}
                    className="rounded-2xl bg-bg-secondary border border-border-main overflow-hidden flex flex-col shadow-xs"
                  >
                    <div
                      onClick={() => onSelectProduct(product)}
                      className="h-28 relative bg-bg-primary cursor-pointer overflow-hidden"
                    >
                      <ProductVisual
                        image={product.image}
                        imageUrl={product.image_url}
                        name={product.name}
                        category={product.category}
                      />
                      <button
                        type="button"
                        onClick={(e) => onToggleWishlist(product.id, e)}
                        aria-label="Toggle wishlist"
                        className={`absolute top-2 right-2 p-1.5 rounded-full backdrop-blur-md ${
                          wishlist.includes(product.id)
                            ? 'copper-btn'
                            : 'bg-bg-primary/85 text-text-main/75'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${wishlist.includes(product.id) ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-text-main truncate">{product.name}</h4>
                        <p className="text-sm font-black text-text-main mt-0.5 tabular-nums">
                          {product.price > 0 ? `₹${product.price}` : 'Custom Order'}
                        </p>
                      </div>

                      {qty > 0 ? (
                        <QuantityControl
                          quantity={qty}
                          onChange={(nextQty) => onSetCartQuantity(product, nextQty)}
                          min={0}
                          compact
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUpdateCartQuantity(product, 1)}
                          className="w-full h-9 rounded-xl copper-btn text-xs font-bold active:scale-95"
                        >
                          Add to Cart
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
