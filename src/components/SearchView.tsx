import React, { useState, useMemo } from 'react';
import { Search, Clock, X, Heart } from 'lucide-react';
import { Product } from '../types';
import { QuantityControl } from './QuantityControl';

interface SearchViewProps {
  products: Product[];
  wishlist: string[];
  onToggleWishlist: (productId: string, e?: React.MouseEvent) => void;
  onSelectProduct: (product: Product) => void;
  getCartQuantity: (productId: string) => number;
  onUpdateCartQuantity: (product: Product, delta: number) => void;
  onSetCartQuantity: (product: Product, quantity: number) => void;
}

const SEARCH_CATEGORIES = [
  'T-Shirts',
  'Water Bottles',
  'Keychains',
  'Mugs',
  'Hoodies',
  'Caps',
  'Phone Cases',
  'Tote Bags',
  'Stickers',
  'Add-ons',
  'Gift Boxes',
  'Posters',
];

const HISTORY_KEY = 'mr_customizer_search_history';

export const SearchView: React.FC<SearchViewProps> = ({
  products,
  wishlist,
  onToggleWishlist,
  onSelectProduct,
  getCartQuantity,
  onUpdateCartQuantity,
  onSetCartQuantity,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const saveHistory = (next: string[]) => {
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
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
      {/* Search Bar */}
      <form onSubmit={handleSubmit} className="relative">
        <Search className="w-4 h-4 text-text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search T-shirts, bottles, keychains..."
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

      {/* Categories in Tablet / Pill Shapes */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-text-muted">
            Categories
          </h2>
          {activeCategory && (
            <button
              onClick={() => setActiveCategory(null)}
              className="text-[11px] font-bold text-accent-primary hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {SEARCH_CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => handleSelectCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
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

      {/* History of Searches */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-text-muted">
            Search History
          </h2>
          {history.length > 0 && (
            <button
              onClick={() => saveHistory([])}
              className="text-[11px] font-bold text-text-muted hover:text-accent-primary"
            >
              Clear All
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-text-muted/80 bg-bg-secondary/60 border border-border-main/30 rounded-2xl px-4 py-3">
            Your recent searches will appear here.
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

      {/* Matching Results */}
      {showResults && (
        <div className="space-y-3 pt-2">
          <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-text-muted">
            Results ({filteredProducts.length})
          </h2>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-bg-secondary border border-border-main/40 p-8 text-center">
              <p className="text-sm font-bold text-text-main">No matching products found</p>
              <p className="text-xs text-text-muted mt-1">Try another keyword or category tablet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5">
              {filteredProducts.map((product) => {
                const qty = getCartQuantity(product.id);
                return (
                  <div
                    key={product.id}
                    className="rounded-2xl bg-bg-secondary border border-border-main/40 overflow-hidden flex flex-col shadow-xs"
                  >
                    <div
                      onClick={() => onSelectProduct(product)}
                      className="h-28 relative bg-bg-primary cursor-pointer overflow-hidden"
                    >
                      <img
                        src={product.image_url || product.image}
                        alt={product.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        onClick={(e) => onToggleWishlist(product.id, e)}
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
                        <p className="text-sm font-black text-text-main mt-0.5">₹{product.price}</p>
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
                          onClick={() => onUpdateCartQuantity(product, 1)}
                          className="w-full h-9 rounded-xl copper-btn text-[11px] font-black uppercase tracking-wider active:scale-95"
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
