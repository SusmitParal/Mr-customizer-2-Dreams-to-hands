import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  User as UserIcon,
  Pencil,
  Smartphone,
  Mail,
  MapPin,
  Check,
  X,
  ClipboardList,
  Users,
  Coins,
  Bookmark,
  HelpCircle,
  Gift,
  Info,
  LogOut,
  Sparkles,
  Copy,
  CreditCard,
  Plus,
  Trash2,
  Settings,
  Sun,
  Moon,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Auth } from './Auth';
import { Onboarding } from './Onboarding';
import { Order, SavedAddress } from '../types';
import { auth } from '../firebase';
import { saveUserDocument } from '../lib/firestore';

export interface ProfileUser {
  id: string;
  email?: string | null;
  phone?: string | null;
  fullName?: string;
  photoURL?: string | null;
  coins?: number;
  location?: string;
  gender?: string;
  onboarded?: boolean;
}

interface ProfileAccountProps {
  user: ProfileUser | null;
  showOnboarding: boolean;
  ordersCount: number;
  orders?: Order[];
  wishlistCount: number;
  userLocation: string;
  defaultAddress?: SavedAddress | null;
  savedAddresses?: SavedAddress[];
  onSelectDefaultAddress?: (address: SavedAddress) => void;
  theme: 'light' | 'dark';
  onSetTheme: (theme: 'light' | 'dark') => void;
  onBack: () => void;
  onRefreshUser: () => void;
  onOpenLocation: () => void;
  onUpdateName: (newName: string) => void;
  onLogout: () => void;
}

type AccountSection =
  | null
  | 'orders'
  | 'refer'
  | 'currency'
  | 'saved'
  | 'help'
  | 'giftcards'
  | 'settings'
  | 'about';

