import React, { useState } from 'react';
import { Search, Loader2, ChevronRight } from 'lucide-react';
import { Product } from '../types';
import { motion } from 'framer-motion';

interface ShopProps {
  onSelectProduct: (product: Product) => void;
  wishlist: string[];
  onToggleWishlist: (productId: string, e?: React.MouseEvent) => void;
  products: Product[];
  loading: boolean;
  onCategorySelect: (category: string) => void;
}

const CATEGORIES = [
  { name: "Keychains", image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=300&q=80" },
  { name: "Add-ons", image: "https://images.unsplash.com/photo-1590156221122-c446526367ec?auto=format&fit=crop&w=300&q=80" },
  { name: "Pens", image: "https://images.unsplash.com/photo-1585336261022-69c66d1b7ab7?auto=format&fit=crop&w=300&q=80" },
  { name: "Mugs", image: "https://images.unsplash.com/photo-1514228742587-6b1558fbed20?auto=format&fit=crop&w=300&q=80" },
  { name: "Water bottles", image: "https://images.unsplash.com/photo-1602143399827-bd939e9347d8?auto=format&fit=crop&w=300&q=80" },
  { name: "T-shirts", image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=300&q=80" },
  { name: "Hoodies", image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=300&q=80" },
  { name: "Caps", image: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=300&q=80" },
  { name: "Tote bags", image: "https://images.unsplash.com/photo-1591348115749-c4665847c910?auto=format&fit=crop&w=300&q=80" },
  { name: "Phone cases", image: "https://images.unsplash.com/photo-1586105251263-22875d04cc51?auto=format&fit=crop&w=300&q=80" },
  { name: "Laptop skins", image: "https://images.unsplash.com/photo-1585338107529-13afc5f02586?auto=format&fit=crop&w=300&q=80" },
  { name: "Mouse pads", image: "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=300&q=80" },
  { name: "Notebooks & diaries", image: "https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=300&q=80" },
  { name: "Photo frames", image: "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=300&q=80" },
  { name: "Wall clocks", image: "https://images.unsplash.com/photo-1563861826100-9cb868fdbe1c?auto=format&fit=crop&w=300&q=80" },
  { name: "Cushions", image: "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=300&q=80" },
  { name: "Pillows", image: "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=300&q=80" },
  { name: "Wallets", image: "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=300&q=80" },
  { name: "Card holders", image: "https://images.unsplash.com/photo-1618384887929-16ec33faf9c1?auto=format&fit=crop&w=300&q=80" },
  { name: "Bracelets", image: "https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=300&q=80" },
  { name: "Necklaces", image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=300&q=80" },
  { name: "Rings", image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=300&q=80" },
  { name: "Watches", image: "https://images.unsplash.com/photo-1524592091214-8c97af1c4aa1?auto=format&fit=crop&w=300&q=80" },
  { name: "Badges", image: "https://images.unsplash.com/photo-1589118949245-7d40cb841997?auto=format&fit=crop&w=300&q=80" },
  { name: "Stickers", image: "https://images.unsplash.com/photo-1572375927902-1c09367532c5?auto=format&fit=crop&w=300&q=80" },
  { name: "Magnets", image: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=300&q=80" },
  { name: "Coasters", image: "https://images.unsplash.com/photo-1614728263952-84ea206f9c45?auto=format&fit=crop&w=300&q=80" },
  { name: "Greeting cards", image: "https://images.unsplash.com/photo-1607082349566-187342175e2f?auto=format&fit=crop&w=300&q=80" },
  { name: "Calendars", image: "https://images.unsplash.com/photo-1506784911079-5214c670402f?auto=format&fit=crop&w=300&q=80" },
  { name: "Posters", image: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=300&q=80" },
  { name: "Photo books", image: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=300&q=80" },
  { name: "Puzzles", image: "https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=300&q=80" },
  { name: "Playing cards", image: "https://images.unsplash.com/photo-1541272043232-a567676774e1?auto=format&fit=crop&w=300&q=80" },
  { name: "ID cards", image: "https://images.unsplash.com/photo-1589118949245-7d40cb841997?auto=format&fit=crop&w=300&q=80" },
  { name: "Luggage tags", image: "https://images.unsplash.com/photo-1563911302283-d2bc129e7570?auto=format&fit=crop&w=300&q=80" },
  { name: "Car/bike stickers", image: "https://images.unsplash.com/photo-1594824464562-06085144672a?auto=format&fit=crop&w=300&q=80" },
  { name: "Earphone cases", image: "https://images.unsplash.com/photo-1588423637483-e192f588636e?auto=format&fit=crop&w=300&q=80" },
  { name: "USB drives", image: "https://images.unsplash.com/photo-1526733169359-ab1146811c8a?auto=format&fit=crop&w=300&q=80" },
  { name: "Desk nameplates", image: "https://images.unsplash.com/photo-1589118949245-7d40cb841997?auto=format&fit=crop&w=300&q=80" },
  { name: "LED name signs", image: "https://images.unsplash.com/photo-1563245372-f21d139f8857?auto=format&fit=crop&w=300&q=80" },
  { name: "Acrylic plaques", image: "https://images.unsplash.com/photo-1589118949245-7d40cb841997?auto=format&fit=crop&w=300&q=80" },
  { name: "Wooden plaques", image: "https://images.unsplash.com/photo-1566125882500-87e10f726cdc?auto=format&fit=crop&w=300&q=80" },
  { name: "Chocolates/candy packaging", image: "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=300&q=80" },
  { name: "Gift boxes", image: "https://images.unsplash.com/photo-1549465220-1d8c9d9c6713?auto=format&fit=crop&w=300&q=80" },
  { name: "Wedding/invitation cards", image: "https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=300&q=80" }
];

export const Shop: React.FC<ShopProps> = ({ onSelectProduct, products, loading, onCategorySelect }) => {
  const [search, setSearch] = useState('');

  const filteredCategories = CATEGORIES.filter(cat => 
    cat.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="pb-32 bg-bg-primary min-h-screen">
      <div className="p-6 space-y-10 mt-2 pt-10">
        <div className="flex justify-between items-center px-1">
          <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-text-muted opacity-70">Department Directory</h2>
          <span className="text-[9px] font-black text-accent-primary uppercase tracking-[0.2em] bg-accent-primary/10 border border-accent-border/20 px-3 py-1 rounded-full">{filteredCategories.length} Modules</span>
        </div>

        {loading ? (
          <div className="py-24 flex justify-center items-center">
            <Loader2 className="w-6 h-6 text-accent-primary animate-spin opacity-50" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5 px-1">
            {filteredCategories.map((category, index) => (
              <motion.button
                key={category.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.02 }}
                whileHover={{ scale: 1.03, y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onCategorySelect(category.name)}
                className="aspect-square relative overflow-hidden rounded-[40px] group transition-all shadow-sm hover:shadow-xl border border-accent-border/20 card-surface"
              >
                {/* Background Image */}
                <div className="absolute inset-0">
                  <img 
                    src={category.image} 
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                    alt={category.name} 
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent transition-opacity duration-500" />
                </div>

                <div className="relative h-full p-7 flex flex-col justify-between items-start text-left z-10">
                  <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/20 group-hover:bg-accent-primary transition-colors">
                    <Search className="w-4 h-4 text-white" />
                  </div>
                  <div className="space-y-1.5 w-full">
                    <p className="text-[12px] font-black uppercase tracking-tight text-white leading-tight break-words">
                      {category.name}
                    </p>
                    <div className="flex items-center gap-2 text-[8px] font-black text-accent-primary opacity-0 group-hover:opacity-100 transition-all transform translate-x-[-8px] group-hover:translate-x-0 uppercase tracking-[0.2em]">
                      <span>Browse</span>
                      <ChevronRight className="w-2.5 h-2.5" />
                    </div>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        )}

        {filteredCategories.length === 0 && (
          <div className="py-32 text-center space-y-5">
            <div className="w-24 h-24 bg-bg-secondary rounded-full flex items-center justify-center mx-auto text-text-muted/20 shadow-sm border border-border-main/20">
              <Search className="w-8 h-8" />
            </div>
            <p className="text-text-muted font-black text-[10px] uppercase tracking-[0.3em] opacity-60">Zero results discovered</p>
          </div>
        )}
      </div>
    </div>
  );
};

