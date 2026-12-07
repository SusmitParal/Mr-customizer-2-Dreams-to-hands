import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Home,
  Brush,
  ShoppingBag,
  User,
  Search,
  Heart,
  Loader2,
  Pencil,
  Info,
  ArrowRight,
  Check,
  Coins,
  MapPin,
  X,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shop } from './components/Shop';
import { ProductDetail } from './components/ProductDetail';
import { DesignerStudio } from './components/DesignerStudio';
import { ProfileAccount } from './components/ProfileAccount';
import { AddressLocator } from './components/AddressLocator';
import { SearchView } from './components/SearchView';
import { QuantityControl } from './components/QuantityControl';
import { CompleteProfileGate } from './components/CompleteProfileGate';
import { ProductVisual, getCategoryIcon } from './components/ProductVisual';

import {
  AppConfig,
  CartItem,
  Customization,
  Order,
  Product,
  SavedAddress,
  StudioDesign,
} from './types';
import { DEFAULT_APP_CONFIG, STUDIO_CATEGORIES } from './data';
import { auth } from './firebase';
import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  testFirestoreConnection,
  subscribeToAppConfig,
  subscribeToCatalogProducts,
  subscribeToUserDocument,
  subscribeToUserOrders,
  subscribeToUserDesigns,
  saveUserDocument,
  createUserOrder,
  CompletedProfileData,
} from './lib/firestore';
import { exportDesignCanvasBlob } from './utils/designCanvas';
import { uploadDesignImage } from './utils/uploadImage';

type Tab = 'home' | 'search' | 'shop' | 'studio' | 'cart' | 'profile';

