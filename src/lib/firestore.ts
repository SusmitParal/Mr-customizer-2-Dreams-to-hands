import {
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  addDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  collection,
  query,
  orderBy,
  limit,
  serverTimestamp,
  runTransaction,
  Timestamp,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, db } from '../firebase';
import {
  AppConfig,
  CartItem,
  DesignPlacement,
  FontStyleKey,
  Order,
  Product,
  SavedAddress,
  StudioDesign,
} from '../types';
import { DEFAULT_APP_CONFIG } from '../data';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export interface FirestoreUserDoc {
  uid?: string;
  name?: string;
  fullName?: string;
  email?: string | null;
  photoURL?: string;
  phone?: string | null;
  referralCode?: string | null;
  coins?: number;
  lastRedeemedGiftCode?: string;
  profileCompleted?: boolean;
  location?: string;
  defaultAddress?: SavedAddress | null;
  addresses?: SavedAddress[];
  theme?: 'light' | 'dark';
  currency?: string;
  language?: string;
  onboarded?: boolean;
  wishlist?: string[];
  searchHistory?: string[];
  savedPayments?: string[];
  cart?: CartItem[];
}

export const sanitizeAddressForFirestore = (addr: SavedAddress): SavedAddress => {
  const safeLabel = addr.label === 'Work' || addr.label === 'Other' ? addr.label : 'Home';
  const rawLat = Number(addr.lat);
  const rawLng = Number(addr.lng);
  const safeLat = Number.isFinite(rawLat) ? Math.max(-90, Math.min(90, rawLat)) : 20.5937;
  const safeLng = Number.isFinite(rawLng) ? Math.max(-180, Math.min(180, rawLng)) : 78.9629;
  const cleanPin = String(addr.pincode || '').replace(/\D/g, '').slice(0, 6).padEnd(6, '0');
  const houseNo = String(addr.houseNo || '').trim().slice(0, 120) || 'N/A';
  const landmark = String(addr.landmark || '').trim().slice(0, 160) || 'N/A';
  const area = String(addr.area || '').trim().slice(0, 160);
  const city = String(addr.city || '').trim().slice(0, 100);
  const state = String(addr.state || '').trim().slice(0, 100);
  const formattedAddress =
    String(addr.formattedAddress || '').trim().slice(0, 300) ||
    [houseNo, landmark, area, city, state, cleanPin].filter(Boolean).join(', ').slice(0, 300);

  return {
    ...(addr.id ? { id: String(addr.id).slice(0, 64) } : {}),
    houseNo,
    landmark,
    area,
    city,
    state,
    pincode: cleanPin,
    label: safeLabel,
    lat: safeLat,
    lng: safeLng,
    formattedAddress,
  };
};

const isRemoteHttpUrl = (val?: string) =>
  typeof val === 'string' && /^https?:\/\//i.test(val.trim());

const toIsoTimestamp = (val: unknown): string | undefined => {
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) return val;
  return undefined;
};

