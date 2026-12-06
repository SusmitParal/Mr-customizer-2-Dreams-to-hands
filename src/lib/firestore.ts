import {
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  addDoc,
  deleteDoc,
  updateDoc,
  getDocs,
  onSnapshot,
  collection,
  collectionGroup,
  query,
  orderBy,
  limit,
  serverTimestamp,
  runTransaction,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, db } from '../firebase';
import {
  AppConfig,
  CartItem,
  GiftCard,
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

export const ADMIN_EMAILS = ['nabamitaparal1234@gmail.com', 'mrcustomizerapp@gmail.com'];

export async function checkIsAdminUser(fbUser: FirebaseUser | null): Promise<boolean> {
  if (!fbUser) return false;
  if (
    fbUser.emailVerified &&
    fbUser.email &&
    ADMIN_EMAILS.includes(fbUser.email.toLowerCase())
  ) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', fbUser.uid));
    return snap.exists();
  } catch {
    return false;
  }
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

const sanitizeCartForFirestore = (cart: CartItem[]) =>
  cart.slice(0, 50).map((item) => ({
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
      color: String(item.customization?.color || '#000000').slice(0, 32),
      ...(item.customization?.text ? { text: item.customization.text.slice(0, 200) } : {}),
      ...(item.customization?.textColor
        ? { textColor: String(item.customization.textColor).slice(0, 32) }
        : {}),
      isModified: Boolean(item.customization?.isModified),
      hasArtwork: Boolean(item.customization?.overlayImage),
    },
  }));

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
        const createdRaw = data.createdAt;
        const createdAt =
          createdRaw && typeof createdRaw.toDate === 'function'
            ? createdRaw.toDate().toISOString()
            : typeof createdRaw === 'string'
            ? createdRaw
            : new Date().toISOString();
        return {
          id: d.id,
          userId: typeof data.userId === 'string' ? data.userId : uid,
          items: (data.items || []) as CartItem[],
          total: Number(data.total || 0),
          subtotal: typeof data.subtotal === 'number' ? data.subtotal : undefined,
          rdsUsed: typeof data.rdsUsed === 'number' ? data.rdsUsed : undefined,
          deliveryLocation:
            typeof data.deliveryLocation === 'string' ? data.deliveryLocation : undefined,
          status: (data.status || 'pending') as Order['status'],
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
        const toIso = (val: any) =>
          val && typeof val.toDate === 'function'
            ? val.toDate().toISOString()
            : typeof val === 'string'
            ? val
            : new Date().toISOString();
        return {
          id: d.id,
          userId: String(data.userId || uid),
          category: String(data.category || 'Keychains'),
          keychainShape: typeof data.keychainShape === 'string' ? data.keychainShape : undefined,
          baseColor: String(data.baseColor || '#FFFFFF'),
          customText: typeof data.customText === 'string' ? data.customText : undefined,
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
      const createdRaw = data.createdAt;
      const createdAt =
        createdRaw && typeof createdRaw.toDate === 'function'
          ? createdRaw.toDate().toISOString()
          : typeof createdRaw === 'string'
          ? createdRaw
          : new Date().toISOString();
      return {
        id: d.id,
        userId: typeof data.userId === 'string' ? data.userId : uid,
        items: (data.items || []) as CartItem[],
        total: Number(data.total || 0),
        subtotal: typeof data.subtotal === 'number' ? data.subtotal : undefined,
        rdsUsed: typeof data.rdsUsed === 'number' ? data.rdsUsed : undefined,
        deliveryLocation:
          typeof data.deliveryLocation === 'string' ? data.deliveryLocation : undefined,
        status: (data.status || 'pending') as Order['status'],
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
          status: 'pending',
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
          status: 'pending',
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
      status: 'pending',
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
        status: 'pending',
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

// ==========================================
// Admin Controls (Protected by firestore.rules)
// ==========================================

export async function saveAppConfigToFirestore(config: AppConfig): Promise<void> {
  const path = 'appConfig/global';
  try {
    await setDoc(doc(db, 'appConfig', 'global'), {
      storeName: config.storeName.trim().slice(0, 80) || 'Mr. Customizer',
      tagline: config.tagline.trim().slice(0, 140),
      heroTitle: config.heroTitle.trim().slice(0, 120) || 'Crafted in 3D.',
      heroSubtitle: config.heroSubtitle.trim().slice(0, 240),
      announcement: (config.announcement || '').trim().slice(0, 200),
      enableStudio: Boolean(config.enableStudio),
      enableRds: Boolean(config.enableRds),
      enableOrders: Boolean(config.enableOrders),
      enableGiftCards: Boolean(config.enableGiftCards),
      welcomeRds: Math.max(0, Math.min(10000, Math.floor(Number(config.welcomeRds) || 0))),
      deliveryFee: Math.max(0, Math.min(10000, Math.floor(Number(config.deliveryFee) || 0))),
      freeDeliveryAbove: Math.max(0, Math.min(100000, Math.floor(Number(config.freeDeliveryAbove) || 0))),
      featuredCategories: (config.featuredCategories || []).slice(0, 50).map((c) => String(c).slice(0, 80)),
      maintenanceMode: Boolean(config.maintenanceMode),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProductToFirestore(
  product: Omit<Product, 'id'> & { id?: string }
): Promise<string> {
  const safeId =
    product.id && /^[a-zA-Z0-9_-]+$/.test(product.id)
      ? product.id.slice(0, 128)
      : `prod_${Date.now()}`;
  const path = `products/${safeId}`;
  try {
    await setDoc(doc(db, 'products', safeId), {
      name: product.name.trim().slice(0, 140),
      description: (product.description || '').trim().slice(0, 1000),
      price: Math.max(0, Math.min(1000000, Number(product.price) || 0)),
      image: (product.image || '').trim().slice(0, 1000),
      category: product.category.trim().slice(0, 80) || 'Custom',
      colors: Array.isArray(product.colors) && product.colors.length > 0
        ? product.colors.slice(0, 20)
        : ['#231F1C', '#FFFFFF', '#AD603D'],
      stock: Math.max(0, Math.min(100000, Math.floor(Number(product.stock) || 0))),
      active: product.active !== false,
      updatedAt: serverTimestamp(),
    });
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createGiftCardInFirestore(
  rawCode: string,
  rdsValue: number
): Promise<void> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  if (code.length < 3) throw new Error('Gift card code must be at least 3 characters.');
  const path = `giftCards/${code}`;
  try {
    await setDoc(doc(db, 'giftCards', code), {
      code,
      rdsValue: Math.max(1, Math.min(50000, Math.floor(Number(rdsValue) || 1))),
      active: true,
      redeemedBy: null,
      redeemedAt: null,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listGiftCardsForAdmin(): Promise<GiftCard[]> {
  const path = 'giftCards';
  try {
    const snap = await getDocs(query(collection(db, 'giftCards'), limit(30)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        code: String(data.code || d.id),
        rdsValue: Number(data.rdsValue || 0),
        active: Boolean(data.active),
        redeemedBy: data.redeemedBy || null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllOrdersForAdmin(): Promise<Order[]> {
  const path = 'orders(collectionGroup)';
  try {
    const snap = await getDocs(query(collectionGroup(db, 'orders'), limit(40)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const createdRaw = data.createdAt;
        const createdAt =
          createdRaw && typeof createdRaw.toDate === 'function'
            ? createdRaw.toDate().toISOString()
            : new Date().toISOString();
        return {
          id: d.id,
          userId: String(data.userId || ''),
          items: (data.items || []) as CartItem[],
          total: Number(data.total || 0),
          subtotal: typeof data.subtotal === 'number' ? data.subtotal : undefined,
          rdsUsed: typeof data.rdsUsed === 'number' ? data.rdsUsed : undefined,
          deliveryLocation:
            typeof data.deliveryLocation === 'string' ? data.deliveryLocation : undefined,
          status: (data.status || 'pending') as Order['status'],
          createdAt,
        };
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatusInFirestore(
  userId: string,
  orderId: string,
  status: Order['status']
): Promise<void> {
  const path = `users/${userId}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'orders', orderId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