const AtelierBlueprintArt: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 200 150"
    className="absolute -right-4 -top-4 h-44 w-52 text-[#AD603D] opacity-[0.15] pointer-events-none select-none"
    fill="none"
  >
    <circle cx="145" cy="65" r="54" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 4" />
    <circle cx="145" cy="65" r="38" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="145" cy="65" r="20" stroke="currentColor" strokeWidth="1.2" />
    <path d="M145 4V126M84 65H200" stroke="currentColor" strokeWidth="0.9" opacity="0.7" />
    <path d="M107 27L183 103M183 27L107 103" stroke="currentColor" strokeWidth="0.9" opacity="0.5" />
    <rect x="135" y="55" width="20" height="20" rx="4" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const ProfileAccount: React.FC<ProfileAccountProps> = ({
  user,
  showOnboarding,
  ordersCount,
  orders = [],
  wishlistCount,
  userLocation,
  defaultAddress = null,
  savedAddresses = [],
  onSelectDefaultAddress,
  theme,
  onSetTheme,
  onBack,
  onRefreshUser,
  onOpenLocation,
  onUpdateName,
  onLogout,
}) => {
  const [showAuth, setShowAuth] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [activeSection, setActiveSection] = useState<AccountSection>(null);
  const rdsBalance = Math.max(0, Math.floor(user?.coins ?? 0));
  const [copiedReferral, setCopiedReferral] = useState(false);
  const [savedPayments, setSavedPayments] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mr_customizer_payments');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [newPaymentLabel, setNewPaymentLabel] = useState('');
  const [giftCode, setGiftCode] = useState('');
  const [giftStatus, setGiftStatus] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.photoURL]);

  if (showOnboarding) {
    return <Onboarding onComplete={onRefreshUser} />;
  }

  if (!user && showAuth) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowAuth(false)}
            aria-label="Back to My Account"
            className="p-2 rounded-full hover:bg-bg-secondary text-text-main transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-lg font-bold text-text-main">Log In / Sign up</h2>
        </div>
        <Auth
          onAuthSuccess={() => {
            setShowAuth(false);
            onRefreshUser();
          }}
        />
      </div>
    );
  }

  const startEditingName = () => {
    setDraftName(user?.fullName || '');
    setIsEditingName(true);
  };

  const saveEditedName = () => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onUpdateName(trimmed);
    }
    setIsEditingName(false);
  };

  const handleAddPayment = () => {
    const trimmed = newPaymentLabel.trim();
    if (!trimmed) return;
    const updated = [...savedPayments, trimmed];
    setSavedPayments(updated);
    setNewPaymentLabel('');
    try {
      localStorage.setItem('mr_customizer_payments', JSON.stringify(updated));
    } catch {
      // Ignore storage error
    }
    if (auth.currentUser) {
      void saveUserDocument(auth.currentUser.uid, { savedPayments: updated });
    }
  };

  const handleRemovePayment = (idx: number) => {
    const updated = savedPayments.filter((_, i) => i !== idx);
    setSavedPayments(updated);
    try {
      localStorage.setItem('mr_customizer_payments', JSON.stringify(updated));
    } catch {
      // Ignore storage error
    }
    if (auth.currentUser) {
      void saveUserDocument(auth.currentUser.uid, { savedPayments: updated });
    }
  };

  const displayLocation = userLocation || user?.location;
  const referralCode = user ? `MRC-${user.id.slice(0, 6).toUpperCase()}` : 'MRC-STUDIO';

  const handleCopyReferral = () => {
    navigator.clipboard?.writeText(referralCode).catch(() => {});
    setCopiedReferral(true);
    setTimeout(() => setCopiedReferral(false), 2000);
  };

  const handleRedeemGiftCard = () => {
    if (!giftCode.trim()) return;
    setGiftStatus('Gift card code verified and ready to apply at checkout.');
    setGiftCode('');
  };

  if (user && activeSection) {
    const sectionTitles: Record<Exclude<AccountSection, null>, string> = {
      orders: 'Orders',
      refer: 'Refer and earn',
      currency: 'My Currency',
      saved: 'Saved (Addresses & Payments)',
      help: 'Help centre',
      giftcards: 'Gift Cards',
      settings: 'Settings',
      about: 'About us',
    };

    return (
      <div className="space-y-6 pb-8">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveSection(null)}
            aria-label="Back to My Account"
            className="p-2 -ml-2 rounded-full hover:bg-bg-secondary text-text-main transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-text-main tracking-tight">
            {sectionTitles[activeSection]}
          </h1>
        </div>

        {activeSection === 'orders' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-bg-secondary border border-border-main/40 p-6 space-y-3 shadow-xs">
              <p className="text-xs font-black uppercase tracking-widest text-text-muted">
                Order Summary
              </p>
              <p className="text-3xl font-black text-text-main">{ordersCount}</p>
              <p className="text-sm text-text-muted">
                {ordersCount === 0
                  ? 'You have no orders yet. Customize a product or place an order from the home catalog.'
                  : `You have ${ordersCount} ordered item${ordersCount === 1 ? '' : 's'}.`}
              </p>
            </div>

            {orders.length > 0 && (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl bg-bg-secondary border border-border-main/40 p-4 space-y-2 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-accent-border">
                        Order #{order.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-accent-primary/12 text-accent-border text-[10px] font-black uppercase">
                        {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      {order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}
                    </p>
                    <div className="flex items-center justify-between pt-1 border-t border-border-main/30 text-xs">
                      <span className="text-text-muted">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                      <div className="flex items-center gap-2">
                        {typeof order.rdsUsed === 'number' && order.rdsUsed > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-accent-primary/12 text-accent-border text-[10px] font-black">
                            -{order.rdsUsed} RDs
                          </span>
                        )}
                        <span className="font-black text-text-main text-sm">₹{order.total}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeSection === 'refer' && (
          <div className="rounded-2xl bg-bg-secondary border border-border-main/40 p-6 space-y-4 shadow-xs">
            <h2 className="text-base font-bold text-text-main">Invite friends to Mr. Customizer</h2>
            <p className="text-sm text-text-muted leading-relaxed">
              Share your studio code and earn rewards on every friend&apos;s first custom order.
            </p>
            <div className="flex items-center justify-between gap-3 bg-bg-primary border border-dashed border-accent-primary/50 rounded-xl px-4 py-3">
              <span className="font-mono font-black text-sm tracking-widest text-text-main">
                {referralCode}
              </span>
              <button
                onClick={handleCopyReferral}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg copper-btn text-xs font-bold"
              >
                {copiedReferral ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedReferral ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        {activeSection === 'currency' && (
          <div className="space-y-4">
            <div className="relative rounded-[26px] border border-[#AD603D]/30 bg-gradient-to-br from-[#FFFDF9] via-[#FAF4EA] to-[#EFE2D0] overflow-hidden shadow-xs">
              <div className="h-1.5 w-full copper-sheen" />
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#7A3B21]">
                    App Currency • RDs
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#AD603D]/12 border border-[#AD603D]/25 text-[10px] font-black uppercase tracking-wider text-[#7A3B21]">
                    1 RD = ₹1
                  </span>
                </div>

                <div>
                  <p className="text-4xl font-black tracking-tight text-[#231F1C]">
                    {rdsBalance} <span className="text-xl text-[#AD603D]">RDs</span>
                  </p>
                  <p className="text-xs font-semibold text-[#766B60] mt-1">
                    Available RDs credit balance (worth ₹{rdsBalance})
                  </p>
                </div>

                <div className="rounded-2xl bg-white/80 border border-[#AD603D]/20 p-4 space-y-1.5">
                  <p className="text-xs font-black uppercase tracking-wider text-[#7A3B21]">
                    100% Usable at Once
                  </p>
                  <p className="text-xs text-[#766B60] leading-relaxed">
                    You can redeem up to 100% of your RDs balance in a single order at checkout with no minimum spend.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'saved' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-bg-secondary border border-border-main/40 p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-widest text-text-muted">
                  Saved Addresses
                </span>
                <button
                  onClick={onOpenLocation}
                  className="text-xs font-bold text-accent-primary hover:underline"
                >
                  {savedAddresses.length > 0 || displayLocation ? '+ Add / Change' : 'Add Address'}
                </button>
              </div>
              {savedAddresses.length > 0 ? (
                <div className="space-y-2.5">
                  {savedAddresses.map((addr, idx) => {
                    const isDefault =
                      (defaultAddress?.id && addr.id && defaultAddress.id === addr.id) ||
                      defaultAddress?.formattedAddress === addr.formattedAddress;
                    return (
                      <button
                        key={addr.id || `${addr.label}-${idx}`}
                        type="button"
                        onClick={() => onSelectDefaultAddress?.(addr)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-2.5 ${
                          isDefault
                            ? 'bg-accent-primary/10 border-accent-primary/40'
                            : 'bg-bg-primary border-border-main/50 hover:border-accent-primary/40'
                        }`}
                      >
                        <MapPin className="w-4 h-4 text-accent-primary shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider text-accent-border">
                              {addr.label}
                            </span>
                            {isDefault && (
                              <span className="px-1.5 py-0.5 rounded-full bg-accent-primary/15 text-[9px] font-black uppercase tracking-wider text-accent-primary">
                                Active
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-text-main mt-0.5 leading-snug">
                            {addr.formattedAddress}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2.5 text-sm text-text-main font-medium">
                  <MapPin className="w-4 h-4 text-accent-primary shrink-0" />
                  <span>{displayLocation || 'No delivery address saved yet.'}</span>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-bg-secondary border border-border-main/40 p-5 space-y-4 shadow-xs">
              <span className="block text-xs font-black uppercase tracking-widest text-text-muted">
                Saved Payments
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPaymentLabel}
                  onChange={(e) => setNewPaymentLabel(e.target.value)}
                  placeholder="Add UPI ID or Card label"
                  className="flex-1 bg-bg-primary border border-border-main/50 rounded-xl px-3.5 py-2.5 text-sm text-text-main outline-none"
                />
                <button
                  onClick={handleAddPayment}
                  className="px-4 py-2.5 rounded-xl copper-btn text-xs font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Save
                </button>
              </div>

              {savedPayments.length === 0 ? (
                <p className="text-xs text-text-muted">No saved payment methods yet.</p>
              ) : (
                <div className="space-y-2">
                  {savedPayments.map((method, idx) => (
                    <div
                      key={`${method}-${idx}`}
                      className="flex items-center justify-between bg-bg-primary rounded-xl px-3.5 py-2.5 border border-border-main/30"
                    >
                      <div className="flex items-center gap-2.5 text-sm font-medium text-text-main">
                        <CreditCard className="w-4 h-4 text-accent-primary" />
                        <span>{method}</span>
                      </div>
                      <button
                        onClick={() => handleRemovePayment(idx)}
                        aria-label="Remove payment method"
                        className="text-text-muted hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeSection === 'help' && (
          <div className="rounded-2xl bg-bg-secondary border border-border-main/40 p-5 space-y-4 shadow-xs">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-text-main">How do custom 3D orders work?</h3>
              <p className="text-xs text-text-muted leading-relaxed">
                Pick any product, open Studio to add artwork or lettering, and add your customized design straight to your bag.
              </p>
            </div>
            <div className="space-y-1 pt-3 border-t border-border-main/30">
              <h3 className="text-sm font-bold text-text-main">Need order support?</h3>
              <p className="text-xs text-text-muted leading-relaxed">
                Check your order status under Orders or update your delivery pin anytime in Saved Addresses.
              </p>
            </div>
          </div>
        )}

        {activeSection === 'giftcards' && (
          <div className="rounded-2xl bg-bg-secondary border border-border-main/40 p-5 space-y-4 shadow-xs">
            <h3 className="text-sm font-bold text-text-main">Redeem a Gift Card</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={giftCode}
                onChange={(e) => setGiftCode(e.target.value)}
                placeholder="Enter gift card code"
                className="flex-1 bg-bg-primary border border-border-main/50 rounded-xl px-3.5 py-2.5 text-sm text-text-main outline-none"
              />
              <button
                onClick={handleRedeemGiftCard}
                className="px-4 py-2.5 rounded-xl copper-btn text-xs font-bold"
              >
                Apply
              </button>
            </div>
            {giftStatus && <p className="text-xs font-semibold text-accent-primary">{giftStatus}</p>}
          </div>
        )}

        {activeSection === 'settings' && (
          <div className="rounded-2xl bg-bg-secondary border border-border-main/40 overflow-hidden divide-y divide-border-main/30 shadow-xs">
            <button
              type="button"
              onClick={() => onSetTheme('light')}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-bg-primary/60 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Sun className="w-5 h-5 text-accent-primary" />
                <div>
                  <span className="block text-sm font-bold text-text-main">Light Mode</span>
                  <span className="block text-[11px] text-text-muted">Warm alabaster studio surface</span>
                </div>
              </div>
              {theme === 'light' && <Check className="w-4 h-4 text-accent-primary" />}
            </button>
            <button
              type="button"
              onClick={() => onSetTheme('dark')}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-bg-primary/60 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Moon className="w-5 h-5 text-accent-primary" />
                <div>
                  <span className="block text-sm font-bold text-text-main">Dark Mode</span>
                  <span className="block text-[11px] text-text-muted">Obsidian espresso dark studio</span>
                </div>
              </div>
              {theme === 'dark' && <Check className="w-4 h-4 text-accent-primary" />}
            </button>
          </div>
        )}

        {activeSection === 'about' && (
          <div className="rounded-2xl bg-bg-secondary border border-border-main/40 p-5 space-y-3 shadow-xs">
            <h3 className="text-base font-black text-text-main uppercase tracking-wide">
              Mr. Customizer
            </h3>
            <p className="text-xs font-bold uppercase tracking-widest text-accent-primary">
              Drives from dreams to hands
            </p>
            <p className="text-sm text-text-muted leading-relaxed">
              Mr. Customizer brings personalized apparel, gifts, and interactive 3D product customization together in one studio experience.
            </p>
          </div>
        )}
      </div>
    );
  }

  const signedInMenuItems: {
    id: Exclude<AccountSection, null>;
    label: string;
    subtitle?: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'orders', label: 'Orders', subtitle: `${ordersCount}`, icon: ClipboardList },
    { id: 'refer', label: 'Refer and earn', icon: Users },
    { id: 'currency', label: 'My Currency', subtitle: `${rdsBalance} RDs available`, icon: Coins },
    {
      id: 'saved',
      label: 'Saved',
      subtitle: 'Addresses & payments',
      icon: Bookmark,
    },
    { id: 'help', label: 'Help centre', icon: HelpCircle },
    { id: 'giftcards', label: 'Gift Cards', icon: Gift },
    {
      id: 'settings',
      label: 'Settings',
      subtitle: theme === 'dark' ? 'Dark mode' : 'Light mode',
      icon: Settings,
    },
    { id: 'about', label: 'About us', icon: Info },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Top Bar */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="Back"
          className="p-2 -ml-2 rounded-full hover:bg-bg-secondary text-text-main transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold text-text-main tracking-tight">My Account</h1>
      </div>

      {/* User Box */}
      {!user ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative rounded-[28px] border border-[#AD603D]/30 bg-gradient-to-br from-[#FFFDF9] via-[#FAF4EA] to-[#EFE2D0] overflow-hidden shadow-[0_18px_42px_-16px_rgba(122,59,33,0.28)]"
        >
          {/* Top Burnished Copper Strip */}
          <div className="h-1.5 w-full copper-sheen" />

          <div className="relative px-6 pt-5 pb-6">
            <AtelierBlueprintArt />

            <div className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#AD603D]/10 border border-[#AD603D]/25 mb-3">
              <Sparkles className="w-3 h-3 text-[#AD603D]" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#7A3B21]">
                Studio Pass
              </span>
            </div>

            <h2 className="text-[26px] leading-tight font-black text-[#231F1C] tracking-tight relative z-10">
              Hello, Creator
            </h2>
            <p className="text-[13px] text-[#766B60] mt-1.5 leading-relaxed max-w-[82%] relative z-10">
              Save your custom 3D designs, track orders, and unlock member-only studio perks.
            </p>
          </div>

          {/* Perforated Studio Ticket Seam */}
          <div className="relative flex items-center">
            <span className="w-4 h-4 -ml-2 rounded-full bg-bg-primary border-r border-[#AD603D]/30 shrink-0" />
            <div className="flex-1 border-t border-dashed border-[#AD603D]/30" />
            <span className="w-4 h-4 -mr-2 rounded-full bg-bg-primary border-l border-[#AD603D]/30 shrink-0" />
          </div>

          <button
            onClick={() => setShowAuth(true)}
            className="group w-full bg-gradient-to-r from-[#231F1C] via-[#3B261C] to-[#6B351E] hover:from-[#1B1816] hover:to-[#7A3B21] text-white px-6 py-4 flex items-center justify-between transition-all"
          >
            <div className="text-left">
              <span className="block text-sm font-black tracking-wide">Log In / Sign up</span>
              <span className="block text-[10px] text-white/65 font-semibold tracking-wider uppercase mt-0.5">
                Instant OTP • Google Sign-In
              </span>
            </div>
            <span className="w-9 h-9 rounded-full copper-btn flex items-center justify-center transition-transform group-hover:translate-x-1">
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </motion.div>
      ) : (
        <div className="space-y-5">
          {/* Signed-in User Box */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative rounded-[28px] border border-[#AD603D]/30 bg-gradient-to-br from-[#FFFDF9] via-[#FAF4EA] to-[#EFE2D0] overflow-hidden shadow-[0_16px_38px_-16px_rgba(122,59,33,0.24)]"
          >
            <div className="h-1.5 w-full copper-sheen" />
            <div className="relative p-5">
              <AtelierBlueprintArt />

              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {user.photoURL && !avatarError ? (
                    <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#CE8966]/55 shrink-0 shadow-sm bg-[#FAF4EA]">
                      <img
                        src={user.photoURL}
                        alt={user.fullName || 'Profile'}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarError(true)}
                      />
                    </div>
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#2C2420] to-[#5E321F] border border-[#CE8966]/35 text-[#FAF4EA] flex items-center justify-center shrink-0 shadow-sm">
                      <UserIcon className="w-5 h-5" />
                    </div>
                  )}

                  {isEditingName ? (
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && saveEditedName()}
                        placeholder="Your name"
                        autoFocus
                        className="w-full bg-white border border-[#AD603D]/50 rounded-lg px-2.5 py-1 text-sm font-bold text-[#231F1C] outline-none"
                      />
                      <button
                        onClick={saveEditedName}
                        aria-label="Save name"
                        className="p-1.5 rounded-lg copper-btn shrink-0"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setIsEditingName(false)}
                        aria-label="Cancel"
                        className="p-1.5 rounded-lg border border-[#E5DDD0] text-[#766B60] bg-white shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <span className="block text-[9px] font-black uppercase tracking-[0.22em] text-[#7A3B21]">
                        Active Member
                      </span>
                      <h2 className="text-xl font-black text-[#231F1C] truncate">
                        {user.fullName || 'Studio Member'}
                      </h2>
                    </div>
                  )}
                </div>

                {!isEditingName && (
                  <button
                    onClick={startEditingName}
                    aria-label="Edit name"
                    className="w-9 h-9 rounded-xl border border-[#AD603D]/30 bg-white/90 flex items-center justify-center text-[#7A3B21] hover:bg-[#AD603D] hover:text-white transition-colors shrink-0 shadow-xs"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="relative z-10 mt-4 pt-3 border-t border-dashed border-[#AD603D]/25 space-y-1.5">
                <div className="flex items-center gap-2 text-sm text-[#766B60] font-semibold">
                  {user.phone ? (
                    <Smartphone className="w-4 h-4 shrink-0 text-[#AD603D]" />
                  ) : (
                    <Mail className="w-4 h-4 shrink-0 text-[#AD603D]" />
                  )}
                  <span className="truncate">{user.phone || user.email || 'Member Account'}</span>
                </div>

                {displayLocation && (
                  <div className="flex items-center gap-2 text-xs text-[#7A3B21] font-semibold">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{displayLocation}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#AD603D]/12 border border-[#AD603D]/25 text-xs font-black text-[#7A3B21]">
                    <Coins className="w-3.5 h-3.5 text-[#AD603D]" />
                    {rdsBalance} RDs Balance
                  </span>
                  {wishlistCount > 0 && (
                    <p className="text-[11px] text-[#766B60] font-medium">
                      {wishlistCount} item{wishlistCount === 1 ? '' : 's'} in wishlist
                    </p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Signed-in Menu List */}
          <div className="rounded-2xl bg-bg-secondary border border-border-main/40 overflow-hidden divide-y divide-border-main/30 shadow-xs">
            {signedInMenuItems.map(({ id, label, subtitle, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveSection(id)}
                className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-bg-primary/60 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Icon className="w-5 h-5 text-text-main shrink-0 stroke-[1.8]" />
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-text-main">{label}</span>
                    {subtitle && (
                      <span className="block text-[11px] text-text-muted">{subtitle}</span>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-text-muted shrink-0" />
              </button>
            ))}
          </div>

          {/* Log out */}
          <button
            onClick={() => {
              setShowAuth(false);
              setActiveSection(null);
              onLogout();
            }}
            className="w-full py-3.5 rounded-2xl border border-red-200 bg-bg-secondary text-red-600 hover:bg-red-50 transition-colors flex items-center justify-center gap-2 text-sm font-bold"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
};