const sanitizeCartForFirestore = (cart: CartItem[]) =>
  cart.slice(0, 50).map((item) => {
    const c = item.customization;
    const designUrl = isRemoteHttpUrl(c?.designImageUrl)
      ? c!.designImageUrl!.trim().slice(0, 1000)
      : undefined;
    const sourceUrl = isRemoteHttpUrl(c?.sourcePhotoUrl)
      ? c!.sourcePhotoUrl!.trim().slice(0, 1000)
      : isRemoteHttpUrl(c?.overlayImage)
      ? c!.overlayImage!.trim().slice(0, 1000)
      : undefined;

    return {
      id: String(item.id).slice(0, 128),
      name: String(item.name).slice(0, 140),
      description: String(item.description || '').slice(0, 1000),
      price: Number(item.price) || 0,
      image: String(item.image || '').slice(0, 1000),
      category: String(item.category || '').slice(0, 80),
      colors: Array.isArray(item.colors) ? item.colors.slice(0, 20) : [],
      stock: Number(item.stock) || 0,
      quantity: Math.max(1, Math.min(999, Math.floor(Number(item.quantity) || 1))),
      customization: {
        color: String(c?.color || '#000000').slice(0, 32),
        ...(c?.text ? { text: c.text.slice(0, 200) } : {}),
        ...(c?.textColor ? { textColor: String(c.textColor).slice(0, 32) } : {}),
        ...(c?.fontStyle ? { fontStyle: c.fontStyle } : {}),
        ...(typeof c?.textSize === 'number' && Number.isFinite(c.textSize)
          ? { textSize: Math.max(12, Math.min(240, Math.round(c.textSize))) }
          : {}),
        ...(c?.textAlign === 'left' || c?.textAlign === 'center' || c?.textAlign === 'right'
          ? { textAlign: c.textAlign }
          : {}),
        ...(c?.placement ? { placement: c.placement } : {}),
        ...(c?.imageCount === 1 || c?.imageCount === 2 || c?.imageCount === 3
          ? { imageCount: c.imageCount }
          : {}),
        ...(c?.cloneCount === 1 || c?.cloneCount === 2 || c?.cloneCount === 3
          ? { cloneCount: c.cloneCount }
          : {}),
        ...(c?.backgroundStyle ? { backgroundStyle: String(c.backgroundStyle).slice(0, 64) } : {}),
        ...(typeof c?.photoX === 'number' && Number.isFinite(c.photoX)
          ? { photoX: Math.max(-1, Math.min(1, Number(c.photoX.toFixed(3)))) }
          : {}),
        ...(typeof c?.photoY === 'number' && Number.isFinite(c.photoY)
          ? { photoY: Math.max(-1, Math.min(1, Number(c.photoY.toFixed(3)))) }
          : {}),
        ...(typeof c?.photoScale === 'number' && Number.isFinite(c.photoScale)
          ? { photoScale: Math.max(0.1, Math.min(4, Number(c.photoScale.toFixed(3)))) }
          : {}),
        ...(typeof c?.photoRotation === 'number' && Number.isFinite(c.photoRotation)
          ? { photoRotation: Math.max(-360, Math.min(360, Math.round(c.photoRotation))) }
          : {}),
        ...(designUrl ? { designImageUrl: designUrl } : {}),
        ...(sourceUrl ? { sourcePhotoUrl: sourceUrl } : {}),
        isModified: Boolean(c?.isModified),
        hasArtwork: Boolean(c?.overlayImage || c?.sourcePhotoFile || sourceUrl || designUrl),
      },
    };
  });

