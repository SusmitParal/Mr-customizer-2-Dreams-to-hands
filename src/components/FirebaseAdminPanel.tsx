import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Loader2,
  Package,
  Sliders,
  Gift,
  ClipboardList,
  Check,
  RefreshCw,
} from 'lucide-react';
import { AppConfig, GiftCard, Order, Product } from '../types';
import { STUDIO_CATEGORIES } from '../data';
import {
  saveAppConfigToFirestore,
  saveProductToFirestore,
  deleteProductFromFirestore,
  createGiftCardInFirestore,
  listGiftCardsForAdmin,
  listAllOrdersForAdmin,
  updateOrderStatusInFirestore,
} from '../lib/firestore';

interface FirebaseAdminPanelProps {
  appConfig: AppConfig;
  products: Product[];
  onNotify?: (msg: string) => void;
}

type AdminTab = 'config' | 'products' | 'orders' | 'giftcards';

export const FirebaseAdminPanel: React.FC<FirebaseAdminPanelProps> = ({
  appConfig,
  products,
  onNotify,
}) => {
  const [tab, setTab] = useState<AdminTab>('config');
  const [configDraft, setConfigDraft] = useState<AppConfig>(appConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  // New Product form
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState(STUDIO_CATEGORIES[0]);
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('25');
  const [prodImage, setProdImage] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Gift Cards
  const [giftCards, setGiftCards] = useState<GiftCard[]>([]);
  const [newGiftCode, setNewGiftCode] = useState('');
  const [newGiftValue, setNewGiftValue] = useState('50');
  const [loadingGifts, setLoadingGifts] = useState(false);

  // Admin Orders
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    setConfigDraft(appConfig);
  }, [appConfig]);

  const loadGiftCards = async () => {
    setLoadingGifts(true);
    try {
      const list = await listGiftCardsForAdmin();
      setGiftCards(list);
    } catch {
      onNotify?.('Could not load gift cards.');
    } finally {
      setLoadingGifts(false);
    }
  };

  const loadAllOrders = async () => {
    setLoadingOrders(true);
    try {
      const list = await listAllOrdersForAdmin();
      setAllOrders(list);
    } catch {
      onNotify?.('Could not load orders.');
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (tab === 'giftcards') void loadGiftCards();
    if (tab === 'orders') void loadAllOrders();
  }, [tab]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await saveAppConfigToFirestore(configDraft);
      onNotify?.('Firebase app configuration updated live.');
    } catch {
      onNotify?.('Failed to save configuration to Firebase.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim()) return;
    setSavingProduct(true);
    try {
      await saveProductToFirestore({
        name: prodName.trim(),
        category: prodCategory,
        description: prodDesc.trim(),
        price: Number(prodPrice) || 0,
        stock: Number(prodStock) || 0,
        image: prodImage.trim(),
        colors: ['#231F1C', '#FFFFFF', '#AD603D'],
        active: true,
      });
      setProdName('');
      setProdPrice('');
      setProdDesc('');
      setProdImage('');
      onNotify?.('Product published to Firebase catalog.');
    } catch {
      onNotify?.('Failed to publish product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteProductFromFirestore(id);
      onNotify?.('Product removed from Firebase.');
    } catch {
      onNotify?.('Could not delete product.');
    }
  };

  const handleCreateGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGiftCode.trim()) return;
    try {
      await createGiftCardInFirestore(newGiftCode, Number(newGiftValue) || 50);
      setNewGiftCode('');
      onNotify?.('Gift card created in Firebase.');
      void loadGiftCards();
    } catch {
      onNotify?.('Failed to create gift card.');
    }
  };

  const handleStatusChange = async (order: Order, nextStatus: Order['status']) => {
    if (!order.userId) return;
    try {
      await updateOrderStatusInFirestore(order.userId, order.id, nextStatus);
      setAllOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o))
      );
      onNotify?.(`Order marked ${nextStatus}.`);
    } catch {
      onNotify?.('Failed to update order status.');
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'config', label: 'App Control', icon: Sliders },
    { id: 'products', label: 'Catalog', icon: Package },
    { id: 'orders', label: 'Orders', icon: ClipboardList },
    { id: 'giftcards', label: 'Gift Cards', icon: Gift },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-4 gap-1.5 p-1 bg-bg-secondary border border-border-main rounded-2xl">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-2 px-1.5 rounded-xl text-[11px] font-bold flex flex-col items-center gap-1 transition-all ${
              tab === id ? 'copper-btn' : 'text-text-muted hover:text-text-main'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span className="truncate max-w-full">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'config' && (
        <form onSubmit={handleSaveConfig} className="space-y-4 rounded-2xl bg-bg-secondary border border-border-main p-5">
          <h3 className="text-sm font-bold text-text-main">Global Firebase Controls</h3>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-text-muted mb-1">Store Name</label>
              <input
                type="text"
                value={configDraft.storeName}
                onChange={(e) => setConfigDraft({ ...configDraft, storeName: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main outline-none focus:border-accent-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-text-muted mb-1">Hero Headline</label>
              <input
                type="text"
                value={configDraft.heroTitle}
                onChange={(e) => setConfigDraft({ ...configDraft, heroTitle: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main outline-none focus:border-accent-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-text-muted mb-1">Hero Subtitle</label>
              <textarea
                rows={2}
                value={configDraft.heroSubtitle}
                onChange={(e) => setConfigDraft({ ...configDraft, heroSubtitle: e.target.value })}
                className="w-full p-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main outline-none focus:border-accent-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-text-muted mb-1">Store Announcement Banner (optional)</label>
              <input
                type="text"
                value={configDraft.announcement}
                onChange={(e) => setConfigDraft({ ...configDraft, announcement: e.target.value })}
                placeholder="Leave blank to keep home screen minimal"
                className="w-full h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main outline-none focus:border-accent-primary"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-text-muted mb-1">Welcome RDs</label>
                <input
                  type="number"
                  min={0}
                  value={configDraft.welcomeRds}
                  onChange={(e) => setConfigDraft({ ...configDraft, welcomeRds: Number(e.target.value) || 0 })}
                  className="w-full h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-text-muted mb-1">Delivery Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={configDraft.deliveryFee}
                  onChange={(e) => setConfigDraft({ ...configDraft, deliveryFee: Number(e.target.value) || 0 })}
                  className="w-full h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-text-muted mb-1">Free Above (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={configDraft.freeDeliveryAbove}
                  onChange={(e) => setConfigDraft({ ...configDraft, freeDeliveryAbove: Number(e.target.value) || 0 })}
                  className="w-full h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {(
                [
                  ['enableStudio', 'Enable 3D Studio'],
                  ['enableRds', 'Enable RDs Currency'],
                  ['enableOrders', 'Enable Checkout & Orders'],
                  ['enableGiftCards', 'Enable Gift Cards'],
                  ['maintenanceMode', 'Pause Store (Maintenance Mode)'],
                ] as const
              ).map(([key, title]) => (
                <label
                  key={key}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-bg-primary border border-border-main cursor-pointer"
                >
                  <span className="text-xs font-semibold text-text-main">{title}</span>
                  <input
                    type="checkbox"
                    checked={configDraft[key]}
                    onChange={(e) => setConfigDraft({ ...configDraft, [key]: e.target.checked })}
                    className="w-4 h-4 accent-[#AD603D]"
                  />
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="w-full h-11 rounded-xl copper-btn text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Publish Config to Firebase
          </button>
        </form>
      )}

      {tab === 'products' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateProduct} className="space-y-3 rounded-2xl bg-bg-secondary border border-border-main p-5">
            <h3 className="text-sm font-bold text-text-main">Add Catalog Product</h3>
            <input
              type="text"
              required
              placeholder="Product name"
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                className="h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main outline-none"
              >
                {STUDIO_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                placeholder="Price in ₹ (0 = Custom)"
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                className="h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main tabular-nums outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={0}
                placeholder="Stock"
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                className="h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main tabular-nums outline-none"
              />
              <input
                type="url"
                placeholder="Real photo URL (optional)"
                value={prodImage}
                onChange={(e) => setProdImage(e.target.value)}
                className="h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main outline-none"
              />
            </div>
            <input
              type="text"
              placeholder="Short description (optional)"
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main outline-none"
            />
            <button
              type="submit"
              disabled={savingProduct}
              className="w-full h-10 rounded-xl copper-btn text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {savingProduct ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Publish Product
            </button>
          </form>

          <div className="rounded-2xl bg-bg-secondary border border-border-main p-4 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Live Firebase Products ({products.length})
            </h4>
            {products.length === 0 ? (
              <p className="text-xs text-text-muted">No products in Firestore yet.</p>
            ) : (
              products.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-primary border border-border-main"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-main truncate">{p.name}</p>
                    <p className="text-xs text-text-muted tabular-nums">
                      {p.category} · {p.price > 0 ? `₹${p.price}` : 'Custom Quote'} · Stock {p.stock}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="p-2 text-text-muted hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="rounded-2xl bg-bg-secondary border border-border-main p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-text-main">All Customer Orders</h3>
            <button
              type="button"
              onClick={loadAllOrders}
              className="p-1.5 rounded-lg border border-border-main text-text-muted hover:text-text-main"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {loadingOrders ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-accent-primary" />
            </div>
          ) : allOrders.length === 0 ? (
            <p className="text-xs text-text-muted">No orders placed yet.</p>
          ) : (
            <div className="space-y-2.5">
              {allOrders.map((order) => (
                <div key={order.id} className="p-3.5 rounded-xl bg-bg-primary border border-border-main space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-text-main">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="text-xs font-black text-accent-primary tabular-nums">
                      ₹{order.total}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted">
                    {order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-text-muted truncate">
                      {order.deliveryLocation || 'No address'}
                    </span>
                    <select
                      value={order.status}
                      onChange={(e) => handleStatusChange(order, e.target.value as Order['status'])}
                      className="h-8 px-2 rounded-lg bg-bg-secondary border border-border-main text-xs font-bold text-text-main"
                    >
                      <option value="pending">Pending</option>
                      <option value="processing">Processing</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'giftcards' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateGiftCard} className="rounded-2xl bg-bg-secondary border border-border-main p-5 space-y-3">
            <h3 className="text-sm font-bold text-text-main">Create RDs Gift Card</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Code (e.g. WELCOME50)"
                value={newGiftCode}
                onChange={(e) => setNewGiftCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                className="h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm font-mono text-text-main outline-none"
              />
              <input
                type="number"
                min={1}
                placeholder="RDs value"
                value={newGiftValue}
                onChange={(e) => setNewGiftValue(e.target.value)}
                className="h-10 px-3 rounded-xl bg-bg-primary border border-border-main text-sm text-text-main tabular-nums outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full h-10 rounded-xl copper-btn text-xs font-bold flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              Create Gift Card
            </button>
          </form>

          <div className="rounded-2xl bg-bg-secondary border border-border-main p-4 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Issued Gift Cards ({giftCards.length})
            </h4>
            {loadingGifts ? (
              <Loader2 className="w-5 h-5 animate-spin text-accent-primary" />
            ) : giftCards.length === 0 ? (
              <p className="text-xs text-text-muted">No gift cards issued yet.</p>
            ) : (
              giftCards.map((gc) => (
                <div
                  key={gc.code}
                  className="flex items-center justify-between p-3 rounded-xl bg-bg-primary border border-border-main text-xs"
                >
                  <span className="font-mono font-bold text-text-main">{gc.code}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="font-bold text-accent-primary">{gc.rdsValue} RDs</span>
                    <span className={gc.active ? 'text-emerald-600 font-bold' : 'text-text-muted'}>
                      {gc.active ? 'Active' : 'Redeemed'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
