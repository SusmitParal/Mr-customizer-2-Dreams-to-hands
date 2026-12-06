import {
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  addDoc,
  getDocs,
  collection,
  query,
  orderBy,
  limit,
  serverTimestamp,
  runTransaction,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, db } from '../firebase';
import { CartItem, Order, Product, SavedAddress } from '../types';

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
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
    }
    return false;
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
  profileCompleted?: boolean;
  location?: string;
  defaultAddress?: SavedAddress | null;
  addresses?: SavedAddress[];
  currency?: string;
  language?: string;
  onboarded?: boolean;
  wishlist?: string[];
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
      ...(item.customization?.textColor ? { textColor: String(item.customization.textColor).slice(0, 32) } : {}),
      isModified: Boolean(item.customization?.isModified),
      hasArtwork: Boolean(item.customization?.overlayImage),
    },
  }));

export async function loadUserDocument(uid: string): Promise<FirestoreUserDoc | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as FirestoreUserDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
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
    return false;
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
        items: (data.items || []) as CartItem[],
        total: Number(data.total || 0),
        subtotal: typeof data.subtotal === 'number' ? data.subtotal : undefined,
        rdsUsed: typeof data.rdsUsed === 'number' ? data.rdsUsed : undefined,
        status: (data.status || 'pending') as Order['status'],
        createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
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
  rdsToUse = 0
): Promise<CreateOrderResult | null> {
  const path = `users/${uid}/orders`;
  try {
    const sanitizedItems = sanitizeCartForFirestore(items);
    if (sanitizedItems.length === 0) return null;

    const safeSubtotal = Math.max(0, Math.min(1000000, Number(subtotal) || 0));
    const requestedRds = Math.max(0, Math.floor(Number(rdsToUse) || 0));
    const safeLocation = String(deliveryLocation || '').slice(0, 300);

    if (requestedRds > 0) {
      const userRef = doc(db, 'users', uid);
      const orderRef = doc(collection(db, 'users', uid, 'orders'));

      const txResult = await runTransaction(db, async (transaction) => {
        const userSnap = await transaction.get(userRef);
        const currentRds = userSnap.exists()
          ? Math.max(0, Math.floor(Number(userSnap.data().coins || 0)))
          : 0;
        const actualRdsUsed = Math.min(currentRds, requestedRds, safeSubtotal);
        const finalTotal = Math.max(0, safeSubtotal - actualRdsUsed);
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
          items,
          total: txResult.finalTotal,
          subtotal: safeSubtotal,
          rdsUsed: txResult.actualRdsUsed,
          status: 'pending',
          createdAt: new Date().toISOString(),
        },
        remainingRds: txResult.nextRds,
      };
    }

    const ref = await addDoc(collection(db, 'users', uid, 'orders'), {
      userId: uid,
      items: sanitizedItems,
      total: safeSubtotal,
      subtotal: safeSubtotal,
      rdsUsed: 0,
      deliveryLocation: safeLocation,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return {
      order: {
        id: ref.id,
        items,
        total: safeSubtotal,
        subtotal: safeSubtotal,
        rdsUsed: 0,
        status: 'pending',
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return null;
  }
}

export async function loadCatalogProducts(): Promise<Product[] | null> {
  const path = 'products';
  try {
    const q = query(collection(db, 'products'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Product, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return null;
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
  }
): Promise<CompletedProfileData> {
  const trimmedName = params.fullName.trim().slice(0, 120);
  const cleanedReferral = params.referralCode.trim().toUpperCase().slice(0, 32) || null;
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
        coins: 50,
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
      coins: 50,
      profileCompleted: true,
    };
  } catch (error) {
    if (error instanceof Error && error.message === DUPLICATE_PHONE_ERROR) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}