interface AppUser {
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

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('mr_customizer_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [showSplash, setShowSplash] = useState(true);
  const [appConfig, setAppConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productDetailTab, setProductDetailTab] = useState<'info' | 'customize'>('info');
  const [editingCartIndex, setEditingCartIndex] = useState<number | null>(null);
  const [modifyPrompt, setModifyPrompt] = useState<{
    product: Product;
    quantity: number;
    goToCartOnConfirm: boolean;
  } | null>(null);
  const [confirmedAsPrintedIds, setConfirmedAsPrintedIds] = useState<string[]>([]);

  const [studioInitialCategory, setStudioInitialCategory] = useState<string | null>(null);
  const [searchInitialCategory, setSearchInitialCategory] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mr_customizer_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [savedPayments, setSavedPayments] = useState<string[]>([]);

  const [user, setUser] = useState<AppUser | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersCount, setOrdersCount] = useState(0);
  const [savedDesigns, setSavedDesigns] = useState<StudioDesign[]>([]);
  const [userLocation, setUserLocation] = useState<string>('');
  const [defaultAddress, setDefaultAddress] = useState<SavedAddress | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [checkingProfile, setCheckingProfile] = useState(false);
  const [incompleteGoogleUser, setIncompleteGoogleUser] = useState<FirebaseUser | null>(null);
  const [useRds, setUseRds] = useState(true);
  const [headerAvatarError, setHeaderAvatarError] = useState(false);
  const [authResolved, setAuthResolved] = useState(false);
  const [checkoutStatus, setCheckoutStatus] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const firestoreHydratedUidRef = useRef<string | null>(null);
  const skipNextCartSyncRef = useRef(false);
  const hasAutoPromptedLocationRef = useRef(false);
  const cartRef = useRef<CartItem[]>(cart);
  const wishlistRef = useRef<string[]>(wishlist);
  const welcomeRdsRef = useRef<number>(appConfig.welcomeRds);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    wishlistRef.current = wishlist;
  }, [wishlist]);

  useEffect(() => {
    welcomeRdsRef.current = appConfig.welcomeRds;
  }, [appConfig.welcomeRds]);

  const notify = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  useEffect(() => {
    const handleSetTab = (e: Event) => {
      const detail = (e as CustomEvent<Tab>).detail;
      setActiveTab(detail);
    };
    window.addEventListener('set-tab', handleSetTab);
    return () => window.removeEventListener('set-tab', handleSetTab);
  }, []);

  const mapFirebaseUser = (fbUser: FirebaseUser | null): AppUser | null => {
    if (!fbUser) return null;
    const savedLoc = localStorage.getItem(`mr_customizer_loc_${fbUser.uid}`) || '';
    const savedName = localStorage.getItem(`mr_customizer_name_${fbUser.uid}`) || '';
    const savedDefaultRaw = localStorage.getItem(`mr_customizer_default_addr_${fbUser.uid}`);
    if (savedDefaultRaw) {
      try {
        const parsed = JSON.parse(savedDefaultRaw) as SavedAddress;
        setDefaultAddress((prev) => prev || parsed);
      } catch {
        // Ignore parse error
      }
    }
    if (savedLoc) setUserLocation((prev) => prev || savedLoc);
    return {
      id: fbUser.uid,
      email: fbUser.email,
      phone: fbUser.phoneNumber,
      fullName: savedName || fbUser.displayName || fbUser.phoneNumber || 'Studio Member',
      photoURL: fbUser.photoURL || null,
      location: savedLoc || undefined,
      onboarded: true,
    };
  };

  const handleSetTheme = (nextTheme: 'light' | 'dark') => {
    setTheme(nextTheme);
    if (user) {
      void saveUserDocument(user.id, { theme: nextTheme }).catch(() => {
        notify('Could not sync theme preference to Firebase.');
      });
    }
  };

  const handleUpdateName = (newName: string) => {
    if (!user) return;
    try {
      localStorage.setItem(`mr_customizer_name_${user.id}`, newName);
    } catch {
      // Ignore storage error
    }
    setUser((prev) => (prev ? { ...prev, fullName: newName } : prev));
    void saveUserDocument(user.id, { fullName: newName, name: newName })
      .then(() => notify('Name updated!'))
      .catch(() => notify('Could not save name to Firebase.'));
  };

  const handleSaveSearchHistory = (nextHistory: string[]) => {
    setSearchHistory(nextHistory);
    if (user) {
      void saveUserDocument(user.id, { searchHistory: nextHistory }).catch(() => {});
    }
  };

  // Global Firebase listeners (AppConfig, Catalog Products, Auth + User Live Sync)
  useEffect(() => {
    void testFirestoreConnection();

    const unsubConfig = subscribeToAppConfig(
      (cfg) => setAppConfig(cfg),
      () => {}
    );

    const unsubProducts = subscribeToCatalogProducts(
      (list) => {
        setProducts(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    let unsubUserDoc: (() => void) | null = null;
    let unsubOrders: (() => void) | null = null;
    let unsubDesigns: (() => void) | null = null;

    const cleanupUserSubs = () => {
      unsubUserDoc?.();
      unsubUserDoc = null;
      unsubOrders?.();
      unsubOrders = null;
      unsubDesigns?.();
      unsubDesigns = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      cleanupUserSubs();

      if (!fbUser) {
        firestoreHydratedUidRef.current = null;
        setIncompleteGoogleUser(null);
        setCheckingProfile(false);
        setUser(null);
        setShowOnboarding(false);
        setDefaultAddress(null);
        setSavedAddresses([]);
        setUserLocation('');
        setOrders([]);
        setOrdersCount(0);
        setSavedDesigns([]);
        setSavedPayments([]);
        setSearchHistory([]);
        setAuthResolved(true);
        return;
      }

      const isGoogleUser = fbUser.providerData.some((p) => p.providerId === 'google.com');
      setCheckingProfile(true);

      let resolvedInitialDoc = false;

      unsubUserDoc = subscribeToUserDocument(
        fbUser.uid,
        (remoteDoc) => {
          if (isGoogleUser && (!remoteDoc || remoteDoc.profileCompleted !== true)) {
            firestoreHydratedUidRef.current = null;
            setUser(null);
            setOrders([]);
            setOrdersCount(0);
            setSavedDesigns([]);
            setIncompleteGoogleUser(fbUser);
            setCheckingProfile(false);
            setAuthResolved(true);
            return;
          }

          setIncompleteGoogleUser(null);
          const mapped = mapFirebaseUser(fbUser);
          if (mapped && remoteDoc) {
            mapped.fullName = remoteDoc.name || remoteDoc.fullName || mapped.fullName;
            mapped.phone = remoteDoc.phone || mapped.phone;
            mapped.photoURL = fbUser.photoURL || remoteDoc.photoURL || mapped.photoURL || null;
            mapped.coins = remoteDoc.coins;
            mapped.location = remoteDoc.location || mapped.location;
          }

          setHeaderAvatarError(false);
          setUser(mapped);
          setShowOnboarding(false);

          if (remoteDoc) {
            if (remoteDoc.defaultAddress) {
              setDefaultAddress(remoteDoc.defaultAddress);
              setUserLocation(
                remoteDoc.defaultAddress.formattedAddress || remoteDoc.location || ''
              );
            } else if (remoteDoc.location) {
              setUserLocation(remoteDoc.location);
            }
            if (Array.isArray(remoteDoc.addresses)) {
              setSavedAddresses(remoteDoc.addresses);
            }
            if (remoteDoc.theme === 'light' || remoteDoc.theme === 'dark') {
              setTheme(remoteDoc.theme);
            }
            if (Array.isArray(remoteDoc.savedPayments)) {
              setSavedPayments(remoteDoc.savedPayments);
              try {
                localStorage.setItem(
                  'mr_customizer_payments',
                  JSON.stringify(remoteDoc.savedPayments)
                );
              } catch {
                // Ignore storage error
              }
            }
            if (Array.isArray(remoteDoc.searchHistory)) {
              setSearchHistory(remoteDoc.searchHistory);
            }
            if (Array.isArray(remoteDoc.wishlist)) {
              if (resolvedInitialDoc || remoteDoc.wishlist.length > 0 || wishlistRef.current.length === 0) {
                skipNextCartSyncRef.current = true;
                setWishlist(remoteDoc.wishlist);
              }
            }
            if (Array.isArray(remoteDoc.cart)) {
              if (resolvedInitialDoc || remoteDoc.cart.length > 0 || cartRef.current.length === 0) {
                skipNextCartSyncRef.current = true;
                setCart(remoteDoc.cart);
              }
            }
          } else if (mapped && !isGoogleUser && !resolvedInitialDoc) {
            let storedLang: string | undefined;
            try {
              storedLang = localStorage.getItem('mr_customizer_language') || undefined;
            } catch {
              storedLang = undefined;
            }
            void saveUserDocument(fbUser.uid, {
              fullName: mapped.fullName,
              email: mapped.email ?? null,
              phone: mapped.phone ?? null,
              coins: welcomeRdsRef.current,
              language: storedLang,
              onboarded: true,
            }).catch(() => {});
          }

          firestoreHydratedUidRef.current = fbUser.uid;
          resolvedInitialDoc = true;
          setCheckingProfile(false);
          setAuthResolved(true);
        },
        () => {
          setCheckingProfile(false);
          setAuthResolved(true);
        }
      );

      unsubOrders = subscribeToUserOrders(fbUser.uid, (remoteOrders) => {
        setOrders(remoteOrders);
        const totalItemsOrdered = remoteOrders.reduce(
          (sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0),
          0
        );
        setOrdersCount(totalItemsOrdered);
      });

      unsubDesigns = subscribeToUserDesigns(fbUser.uid, (designs) => {
        setSavedDesigns(designs);
      });
    });

    return () => {
      unsubConfig();
      unsubProducts();
      cleanupUserSubs();
      unsubAuth();
    };
  }, []);

  // Auto prompt for location permission on first launch
  useEffect(() => {
    if (
      !authResolved ||
      showSplash ||
      checkingProfile ||
      incompleteGoogleUser ||
      defaultAddress ||
      userLocation ||
      hasAutoPromptedLocationRef.current
    ) {
      return;
    }
    hasAutoPromptedLocationRef.current = true;
    setShowLocationModal(true);
  }, [
    authResolved,
    showSplash,
    checkingProfile,
    incompleteGoogleUser,
    defaultAddress,
    userLocation,
  ]);

  // Sync cart & wishlist changes back to Firebase (debounced 1s)
  useEffect(() => {
    if (!user || firestoreHydratedUidRef.current !== user.id) return;
    if (skipNextCartSyncRef.current) {
      skipNextCartSyncRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void saveUserDocument(user.id, { cart, wishlist }).catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [cart, wishlist, user]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('mr_customizer_theme', theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2200);
    return () => clearTimeout(timer);
  }, []);

  const refreshUser = () => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      setShowOnboarding(false);
      return;
    }
    const isGoogleUser = fbUser.providerData.some((p) => p.providerId === 'google.com');
    if (isGoogleUser && firestoreHydratedUidRef.current !== fbUser.uid) {
      setShowOnboarding(false);
      return;
    }
    setUser(mapFirebaseUser(fbUser));
  };

  const handleProfileGateCompleted = (profile: CompletedProfileData) => {
    setIncompleteGoogleUser(null);
    setHeaderAvatarError(false);
    setUser({
      id: profile.uid,
      email: profile.email,
      phone: profile.phone,
      fullName: profile.name,
      photoURL: profile.photoURL || auth.currentUser?.photoURL || null,
      coins: profile.coins,
      onboarded: true,
    });
    firestoreHydratedUidRef.current = profile.uid;
    setShowOnboarding(false);
    notify(`Profile completed! ${profile.coins} RDs added to your account.`);
  };

  const toggleWishlist = (productId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const exists = wishlist.includes(productId);
    const next = exists
      ? wishlist.filter((id) => id !== productId)
      : [...wishlist, productId];
    setWishlist(next);
    try {
      localStorage.setItem('mr_customizer_wishlist', JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
    notify(exists ? 'Removed from wishlist' : 'Saved to wishlist');
  };

  const getCartQuantity = (productId: string) => {
    return cart
      .filter((item) => item.id === productId)
      .reduce((sum, item) => sum + item.quantity, 0);
  };

  const openProductDetail = (
    product: Product,
    tab: 'info' | 'customize' = 'info',
    cartIndex: number | null = null
  ) => {
    setProductDetailTab(tab);
    setEditingCartIndex(cartIndex);
    setSelectedProduct(product);
  };

  const setCartQuantity = (product: Product, quantity: number) => {
    const safeQty = Math.max(0, Math.min(999, Math.floor(quantity)));
    const wasEmptyForProduct = getCartQuantity(product.id) === 0;
    const alreadyModifiedEarlier = cart.some(
      (item) => item.id === product.id && item.customization.isModified
    );

    setCart((prev) => {
      if (safeQty <= 0) {
        return prev.filter((item) => item.id !== product.id);
      }
      const idx = prev.findIndex((item) => item.id === product.id);
      if (idx === -1) {
        const newItem: CartItem = {
          ...product,
          customization: { color: product.colors?.[0] || '#231F1C', isModified: false },
          quantity: safeQty,
        };
        return [...prev, newItem];
      }
      const updated = [...prev];
      updated[idx] = { ...updated[idx], quantity: safeQty };
      return updated;
    });

    if (
      wasEmptyForProduct &&
      safeQty > 0 &&
      !alreadyModifiedEarlier &&
      !confirmedAsPrintedIds.includes(product.id)
    ) {
      setModifyPrompt({
        product,
        quantity: safeQty,
        goToCartOnConfirm: false,
      });
    }
  };

  const updateCartQuantity = (product: Product, delta: number) => {
    const current = getCartQuantity(product.id);
    setCartQuantity(product, current + delta);
  };

  const setCartItemQuantityAtIndex = (index: number, quantity: number) => {
    const safeQty = Math.max(0, Math.min(999, Math.floor(quantity)));
    setCart((prev) => {
      if (safeQty <= 0) {
        return prev.filter((_, i) => i !== index);
      }
      const updated = [...prev];
      updated[index] = { ...updated[index], quantity: safeQty };
      return updated;
    });
  };

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, curr) => acc + curr.price * curr.quantity, 0),
    [cart]
  );

  const deliveryFeeApplied = useMemo(() => {
    if (cart.length === 0) return 0;
    if (appConfig.deliveryFee <= 0) return 0;
    if (appConfig.freeDeliveryAbove > 0 && cartSubtotal >= appConfig.freeDeliveryAbove) return 0;
    return appConfig.deliveryFee;
  }, [cart.length, cartSubtotal, appConfig.deliveryFee, appConfig.freeDeliveryAbove]);

  const grossOrderTotal = cartSubtotal + deliveryFeeApplied;
  const availableRds = Math.max(0, Math.floor(user?.coins ?? 0));
  const rdsApplied =
    user && appConfig.enableRds && useRds ? Math.min(availableRds, grossOrderTotal) : 0;
  const finalPayableTotal = Math.max(0, grossOrderTotal - rdsApplied);

  const handleCheckout = async () => {
    if (checkoutStatus) return;
    setCheckoutError(null);

    if (!appConfig.enableOrders) {
      notify('Order checkout is temporarily paused by store settings.');
      return;
    }
    if (!user || incompleteGoogleUser || checkingProfile) {
      notify('Please log in to complete checkout.');
      setActiveTab('profile');
      return;
    }
    const resolvedDeliveryLocation =
      defaultAddress?.formattedAddress || userLocation || user.location || '';
    if (!resolvedDeliveryLocation.trim()) {
      notify('Please select your delivery address first.');
      setShowLocationModal(true);
      return;
    }

    const currentCart = [...cart];
    const hasCustomUploadsNeeded = currentCart.some((item) => {
      const c = item.customization;
      return (
        !c.designImageUrl &&
        Boolean(c.isModified || c.overlayImage || c.sourcePhotoFile || c.sourcePhotoUrl || c.text?.trim())
      );
    });

    const preparedCart: CartItem[] = [...currentCart];

    try {
      if (hasCustomUploadsNeeded) {
        setCheckoutStatus('Uploading design...');
        for (let i = 0; i < preparedCart.length; i++) {
          const item = preparedCart[i];
          const c = item.customization;
          const isCustomized = Boolean(
            c.isModified || c.overlayImage || c.sourcePhotoFile || c.sourcePhotoUrl || c.text?.trim()
          );
          if (!isCustomized) continue;

          let nextSourcePhotoUrl = c.sourcePhotoUrl;
          if (c.sourcePhotoFile && !nextSourcePhotoUrl) {
            nextSourcePhotoUrl = await uploadDesignImage(c.sourcePhotoFile, 'sources');
          }

          let nextDesignImageUrl = c.designImageUrl;
          if (!nextDesignImageUrl) {
            const compositedBlob = await exportDesignCanvasBlob(
              {
                category: item.category,
                baseColor: c.color,
                photoSrc: nextSourcePhotoUrl || c.overlayImage || null,
                productImageSrc: item.image_url || item.image || null,
                photoX: c.photoX ?? 0,
                photoY: c.photoY ?? 0,
                photoScale: c.photoScale ?? 1,
                photoRotation: c.photoRotation ?? 0,
                text: c.text || '',
                textColor: c.textColor || '#AD603D',
                fontStyle: c.fontStyle || 'sans',
                textSize: c.textSize ?? 64,
                placement: c.placement || 'center',
              },
              0.84
            );
            nextDesignImageUrl = await uploadDesignImage(compositedBlob, 'designs');
          }

          preparedCart[i] = {
            ...item,
            customization: {
              ...c,
              sourcePhotoUrl: nextSourcePhotoUrl,
              designImageUrl: nextDesignImageUrl,
            },
          };
        }
      }

      setCheckoutStatus('Submitting order...');

      const subtotalAmount = preparedCart.reduce((acc, curr) => acc + curr.price * curr.quantity, 0);
      const feeAmount =
        appConfig.deliveryFee > 0 &&
        !(appConfig.freeDeliveryAbove > 0 && subtotalAmount >= appConfig.freeDeliveryAbove)
          ? appConfig.deliveryFee
          : 0;
      const gross = subtotalAmount + feeAmount;
      const rdsToRedeem =
        appConfig.enableRds && useRds
          ? Math.min(Math.max(0, Math.floor(user.coins ?? 0)), gross)
          : 0;

      const orderResult = await createUserOrder(
        user.id,
        preparedCart,
        subtotalAmount,
        resolvedDeliveryLocation,
        rdsToRedeem,
        feeAmount
      );

      if (typeof orderResult?.remainingRds === 'number') {
        const nextRds = orderResult.remainingRds;
        setUser((prev) => (prev ? { ...prev, coins: nextRds } : prev));
      }

      currentCart.forEach((item) => {
        if (item.customization.overlayImage?.startsWith('blob:')) {
          URL.revokeObjectURL(item.customization.overlayImage);
        }
      });

      skipNextCartSyncRef.current = true;
      setCart([]);
      setCheckoutError(null);
      notify(
        orderResult?.order.rdsUsed && orderResult.order.rdsUsed > 0
          ? `Order awaiting dealer! ${orderResult.order.rdsUsed} RDs redeemed.`
          : 'Order submitted & awaiting dealer confirmation!'
      );
    } catch (err) {
      // Preserve partial CDN URLs while keeping every local edit & blob URL safe for retry
      setCart(preparedCart);
      const message =
        err instanceof Error
          ? err.message
          : 'Upload or checkout failed. Your local edits are safe — please retry.';
      setCheckoutError(message);
      notify('Could not submit order — your local edits are preserved.');
    } finally {
      setCheckoutStatus(null);
    }
  };

  const handleLogout = async () => {
    skipNextCartSyncRef.current = true;
    setCart([]);
    setWishlist([]);
    setSavedPayments([]);
    setSearchHistory([]);
    try {
      localStorage.removeItem('mr_customizer_wishlist');
      localStorage.removeItem('mr_customizer_payments');
      localStorage.removeItem('mr_customizer_search_history');
    } catch {
      // Ignore storage error
    }
    try {
      await firebaseSignOut(auth);
    } catch {
      // Ignore signout error
    }
    notify('Logged out safely.');
  };

  const handleSaveAddress = async (address: SavedAddress) => {
    const nextAddresses = [
      address,
      ...savedAddresses.filter(
        (existing) =>
          (existing.id && address.id ? existing.id !== address.id : true) &&
          existing.formattedAddress !== address.formattedAddress
      ),
    ].slice(0, 20);

    setDefaultAddress(address);
    setSavedAddresses(nextAddresses);
    setUserLocation(address.formattedAddress);
    setUser((prev) => (prev ? { ...prev, location: address.formattedAddress } : prev));

    if (user) {
      try {
        localStorage.setItem(`mr_customizer_loc_${user.id}`, address.formattedAddress);
        localStorage.setItem(`mr_customizer_default_addr_${user.id}`, JSON.stringify(address));
      } catch {
        // Ignore storage error
      }
      try {
        await saveUserDocument(user.id, {
          defaultAddress: address,
          addresses: nextAddresses,
          location: address.formattedAddress,
        });
        notify(`Delivery address saved (${address.label})`);
      } catch {
        notify('Could not save address to Firebase.');
      }
    } else {
      notify('Delivery area selected! Sign in to save it to your account.');
    }
    setShowLocationModal(false);
  };

  const handleSelectDefaultAddress = (address: SavedAddress) => {
    setDefaultAddress(address);
    setUserLocation(address.formattedAddress);
    setUser((prev) => (prev ? { ...prev, location: address.formattedAddress } : prev));
    if (user) {
      try {
        localStorage.setItem(`mr_customizer_loc_${user.id}`, address.formattedAddress);
        localStorage.setItem(`mr_customizer_default_addr_${user.id}`, JSON.stringify(address));
      } catch {
        // Ignore storage error
      }
      void saveUserDocument(user.id, {
        defaultAddress: address,
        location: address.formattedAddress,
      }).catch(() => notify('Could not sync active address.'));
    }
    notify(`Active address switched to ${address.label}`);
  };

  const addToCart = (product: Product, customization: Customization, quantity = 1) => {
    const hasCustomizations = Boolean(
      customization.isModified ||
        customization.overlayImage ||
        customization.text?.trim() ||
        customization.color !== (product.colors?.[0] || '#231F1C')
    );
    const normalizedCustomization: Customization = {
      ...customization,
      isModified: hasCustomizations,
    };

    if (editingCartIndex !== null && cart[editingCartIndex]) {
      setCart((prev) => {
        const updated = [...prev];
        updated[editingCartIndex] = {
          ...product,
          customization: normalizedCustomization,
          quantity,
        };
        return updated;
      });
      setEditingCartIndex(null);
      setSelectedProduct(null);
      setActiveTab('cart');
      notify(hasCustomizations ? 'Modification saved to bag' : 'Updated item in bag');
      return;
    }

    const alreadyModifiedInCart = cart.some(
      (item) => item.id === product.id && item.customization.isModified
    );

    setCart((prev) => {
      const existingItemIdx = prev.findIndex((item) => {
        if (item.id !== product.id) return false;
        const a = item.customization;
        const b = normalizedCustomization;
        return (
          a.color === b.color &&
          (a.designImageUrl || '') === (b.designImageUrl || '') &&
          (a.overlayImage || '') === (b.overlayImage || '') &&
          (a.cloneCount || 1) === (b.cloneCount || 1) &&
          (a.backgroundStyle || '') === (b.backgroundStyle || '') &&
          (a.text || '') === (b.text || '') &&
          (a.textColor || '') === (b.textColor || '') &&
          (a.fontStyle || '') === (b.fontStyle || '') &&
          (a.textSize || 64) === (b.textSize || 64) &&
          (a.textAlign || 'center') === (b.textAlign || 'center') &&
          (a.placement || 'center') === (b.placement || 'center') &&
          (a.photoX || 0) === (b.photoX || 0) &&
          (a.photoY || 0) === (b.photoY || 0) &&
          (a.photoScale || 1) === (b.photoScale || 1) &&
          (a.photoRotation || 0) === (b.photoRotation || 0)
        );
      });

      if (existingItemIdx > -1) {
        const newCart = [...prev];
        newCart[existingItemIdx] = {
          ...newCart[existingItemIdx],
          quantity: newCart[existingItemIdx].quantity + quantity,
        };
        return newCart;
      }
      return [
        ...prev,
        {
          ...product,
          customization: normalizedCustomization,
          quantity,
        },
      ];
    });

    setSelectedProduct(null);

    if (
      !hasCustomizations &&
      !alreadyModifiedInCart &&
      !confirmedAsPrintedIds.includes(product.id)
    ) {
      setModifyPrompt({
        product,
        quantity,
        goToCartOnConfirm: true,
      });
      return;
    }

    if (quantity > 0) setActiveTab('cart');
  };

  const groupedProducts = useMemo(() => {
    const groups: Record<string, Product[]> = {};
    products.forEach((product) => {
      const tag = product.category || 'Catalog';
      if (!groups[tag]) groups[tag] = [];
      groups[tag].push(product);
    });
    return Object.entries(groups);
  }, [products]);

  const homeStudioTemplates = useMemo(() => {
    const list =
      appConfig.featuredCategories && appConfig.featuredCategories.length > 0
        ? appConfig.featuredCategories
        : STUDIO_CATEGORIES.slice(0, 6);
    return list.slice(0, 8);
  }, [appConfig.featuredCategories]);

  const navItems = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'search', icon: Search, label: 'Search' },
    ...(appConfig.enableStudio ? [{ id: 'studio', icon: Brush, label: 'Studio' }] : []),
  ];

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get('tab') as Tab;
    const productId = urlParams.get('productId');

    if (tabParam && ['home', 'search', 'shop', 'studio', 'cart', 'profile'].includes(tabParam)) {
      setActiveTab(tabParam);
    }

    if (productId && products.length > 0) {
      const product = products.find((p) => p.id === productId);
      if (product) setSelectedProduct(product);
    }
  }, [products]);

  const openStudioForCategory = (category: string) => {
    setStudioInitialCategory(category);
    setActiveTab('studio');
  };

  return (
    <div className="min-h-screen bg-bg-primary text-text-main selection:bg-brand-pink/20 font-sans antialiased">
      <AnimatePresence>
        {showSplash && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeInOut' }}
            className="fixed inset-0 z-[100] bg-[#121212] flex flex-col items-center justify-center p-8"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
              className="relative p-2"
            >
              <div className="relative z-10 w-56 h-56 rounded-full overflow-hidden border-2 border-accent-highlight/30 shadow-[0_0_55px_rgba(206,137,102,0.28)]">
                <img
                  src="/logo.png"
                  alt="Mr. Customizer Logo"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/logo.jpg';
                  }}
                />
              </div>
            </motion.div>
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5, duration: 0.7 }}
              className="mt-10 text-center max-w-xs"
            >
              <h1 className="text-2xl font-black tracking-[0.26em] text-white uppercase mb-2">
                {appConfig.storeName}
              </h1>
              <p className="text-[11px] font-bold tracking-[0.18em] text-white/50 uppercase mb-4">
                {appConfig.tagline}
              </p>
              <div className="h-1 w-14 copper-sheen mx-auto rounded-full" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {activeTab !== 'studio' && (
        <header className="sticky top-0 z-40 bg-bg-primary/92 backdrop-blur-2xl border-b border-border-main/40 px-5 pt-3 pb-2.5 max-w-lg mx-auto space-y-2">
          <div className="flex justify-between items-center">
            <div className="flex-1 flex items-center">
              {appConfig.enableRds && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('profile');
                    setSelectedProduct(null);
                  }}
                  aria-label="RDs Balance"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-bg-secondary border border-accent-primary/30 text-text-main hover:border-accent-primary transition-all active:scale-95 shadow-xs"
                >
                  <Coins className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                  <span className="text-[11px] font-black tracking-tight whitespace-nowrap tabular-nums">
                    {availableRds} RDs
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-col items-center gap-1 flex-1">
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-accent-border/20 shadow-md p-0.5 bg-white/5 backdrop-blur-sm">
                <img
                  src="/logo.png"
                  alt={appConfig.storeName}
                  className="w-full h-full object-cover rounded-full"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/logo.jpg';
                  }}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black tracking-[0.26em] text-text-main uppercase leading-none whitespace-nowrap">
                  {appConfig.storeName}
                </span>
              </div>
            </div>

            <div className="flex-1 flex justify-end items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('cart');
                  setSelectedProduct(null);
                }}
                aria-label="Cart"
                className={`relative p-2 transition-all active:scale-90 ${
                  activeTab === 'cart'
                    ? 'text-accent-primary'
                    : 'text-text-main hover:text-accent-primary'
                }`}
              >
                <ShoppingBag className="w-5 h-5 stroke-[1.8]" />
                {cart.length > 0 && (
                  <span className="absolute top-1 right-1 w-3.5 h-3.5 copper-btn text-[8px] font-black rounded-full flex items-center justify-center tabular-nums">
                    {cart.reduce((acc, item) => acc + item.quantity, 0)}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('profile');
                  setSelectedProduct(null);
                }}
                aria-label="Profile"
                className={`relative p-1.5 transition-all active:scale-90 ${
                  activeTab === 'profile'
                    ? 'text-accent-primary'
                    : 'text-text-main hover:text-accent-primary'
                }`}
              >
                {user?.photoURL && !headerAvatarError ? (
                  <span
                    className={`block w-7 h-7 rounded-full overflow-hidden border-2 transition-colors ${
                      activeTab === 'profile'
                        ? 'border-accent-primary shadow-sm'
                        : 'border-accent-primary/40 hover:border-accent-primary'
                    }`}
                  >
                    <img
                      src={user.photoURL}
                      alt={user.fullName || 'Profile'}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={() => setHeaderAvatarError(true)}
                    />
                  </span>
                ) : (
                  <User className="w-5 h-5 stroke-[1.8]" />
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowLocationModal(true)}
            className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-bg-secondary/80 border border-border-main/60 hover:border-accent-primary/50 transition-colors text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-accent-primary shrink-0" />
              <span className="text-[11px] text-text-muted font-bold shrink-0">
                Deliver to
              </span>
              <span className="text-[11px] font-black text-text-main truncate">
                {defaultAddress
                  ? `${defaultAddress.label} · ${defaultAddress.area || defaultAddress.city}${
                      defaultAddress.pincode ? ` - ${defaultAddress.pincode}` : ''
                    }`
                  : userLocation || 'Select delivery location'}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-text-muted shrink-0" />
          </button>
        </header>
      )}

      <main
        className={`relative z-10 max-w-lg mx-auto min-h-screen ${
          activeTab === 'studio' ? 'pb-0' : 'pb-32'
        }`}
      >
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
              className="p-5 pt-4 space-y-6"
            >
              {appConfig.maintenanceMode ? (
                <div className="rounded-3xl bg-bg-secondary border border-border-main p-8 text-center space-y-3 mt-6">
                  <h2 className="text-xl font-black text-text-main">Studio Maintenance</h2>
                  <p className="text-sm text-text-muted leading-relaxed">
                    We are updating our catalog and 3D workshop. Please check back shortly.
                  </p>
                </div>
              ) : (
                <>
                  {appConfig.announcement && (
                    <div className="px-4 py-2.5 rounded-xl bg-bg-secondary border border-accent-primary/30 text-xs font-semibold text-text-main">
                      {appConfig.announcement}
                    </div>
                  )}

                  {/* Clean Editorial Studio Hero */}
                  <section className="rounded-3xl bg-bg-secondary border border-border-main overflow-hidden shadow-xs">
                    <div className="h-1 w-full copper-sheen" />
                    <div className="p-6 space-y-4">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-accent-border">
                          {appConfig.storeName} · {appConfig.tagline}
                        </p>
                        <h2 className="text-2xl font-black tracking-tight text-text-main leading-tight text-balance">
                          {appConfig.heroTitle}
                        </h2>
                        <p className="text-sm text-text-muted leading-relaxed">
                          {appConfig.heroSubtitle}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 pt-1">
                        {appConfig.enableStudio && (
                          <button
                            type="button"
                            onClick={() => {
                              setStudioInitialCategory(null);
                              setActiveTab('studio');
                            }}
                            className="h-11 px-5 rounded-xl copper-btn text-xs font-bold inline-flex items-center gap-2 active:scale-95"
                          >
                            <Brush className="w-4 h-4" />
                            Open 3D Studio
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('shop')}
                          className="h-11 px-4 rounded-xl bg-bg-primary border border-border-main hover:border-accent-primary/50 text-xs font-bold text-text-main inline-flex items-center gap-1.5 transition-colors"
                        >
                          Categories
                          <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Live Firebase Products OR Clean Studio Templates */}
                  {loading ? (
                    <div className="py-16 flex justify-center items-center">
                      <Loader2 className="w-6 h-6 text-accent-primary animate-spin opacity-60" />
                    </div>
                  ) : products.length > 0 ? (
                    <div className="space-y-6">
                      {groupedProducts.map(([categoryTag, items]) => (
                        <section key={categoryTag} className="space-y-3">
                          <div className="flex items-baseline justify-between px-0.5">
                            <h3 className="text-sm font-black tracking-tight text-text-main">
                              {categoryTag}
                            </h3>
                            <span className="text-xs font-medium text-text-muted tabular-nums">
                              {items.length} {items.length === 1 ? 'item' : 'items'}
                            </span>
                          </div>

                          <div className="flex overflow-x-auto gap-3.5 pb-2 -mx-5 px-5 no-scrollbar snap-x snap-mandatory scroll-smooth">
                            {items.map((product) => {
                              const qty = getCartQuantity(product.id);
                              return (
                                <div
                                  key={product.id}
                                  className="w-[160px] shrink-0 snap-start bg-bg-secondary border border-border-main rounded-2xl overflow-hidden flex flex-col hover:border-accent-primary/50 transition-colors"
                                >
                                  <div
                                    className="h-28 relative cursor-pointer overflow-hidden bg-bg-primary"
                                    onClick={() => openProductDetail(product, 'info')}
                                  >
                                    <ProductVisual
                                      image={product.image}
                                      imageUrl={product.image_url}
                                      name={product.name}
                                      category={product.category}
                                    />
                                    <button
                                      type="button"
                                      onClick={(e) => toggleWishlist(product.id, e)}
                                      aria-label="Toggle wishlist"
                                      className={`absolute top-2 right-2 p-1.5 rounded-full backdrop-blur-md transition-colors ${
                                        wishlist.includes(product.id)
                                          ? 'copper-btn'
                                          : 'bg-bg-primary/88 text-text-main/75 hover:text-accent-primary'
                                      }`}
                                    >
                                      <Heart
                                        className={`w-3.5 h-3.5 ${
                                          wishlist.includes(product.id) ? 'fill-current' : ''
                                        }`}
                                      />
                                    </button>
                                  </div>

                                  <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                                    <div>
                                      <h4
                                        onClick={() => openProductDetail(product, 'info')}
                                        className="font-bold text-xs truncate text-text-main cursor-pointer"
                                      >
                                        {product.name}
                                      </h4>
                                      <p className="text-sm font-black text-text-main mt-0.5 tabular-nums">
                                        {product.price > 0 ? `₹${product.price}` : 'Custom Order'}
                                      </p>
                                    </div>

                                    {qty > 0 ? (
                                      <QuantityControl
                                        quantity={qty}
                                        onChange={(nextQty) => setCartQuantity(product, nextQty)}
                                        min={0}
                                        compact
                                      />
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => updateCartQuantity(product, 1)}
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
                        </section>
                      ))}
                    </div>
                  ) : (
                    <section className="space-y-3">
                      <div className="flex items-baseline justify-between px-0.5">
                        <h3 className="text-sm font-black tracking-tight text-text-main">
                          Start Customizing
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab('shop')}
                          className="text-xs font-bold text-accent-primary hover:underline"
                        >
                          All categories
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {homeStudioTemplates.map((cat) => {
                          const Icon = getCategoryIcon(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => openStudioForCategory(cat)}
                              className="group text-left rounded-2xl bg-bg-secondary border border-border-main hover:border-accent-primary/60 p-4 flex items-center gap-3 transition-all active:scale-[0.98]"
                            >
                              <div className="w-10 h-10 rounded-xl bg-bg-primary border border-border-main flex items-center justify-center shrink-0 text-accent-primary">
                                <Icon className="w-5 h-5 stroke-[1.75]" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-text-main truncate">{cat}</p>
                                <p className="text-[11px] text-text-muted">3D Studio</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Saved 3D Designs Synced from Firebase */}
                  {user && savedDesigns.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-baseline justify-between px-0.5">
                        <h3 className="text-sm font-black tracking-tight text-text-main">
                          Your Saved 3D Designs
                        </h3>
                        <span className="text-xs text-text-muted tabular-nums">
                          {savedDesigns.length}
                        </span>
                      </div>

                      <div className="flex overflow-x-auto gap-3 pb-1 -mx-5 px-5 no-scrollbar">
                        {savedDesigns.slice(0, 6).map((design) => (
                          <button
                            key={design.id}
                            type="button"
                            onClick={() => openStudioForCategory(design.category)}
                            className="w-44 shrink-0 text-left rounded-2xl bg-bg-secondary border border-border-main hover:border-accent-primary/50 p-3.5 space-y-2 transition-colors"
                          >
                            <div className="flex items-center justify-between">
                              {design.designImageUrl ? (
                                <img
                                  src={design.designImageUrl}
                                  alt={design.category}
                                  className="w-8 h-8 rounded-lg object-cover border border-border-main"
                                />
                              ) : (
                                <span
                                  className="w-5 h-5 rounded-full border border-border-main"
                                  style={{ backgroundColor: design.baseColor }}
                                />
                              )}
                              <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-text-main truncate">
                                {design.category}
                              </p>
                              <p className="text-[11px] text-text-muted truncate">
                                {design.customText || 'Custom finish'}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Clean Studio Pillars */}
                  <section className="grid grid-cols-3 gap-2.5 pt-1">
                    <div className="rounded-2xl bg-bg-secondary border border-border-main p-3.5">
                      <p className="text-xs font-bold text-text-main">Live 3D</p>
                      <p className="text-[11px] text-text-muted mt-0.5">Real-time preview</p>
                    </div>
                    <div className="rounded-2xl bg-bg-secondary border border-border-main p-3.5">
                      <p className="text-xs font-bold text-text-main">Cloud Sync</p>
                      <p className="text-[11px] text-text-muted mt-0.5">Saved in Firebase</p>
                    </div>
                    <div className="rounded-2xl bg-bg-secondary border border-border-main p-3.5">
                      <p className="text-xs font-bold text-text-main">100% RDs</p>
                      <p className="text-[11px] text-text-muted mt-0.5">Full redemption</p>
                    </div>
                  </section>
                </>
              )}
            </motion.div>
          )}

          {activeTab === 'search' && (
            <motion.div
              key="search"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
            >
              <SearchView
                products={products}
                wishlist={wishlist}
                onToggleWishlist={toggleWishlist}
                onSelectProduct={(product) => openProductDetail(product, 'info')}
                getCartQuantity={getCartQuantity}
                onUpdateCartQuantity={updateCartQuantity}
                onSetCartQuantity={setCartQuantity}
                remoteHistory={searchHistory}
                onSaveHistory={handleSaveSearchHistory}
                initialCategory={searchInitialCategory}
                onOpenStudioCategory={(cat) => openStudioForCategory(cat)}
              />
            </motion.div>
          )}

          {activeTab === 'shop' && (
            <motion.div
              key="shop"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
            >
              <Shop
                onSelectProduct={(product) => openProductDetail(product, 'info')}
                wishlist={wishlist}
                onToggleWishlist={toggleWishlist}
                products={products}
                loading={loading}
                categories={appConfig.featuredCategories.length > 0 ? Array.from(new Set([...appConfig.featuredCategories, ...STUDIO_CATEGORIES])) : STUDIO_CATEGORIES}
                onCategorySelect={(cat) => {
                  const hasCatalogItems = products.some(
                    (p) => p.category.toLowerCase() === cat.toLowerCase()
                  );
                  if (hasCatalogItems) {
                    setSearchInitialCategory(cat);
                    setActiveTab('search');
                  } else {
                    openStudioForCategory(cat);
                  }
                }}
              />
            </motion.div>
          )}

          {activeTab === 'studio' && (
            <motion.div
              key="studio"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              <DesignerStudio
                initialCategory={studioInitialCategory}
                userId={user?.id || null}
                savedDesigns={savedDesigns}
                categories={STUDIO_CATEGORIES}
                onNotify={notify}
              />
            </motion.div>
          )}

          {activeTab === 'cart' && (
            <motion.div
              key="cart"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
              className="p-6 space-y-8"
            >
              <h1 className="text-2xl font-black tracking-tight text-text-main">Your Bag</h1>
              {cart.length === 0 ? (
                <div className="py-20 text-center space-y-5">
                  <div className="w-20 h-20 bg-bg-secondary border border-border-main rounded-full flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-8 h-8 text-text-muted/40" />
                  </div>
                  <p className="text-text-muted font-bold text-xs uppercase tracking-widest">
                    Your bag is empty
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('home')}
                    className="btn-primary px-8 py-3.5 text-xs font-bold"
                  >
                    Explore Studio
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {cart.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex gap-4 p-4 bg-bg-secondary rounded-2xl border border-border-main shadow-xs items-center"
                    >
                      <div
                        onClick={() =>
                          openProductDetail(
                            item,
                            item.customization.isModified ? 'customize' : 'info',
                            idx
                          )
                        }
                        className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-bg-primary cursor-pointer relative"
                      >
                        {item.customization.designImageUrl || item.customization.overlayImage ? (
                          <img
                            src={item.customization.designImageUrl || item.customization.overlayImage}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ProductVisual
                            image={item.image}
                            imageUrl={item.image_url}
                            name={item.name}
                            category={item.category}
                            color={item.customization.color}
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm truncate text-text-main">{item.name}</h4>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <div
                            className="w-3 h-3 rounded-full shadow-sm border border-border-main"
                            style={{ backgroundColor: item.customization.color }}
                          />
                          <span
                            className={`text-[11px] font-bold ${
                              item.customization.isModified
                                ? 'text-accent-border'
                                : 'text-text-muted'
                            }`}
                          >
                            {item.customization.isModified
                              ? `Customized${
                                  item.customization.cloneCount && item.customization.cloneCount > 1
                                    ? ` · ${item.customization.cloneCount} Clones`
                                    : item.customization.placement
                                    ? ` · ${item.customization.placement}`
                                    : ''
                                }`
                              : 'As Printed'}
                          </span>
                          <button
                            type="button"
                            onClick={() => openProductDetail(item, 'customize', idx)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-primary hover:underline"
                          >
                            <Pencil className="w-3 h-3" />
                            Modify
                          </button>
                        </div>
                        {item.customization.text && (
                          <p className="text-[11px] text-text-muted truncate mt-0.5">
                            Text: &ldquo;{item.customization.text}&rdquo;
                          </p>
                        )}
                        <p className="text-text-main font-black mt-1.5 text-base tabular-nums">
                          ₹{item.price * item.quantity}
                        </p>
                      </div>
                      <QuantityControl
                        quantity={item.quantity}
                        onChange={(nextQty) => setCartItemQuantityAtIndex(idx, nextQty)}
                        min={0}
                        compact
                        className="shrink-0"
                      />
                    </div>
                  ))}

                  {cart.some((item) => !item.customization.isModified) && (
                    <div className="flex items-start gap-2.5 rounded-2xl bg-accent-primary/10 border border-accent-primary/25 p-3.5 text-xs text-text-main">
                      <Info className="w-4 h-4 text-accent-border shrink-0 mt-0.5" />
                      <p className="leading-relaxed">
                        Items marked <span className="font-bold">As Printed</span> will be prepared exactly as shown. Tap{' '}
                        <span className="font-bold text-accent-border">Modify</span> anytime to personalize.
                      </p>
                    </div>
                  )}

                  <div className="pt-6 border-t border-border-main space-y-5">
                    <div className="rounded-2xl bg-bg-secondary border border-border-main p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-accent-primary/12 border border-accent-primary/25 flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4 text-accent-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            {defaultAddress
                              ? `Delivery Location · ${defaultAddress.label}`
                              : 'Delivery Location'}
                          </p>
                          <p className="text-xs font-bold text-text-main truncate">
                            {defaultAddress?.formattedAddress ||
                              userLocation ||
                              user?.location ||
                              'No delivery address added yet'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowLocationModal(true)}
                        className="px-3 py-1.5 rounded-xl bg-bg-primary border border-border-main hover:border-accent-primary text-xs font-bold text-accent-border shrink-0 transition-colors"
                      >
                        {defaultAddress || userLocation || user?.location ? 'Change' : 'Select'}
                      </button>
                    </div>

                    {user && appConfig.enableRds && availableRds > 0 && (
                      <div className="rounded-2xl bg-bg-secondary border border-accent-primary/30 p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-accent-primary/12 border border-accent-primary/25 flex items-center justify-center shrink-0">
                            <Coins className="w-4 h-4 text-accent-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-text-main truncate tabular-nums">
                              Use {Math.min(availableRds, grossOrderTotal)} RDs ({availableRds} available)
                            </p>
                            <p className="text-[11px] text-text-muted">
                              100% redeemable · Saves ₹{Math.min(availableRds, grossOrderTotal)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={useRds}
                          onClick={() => setUseRds((prev) => !prev)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                            useRds ? 'copper-btn' : 'bg-border-main'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                              useRds ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    )}

                    <div className="space-y-2 px-2 tabular-nums">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-text-muted font-semibold">Subtotal</span>
                        <span className="font-bold text-text-main">₹{cartSubtotal}</span>
                      </div>
                      {deliveryFeeApplied > 0 && (
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-text-muted font-semibold">Delivery Fee</span>
                          <span className="font-bold text-text-main">₹{deliveryFeeApplied}</span>
                        </div>
                      )}
                      {rdsApplied > 0 && (
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-accent-border font-bold">
                            RDs Applied ({rdsApplied} RDs)
                          </span>
                          <span className="font-black text-accent-border">-₹{rdsApplied}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-1">
                        <span className="text-text-muted uppercase tracking-wider font-bold text-xs">
                          Total Amount
                        </span>
                        <span className="text-2xl font-black text-text-main">
                          ₹{finalPayableTotal}
                        </span>
                      </div>
                    </div>

                    {checkoutError && (
                      <div className="rounded-2xl bg-red-500/10 border border-red-500/35 px-4 py-3 text-xs text-red-600 dark:text-red-300 font-semibold">
                        {checkoutError}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleCheckout}
                      disabled={Boolean(checkoutStatus)}
                      className="w-full btn-primary py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-65"
                    >
                      {checkoutStatus && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{checkoutStatus || 'Proceed to Checkout / Pay Now'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Wishlist Section */}
              <div className="pt-8 border-t border-border-main/40 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Heart className="w-4 h-4 text-accent-primary fill-current" />
                    <h2 className="text-base font-black tracking-tight text-text-main">Wishlist</h2>
                  </div>
                  <span className="text-xs font-bold text-text-muted tabular-nums">
                    {wishlist.length} {wishlist.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {products.filter((p) => wishlist.includes(p.id)).length === 0 ? (
                  <div className="rounded-2xl bg-bg-secondary/70 border border-border-main/40 p-6 text-center space-y-1">
                    <p className="text-sm font-bold text-text-main">No saved items yet</p>
                    <p className="text-xs text-text-muted">
                      Heart any catalog product to save it to Firebase here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {products
                      .filter((p) => wishlist.includes(p.id))
                      .map((product) => {
                        const qtyInCart = getCartQuantity(product.id);
                        return (
                          <div
                            key={product.id}
                            className="flex items-center gap-3.5 p-3.5 bg-bg-secondary rounded-2xl border border-border-main"
                          >
                            <div
                              onClick={() => openProductDetail(product, 'info')}
                              className="w-16 h-16 rounded-xl overflow-hidden bg-bg-primary shrink-0 cursor-pointer"
                            >
                              <ProductVisual
                                image={product.image}
                                imageUrl={product.image_url}
                                name={product.name}
                                category={product.category}
                              />
                            </div>

                            <div className="flex-1 min-w-0">
                              <h4
                                onClick={() => openProductDetail(product, 'info')}
                                className="text-sm font-bold text-text-main truncate cursor-pointer"
                              >
                                {product.name}
                              </h4>
                              <p className="text-xs text-text-muted">{product.category}</p>
                              <p className="text-sm font-black text-text-main mt-0.5 tabular-nums">
                                {product.price > 0 ? `₹${product.price}` : 'Custom Order'}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => toggleWishlist(product.id, e)}
                                aria-label="Remove from wishlist"
                                className="p-2 rounded-xl bg-bg-primary border border-border-main text-accent-primary hover:bg-accent-primary/10 transition-colors"
                              >
                                <Heart className="w-4 h-4 fill-current" />
                              </button>

                              {qtyInCart > 0 ? (
                                <QuantityControl
                                  quantity={qtyInCart}
                                  onChange={(nextQty) => setCartQuantity(product, nextQty)}
                                  min={0}
                                  compact
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateCartQuantity(product, 1);
                                    notify(`${product.name} added to cart`);
                                  }}
                                  className="h-9 px-3.5 rounded-xl copper-btn text-xs font-bold active:scale-95"
                                >
                                  Add
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
              className="p-6"
            >
              <ProfileAccount
                user={user}
                appConfig={appConfig}
                showOnboarding={showOnboarding}
                ordersCount={ordersCount}
                orders={orders}
                wishlistCount={wishlist.length}
                userLocation={userLocation}
                defaultAddress={defaultAddress}
                savedAddresses={savedAddresses}
                savedPayments={savedPayments}
                onSavePayments={setSavedPayments}
                onSelectDefaultAddress={handleSelectDefaultAddress}
                theme={theme}
                onSetTheme={handleSetTheme}
                onBack={() => setActiveTab('home')}
                onRefreshUser={refreshUser}
                onOpenLocation={() => setShowLocationModal(true)}
                onUpdateName={handleUpdateName}
                onLogout={handleLogout}
                onNotify={notify}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {activeTab !== 'studio' && (
        <nav className="fixed bottom-0 inset-x-0 z-50 max-w-lg mx-auto">
          <div className="bg-bg-primary/95 backdrop-blur-2xl border-t border-border-main/40 px-4 py-2 flex justify-around items-center shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
            {navItems.map(({ id, icon: Icon, label }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (id === 'studio') setStudioInitialCategory(null);
                    if (id === 'search') setSearchInitialCategory(null);
                    setActiveTab(id as Tab);
                    setSelectedProduct(null);
                  }}
                  className="relative flex flex-col items-center flex-1 py-1 transition-all"
                >
                  <div
                    className={`relative p-2.5 rounded-2xl transition-all duration-300 ${
                      isActive
                        ? 'copper-btn shadow-md shadow-accent-border/25'
                        : 'text-text-muted/65 hover:text-text-main'
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 relative z-10 ${
                        isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider mt-1 transition-all duration-300 ${
                      isActive ? 'text-accent-border opacity-100' : 'text-text-muted opacity-60'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <AnimatePresence>
        {selectedProduct && (
          <ProductDetail
            product={selectedProduct}
            initialTab={productDetailTab}
            initialQuantity={
              editingCartIndex !== null && cart[editingCartIndex]
                ? cart[editingCartIndex].quantity
                : 1
            }
            initialCustomization={
              editingCartIndex !== null && cart[editingCartIndex]
                ? cart[editingCartIndex].customization
                : undefined
            }
            onClose={() => {
              setSelectedProduct(null);
              setEditingCartIndex(null);
            }}
            onAddToCart={addToCart}
            isWishlisted={wishlist.includes(selectedProduct.id)}
            onToggleWishlist={toggleWishlist}
          />
        )}

        {modifyPrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            onClick={() => {
              const target = modifyPrompt;
              setConfirmedAsPrintedIds((prev) =>
                prev.includes(target.product.id) ? prev : [...prev, target.product.id]
              );
              setModifyPrompt(null);
              if (target.goToCartOnConfirm) setActiveTab('cart');
            }}
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-bg-secondary border border-border-main shadow-2xl overflow-hidden"
            >
              <div className="h-1.5 w-full copper-sheen" />
              <div className="p-5 space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-bg-primary border border-border-main shrink-0">
                    <ProductVisual
                      image={modifyPrompt.product.image}
                      imageUrl={modifyPrompt.product.image_url}
                      name={modifyPrompt.product.name}
                      category={modifyPrompt.product.category}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-accent-border">
                      Added to Bag · Qty {modifyPrompt.quantity}
                    </span>
                    <h3 className="text-base font-black text-text-main truncate">
                      Want to modify {modifyPrompt.product.name}?
                    </h3>
                  </div>
                </div>

                <div className="rounded-2xl bg-bg-primary border border-accent-primary/25 p-3.5 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-accent-border shrink-0 mt-0.5" />
                  <p className="text-xs text-text-main leading-relaxed">
                    You can customize colors, artwork, or custom text now.{' '}
                    <span className="font-bold">
                      If you choose not to modify, you will receive the item as shown.
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const target = modifyPrompt;
                      setConfirmedAsPrintedIds((prev) =>
                        prev.includes(target.product.id) ? prev : [...prev, target.product.id]
                      );
                      setModifyPrompt(null);
                      if (target.goToCartOnConfirm) {
                        setActiveTab('cart');
                      } else {
                        notify('Kept exact design as printed');
                      }
                    }}
                    className="h-11 rounded-xl border border-border-main bg-bg-primary hover:border-accent-primary/50 text-text-main text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5 text-accent-border" />
                    Keep as Printed
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = modifyPrompt;
                      const matchIdx = cart.findIndex(
                        (item) => item.id === target.product.id && !item.customization.isModified
                      );
                      setModifyPrompt(null);
                      openProductDetail(
                        target.product,
                        'customize',
                        matchIdx > -1 ? matchIdx : null
                      );
                    }}
                    className="h-11 rounded-xl copper-btn text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Modify
                  </button>
                </div>

                {!modifyPrompt.goToCartOnConfirm && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = modifyPrompt;
                      setConfirmedAsPrintedIds((prev) =>
                        prev.includes(target.product.id) ? prev : [...prev, target.product.id]
                      );
                      setModifyPrompt(null);
                      setActiveTab('cart');
                    }}
                    className="w-full pt-1 text-center text-xs font-bold text-accent-border hover:underline inline-flex items-center justify-center gap-1"
                  >
                    Go to bag <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}

        {showLocationModal && (
          <div
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm p-3 sm:p-5 flex items-center justify-center"
            onClick={() => setShowLocationModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[94vh] overflow-y-auto rounded-3xl bg-bg-secondary border border-border-main shadow-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black tracking-tight text-text-main">
                    Select Delivery Location
                  </h2>
                  <p className="text-xs text-text-muted">
                    Move the map pin or use GPS to set your exact delivery spot
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLocationModal(false)}
                  aria-label="Close location picker"
                  className="p-2 rounded-xl bg-bg-primary border border-border-main text-text-muted hover:text-text-main transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <AddressLocator
                initialAddress={defaultAddress}
                fallbackLocation={userLocation || user?.location}
                onSaveAddress={handleSaveAddress}
              />
            </div>
          </div>
        )}

        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[110] bg-text-main text-bg-primary px-5 py-2.5 rounded-full text-xs font-bold shadow-xl whitespace-nowrap"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {checkingProfile && !user && !incompleteGoogleUser && !showSplash && (
        <div className="fixed inset-0 z-[90] bg-bg-primary/90 backdrop-blur-xl flex flex-col items-center justify-center gap-3 p-6">
          <Loader2 className="w-7 h-7 animate-spin text-accent-primary" />
          <p className="text-xs font-bold uppercase tracking-widest text-text-muted">
            Verifying your account...
          </p>
        </div>
      )}

      {incompleteGoogleUser && !showSplash && (
        <CompleteProfileGate
          user={incompleteGoogleUser}
          welcomeRds={appConfig.welcomeRds}
          onCompleted={handleProfileGateCompleted}
        />
      )}
    </div>
  );
}