export function subscribeToAppConfig(
  onData: (config: AppConfig) => void,
  onError?: (errInfo: FirestoreErrorInfo) => void
): () => void {
  const path = 'appConfig/global';
  return onSnapshot(
    doc(db, 'appConfig', 'global'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_APP_CONFIG);
        return;
      }
      const d = snap.data();
      onData({
        storeName: typeof d.storeName === 'string' && d.storeName ? d.storeName : DEFAULT_APP_CONFIG.storeName,
        tagline: typeof d.tagline === 'string' ? d.tagline : DEFAULT_APP_CONFIG.tagline,
        heroTitle: typeof d.heroTitle === 'string' && d.heroTitle ? d.heroTitle : DEFAULT_APP_CONFIG.heroTitle,
        heroSubtitle: typeof d.heroSubtitle === 'string' ? d.heroSubtitle : DEFAULT_APP_CONFIG.heroSubtitle,
        announcement: typeof d.announcement === 'string' ? d.announcement : '',
        enableStudio: typeof d.enableStudio === 'boolean' ? d.enableStudio : true,
        enableRds: typeof d.enableRds === 'boolean' ? d.enableRds : true,
        enableOrders: typeof d.enableOrders === 'boolean' ? d.enableOrders : true,
        enableGiftCards: typeof d.enableGiftCards === 'boolean' ? d.enableGiftCards : true,
        welcomeRds: typeof d.welcomeRds === 'number' ? d.welcomeRds : 50,
        deliveryFee: typeof d.deliveryFee === 'number' ? d.deliveryFee : 0,
        freeDeliveryAbove: typeof d.freeDeliveryAbove === 'number' ? d.freeDeliveryAbove : 0,
        featuredCategories: Array.isArray(d.featuredCategories)
          ? d.featuredCategories.map(String)
          : DEFAULT_APP_CONFIG.featuredCategories,
        maintenanceMode: typeof d.maintenanceMode === 'boolean' ? d.maintenanceMode : false,
      });
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.GET, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeToCatalogProducts(
  onData: (products: Product[]) => void,
  onError?: (errInfo: FirestoreErrorInfo) => void
): () => void {
  const path = 'products';
  const q = query(collection(db, 'products'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Partial<Product>;
          return {
            id: d.id,
            name: String(data.name || ''),
            description: String(data.description || ''),
            price: typeof data.price === 'number' ? data.price : 0,
            image: typeof data.image === 'string' ? data.image : '',
            image_url: typeof data.image_url === 'string' ? data.image_url : undefined,
            category: String(data.category || 'Custom'),
            colors: Array.isArray(data.colors) ? data.colors : [],
            stock: typeof data.stock === 'number' ? data.stock : 0,
            active: data.active !== false,
          } satisfies Product;
        })
        .filter((p) => p.active !== false);
      onData(list);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeToUserDocument(
  uid: string,
  onData: (userDoc: FirestoreUserDoc | null) => void,
  onError?: (errInfo: FirestoreErrorInfo) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as FirestoreUserDoc);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.GET, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeToUserOrders(
  uid: string,
  onData: (orders: Order[]) => void,
  onError?: (errInfo: FirestoreErrorInfo) => void
): () => void {
  const path = `users/${uid}/orders`;
  const q = query(collection(db, 'users', uid, 'orders'), orderBy('createdAt', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs.map((d) => {
        const data = d.data();
        const createdAt = toIsoTimestamp(data.createdAt) || new Date().toISOString();
        return {
          id: d.id,
          userId: typeof data.userId === 'string' ? data.userId : uid,
          items: (data.items || []) as CartItem[],
          total: Number(data.total || 0),
          subtotal: typeof data.subtotal === 'number' ? data.subtotal : undefined,
          rdsUsed: typeof data.rdsUsed === 'number' ? data.rdsUsed : undefined,
          deliveryLocation:
            typeof data.deliveryLocation === 'string' ? data.deliveryLocation : undefined,
          designImageUrl:
            typeof data.designImageUrl === 'string' ? data.designImageUrl : undefined,
          sourcePhotoUrl:
            typeof data.sourcePhotoUrl === 'string' ? data.sourcePhotoUrl : undefined,
          acceptDeadline: toIsoTimestamp(data.acceptDeadline),
          status: (data.status || 'awaiting_dealer') as Order['status'],
          createdAt,
        };
      });
      onData(mapped);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeToUserDesigns(
  uid: string,
  onData: (designs: StudioDesign[]) => void,
  onError?: (errInfo: FirestoreErrorInfo) => void
): () => void {
  const path = `users/${uid}/designs`;
  const q = query(collection(db, 'users', uid, 'designs'), orderBy('updatedAt', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs.map((d) => {
        const data = d.data();
        const toIso = (val: unknown) => toIsoTimestamp(val) || new Date().toISOString();
        return {
          id: d.id,
          userId: String(data.userId || uid),
          category: String(data.category || 'Keychains'),
          keychainShape: typeof data.keychainShape === 'string' ? data.keychainShape : undefined,
          baseColor: String(data.baseColor || '#FFFFFF'),
          customText: typeof data.customText === 'string' ? data.customText : undefined,
          textColor: typeof data.textColor === 'string' ? data.textColor : undefined,
          fontStyle: typeof data.fontStyle === 'string' ? (data.fontStyle as FontStyleKey) : undefined,
          textSize: typeof data.textSize === 'number' ? data.textSize : undefined,
          placement:
            typeof data.placement === 'string' ? (data.placement as DesignPlacement) : undefined,
          photoX: typeof data.photoX === 'number' ? data.photoX : undefined,
          photoY: typeof data.photoY === 'number' ? data.photoY : undefined,
          photoScale: typeof data.photoScale === 'number' ? data.photoScale : undefined,
          photoRotation: typeof data.photoRotation === 'number' ? data.photoRotation : undefined,
          designImageUrl:
            typeof data.designImageUrl === 'string' ? data.designImageUrl : undefined,
          sourcePhotoUrl:
            typeof data.sourcePhotoUrl === 'string' ? data.sourcePhotoUrl : undefined,
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
        } satisfies StudioDesign;
      });
      onData(mapped);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export async function loadUserDocument(uid: string): Promise<FirestoreUserDoc | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as FirestoreUserDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserDocument(
  uid: string,
  data: Partial<FirestoreUserDoc>
): Promise<boolean> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof data.name === 'string') payload.name = data.name.slice(0, 120);
    if (typeof data.fullName === 'string') payload.fullName = data.fullName.slice(0, 120);
    if (typeof data.email === 'string') payload.email = data.email.slice(0, 254);
    if (typeof data.phone === 'string') payload.phone = data.phone.slice(0, 32);
    if (typeof data.location === 'string') payload.location = data.location.slice(0, 300);
    if (data.theme === 'light' || data.theme === 'dark') payload.theme = data.theme;
    if (typeof data.coins === 'number' && Number.isFinite(data.coins)) {
      payload.coins = Math.max(0, Math.min(1000000, Math.floor(data.coins)));
    }
    if (data.defaultAddress) {
      payload.defaultAddress = sanitizeAddressForFirestore(data.defaultAddress);
    } else if (data.defaultAddress === null) {
      payload.defaultAddress = null;
    }
    if (Array.isArray(data.addresses)) {
      payload.addresses = data.addresses.slice(0, 20).map(sanitizeAddressForFirestore);
    }
    if (typeof data.currency === 'string') payload.currency = data.currency.slice(0, 20);
    if (typeof data.language === 'string') payload.language = data.language.slice(0, 40);
    if (typeof data.onboarded === 'boolean') payload.onboarded = data.onboarded;
    if (Array.isArray(data.wishlist)) {
      payload.wishlist = data.wishlist.slice(0, 100).map((id) => String(id).slice(0, 128));
    }
    if (Array.isArray(data.searchHistory)) {
      payload.searchHistory = data.searchHistory.slice(0, 15).map((term) => String(term).slice(0, 120));
    }
    if (Array.isArray(data.savedPayments)) {
      payload.savedPayments = data.savedPayments.slice(0, 20).map((label) => String(label).slice(0, 80));
    }
    if (Array.isArray(data.cart)) {
      payload.cart = sanitizeCartForFirestore(data.cart);
    }

    await setDoc(doc(db, 'users', uid), payload, { merge: true });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserOrders(uid: string): Promise<Order[]> {
  const path = `users/${uid}/orders`;
  try {
    const q = query(
      collection(db, 'users', uid, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAt = toIsoTimestamp(data.createdAt) || new Date().toISOString();
      return {
        id: d.id,
        userId: typeof data.userId === 'string' ? data.userId : uid,
        items: (data.items || []) as CartItem[],
        total: Number(data.total || 0),
        subtotal: typeof data.subtotal === 'number' ? data.subtotal : undefined,
        rdsUsed: typeof data.rdsUsed === 'number' ? data.rdsUsed : undefined,
        deliveryLocation:
          typeof data.deliveryLocation === 'string' ? data.deliveryLocation : undefined,
        designImageUrl:
          typeof data.designImageUrl === 'string' ? data.designImageUrl : undefined,
        sourcePhotoUrl:
          typeof data.sourcePhotoUrl === 'string' ? data.sourcePhotoUrl : undefined,
        acceptDeadline: toIsoTimestamp(data.acceptDeadline),
        status: (data.status || 'awaiting_dealer') as Order['status'],
        createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateOrderResult {
  order: Order;
  remainingRds?: number;
}

export async function createUserOrder(
  uid: string,
  items: CartItem[],
  subtotal: number,
  deliveryLocation?: string,
  rdsToUse = 0,
  deliveryFeeAmount = 0
): Promise<CreateOrderResult | null> {
  const path = `users/${uid}/orders`;
  try {
    const sanitizedItems = sanitizeCartForFirestore(items);
    if (sanitizedItems.length === 0) return null;

    const safeSubtotal = Math.max(0, Math.min(1000000, Number(subtotal) || 0));
    const safeDeliveryFee = Math.max(0, Math.min(10000, Number(deliveryFeeAmount) || 0));
    const grossTotal = Math.min(1000000, safeSubtotal + safeDeliveryFee);
    const requestedRds = Math.max(0, Math.floor(Number(rdsToUse) || 0));
    const safeLocation = String(deliveryLocation || 'Not specified').slice(0, 300) || 'Not specified';

    const primaryDesignImageUrl = items
      .map((i) => i.customization?.designImageUrl)
      .find((u): u is string => isRemoteHttpUrl(u))
      ?.trim()
      .slice(0, 1000);
    const primarySourcePhotoUrl = items
      .map((i) => i.customization?.sourcePhotoUrl)
      .find((u): u is string => isRemoteHttpUrl(u))
      ?.trim()
      .slice(0, 1000);

    const acceptDeadlineMs = Date.now() + 60 * 60 * 1000;
    const acceptDeadlineTs = Timestamp.fromMillis(acceptDeadlineMs);
    const acceptDeadlineIso = new Date(acceptDeadlineMs).toISOString();

    const orderUrls = {
      ...(primaryDesignImageUrl ? { designImageUrl: primaryDesignImageUrl } : {}),
      ...(primarySourcePhotoUrl ? { sourcePhotoUrl: primarySourcePhotoUrl } : {}),
    };

    const userRef = doc(db, 'users', uid);
    const orderRef = doc(collection(db, 'users', uid, 'orders'));

    if (requestedRds > 0) {
      const txResult = await runTransaction(db, async (transaction) => {
        const userSnap = await transaction.get(userRef);
        const currentRds = userSnap.exists()
          ? Math.max(0, Math.floor(Number(userSnap.data().coins || 0)))
          : 0;
        const actualRdsUsed = Math.min(currentRds, requestedRds, grossTotal);
        const finalTotal = Math.max(0, grossTotal - actualRdsUsed);
        const nextRds = Math.max(0, currentRds - actualRdsUsed);

        transaction.set(orderRef, {
          userId: uid,
          items: sanitizedItems,
          total: finalTotal,
          subtotal: safeSubtotal,
          rdsUsed: actualRdsUsed,
          deliveryLocation: safeLocation,
          ...orderUrls,
          acceptDeadline: acceptDeadlineTs,
          status: 'awaiting_dealer',
          createdAt: serverTimestamp(),
        });

        if (userSnap.exists()) {
          transaction.update(userRef, {
            coins: nextRds,
            cart: [],
            updatedAt: serverTimestamp(),
          });
        }

        return { actualRdsUsed, finalTotal, nextRds };
      });

      return {
        order: {
          id: orderRef.id,
          userId: uid,
          items,
          total: txResult.finalTotal,
          subtotal: safeSubtotal,
          rdsUsed: txResult.actualRdsUsed,
          deliveryLocation: safeLocation,
          ...orderUrls,
          acceptDeadline: acceptDeadlineIso,
          status: 'awaiting_dealer',
          createdAt: new Date().toISOString(),
        },
        remainingRds: txResult.nextRds,
      };
    }

    const ref = await addDoc(collection(db, 'users', uid, 'orders'), {
      userId: uid,
      items: sanitizedItems,
      total: grossTotal,
      subtotal: safeSubtotal,
      rdsUsed: 0,
      deliveryLocation: safeLocation,
      ...orderUrls,
      acceptDeadline: acceptDeadlineTs,
      status: 'awaiting_dealer',
      createdAt: serverTimestamp(),
    });
    await setDoc(userRef, { cart: [], updatedAt: serverTimestamp() }, { merge: true });
    return {
      order: {
        id: ref.id,
        userId: uid,
        items,
        total: grossTotal,
        subtotal: safeSubtotal,
        rdsUsed: 0,
        deliveryLocation: safeLocation,
        ...orderUrls,
        acceptDeadline: acceptDeadlineIso,
        status: 'awaiting_dealer',
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveStudioDesignToFirestore(
  uid: string,
  design: {
    category: string;
    keychainShape?: string;
    baseColor: string;
    customText?: string;
    textColor?: string;
    fontStyle?: FontStyleKey;
    textSize?: number;
    placement?: DesignPlacement;
    photoX?: number;
    photoY?: number;
    photoScale?: number;
    photoRotation?: number;
    designImageUrl?: string;
    sourcePhotoUrl?: string;
  }
): Promise<string> {
  const path = `users/${uid}/designs`;
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      category: String(design.category || 'Keychains').slice(0, 80),
      baseColor: String(design.baseColor || '#FFFFFF').slice(0, 32),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (design.keychainShape) {
      payload.keychainShape = String(design.keychainShape).slice(0, 32);
    }
    if (design.customText && design.customText.trim()) {
      payload.customText = design.customText.trim().slice(0, 120);
    }
    if (design.textColor) {
      payload.textColor = String(design.textColor).slice(0, 32);
    }
    if (design.fontStyle) {
      payload.fontStyle = design.fontStyle;
    }
    if (typeof design.textSize === 'number' && Number.isFinite(design.textSize)) {
      payload.textSize = Math.max(12, Math.min(240, Math.round(design.textSize)));
    }
    if (design.placement) {
      payload.placement = design.placement;
    }
    if (typeof design.photoX === 'number' && Number.isFinite(design.photoX)) {
      payload.photoX = Math.max(-1, Math.min(1, Number(design.photoX.toFixed(3))));
    }
    if (typeof design.photoY === 'number' && Number.isFinite(design.photoY)) {
      payload.photoY = Math.max(-1, Math.min(1, Number(design.photoY.toFixed(3))));
    }
    if (typeof design.photoScale === 'number' && Number.isFinite(design.photoScale)) {
      payload.photoScale = Math.max(0.1, Math.min(4, Number(design.photoScale.toFixed(3))));
    }
    if (typeof design.photoRotation === 'number' && Number.isFinite(design.photoRotation)) {
      payload.photoRotation = Math.max(-360, Math.min(360, Math.round(design.photoRotation)));
    }
    if (isRemoteHttpUrl(design.designImageUrl)) {
      payload.designImageUrl = design.designImageUrl!.trim().slice(0, 1000);
    }
    if (isRemoteHttpUrl(design.sourcePhotoUrl)) {
      payload.sourcePhotoUrl = design.sourcePhotoUrl!.trim().slice(0, 1000);
    }
    const ref = await addDoc(collection(db, 'users', uid, 'designs'), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteStudioDesignFromFirestore(
  uid: string,
  designId: string
): Promise<void> {
  const path = `users/${uid}/designs/${designId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'designs', designId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function redeemGiftCardCode(
  uid: string,
  rawCode: string
): Promise<{ rdsAdded: number; newBalance: number }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  if (code.length < 3) {
    throw new Error('Enter a valid gift card code.');
  }
  const giftRef = doc(db, 'giftCards', code);
  const userRef = doc(db, 'users', uid);

  try {
    return await runTransaction(db, async (transaction) => {
      const giftSnap = await transaction.get(giftRef);
      if (!giftSnap.exists()) {
        throw new Error('Gift card code not found.');
      }
      const giftData = giftSnap.data();
      if (!giftData.active || giftData.redeemedBy) {
        throw new Error('This gift card has already been redeemed.');
      }
      const rdsValue = Math.max(1, Math.floor(Number(giftData.rdsValue || 0)));

      const userSnap = await transaction.get(userRef);
      const currentCoins = userSnap.exists()
        ? Math.max(0, Math.floor(Number(userSnap.data().coins || 0)))
        : 0;
      const newBalance = currentCoins + rdsValue;

      transaction.update(giftRef, {
        active: false,
        redeemedBy: uid,
        redeemedAt: serverTimestamp(),
      });
      transaction.set(
        userRef,
        {
          coins: newBalance,
          lastRedeemedGiftCode: code,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      return { rdsAdded: rdsValue, newBalance };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Gift card code not found.' ||
        error.message === 'This gift card has already been redeemed.' ||
        error.message === 'Enter a valid gift card code.')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `giftCards/${code}`);
  }
}

export async function loadCatalogProducts(): Promise<Product[] | null> {
  const path = 'products';
  try {
    const q = query(collection(db, 'products'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }))
      .filter((p) => p.active !== false);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CompletedProfileData {
  uid: string;
  name: string;
  email: string | null;
  photoURL: string;
  phone: string;
  referralCode: string | null;
  coins: number;
  profileCompleted: true;
}

export const DUPLICATE_PHONE_ERROR =
  'This mobile number is already registered with another account.';

export async function completeUserProfileWithPhoneLock(
  user: FirebaseUser,
  params: {
    fullName: string;
    normalizedPhone: string;
    referralCode: string;
  },
  welcomeRds = 50
): Promise<CompletedProfileData> {
  const trimmedName = params.fullName.trim().slice(0, 120);
  const cleanedReferral = params.referralCode.trim().toUpperCase().slice(0, 32) || null;
  const safeWelcomeRds = Math.max(0, Math.min(10000, Math.floor(welcomeRds)));
  const phoneRef = doc(db, 'phoneNumbers', params.normalizedPhone);
  const userRef = doc(db, 'users', user.uid);

  try {
    await runTransaction(db, async (transaction) => {
      const phoneSnap = await transaction.get(phoneRef);
      if (phoneSnap.exists()) {
        throw new Error(DUPLICATE_PHONE_ERROR);
      }

      transaction.set(phoneRef, {
        uid: user.uid,
        createdAt: serverTimestamp(),
      });

      transaction.set(userRef, {
        uid: user.uid,
        name: trimmedName,
        email: user.email,
        photoURL: user.photoURL || '',
        phone: params.normalizedPhone,
        referralCode: cleanedReferral,
        coins: safeWelcomeRds,
        profileCompleted: true,
        createdAt: serverTimestamp(),
      });
    });

    return {
      uid: user.uid,
      name: trimmedName,
      email: user.email,
      photoURL: user.photoURL || '',
      phone: params.normalizedPhone,
      referralCode: cleanedReferral,
      coins: safeWelcomeRds,
      profileCompleted: true,
    };
  } catch (error) {
    if (error instanceof Error && error.message === DUPLICATE_PHONE_ERROR) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}
