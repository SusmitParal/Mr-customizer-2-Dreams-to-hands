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
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { CartItem, Order, Product } from '../types';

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
  fullName?: string;
  email?: string | null;
  phone?: string | null;
  location?: string;
  currency?: string;
  language?: string;
  onboarded?: boolean;
  wishlist?: string[];
  savedPayments?: string[];
  cart?: CartItem[];
}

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
    if (typeof data.fullName === 'string') payload.fullName = data.fullName.slice(0, 120);
    if (typeof data.email === 'string') payload.email = data.email.slice(0, 254);
    if (typeof data.phone === 'string') payload.phone = data.phone.slice(0, 32);
    if (typeof data.location === 'string') payload.location = data.location.slice(0, 300);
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
        status: (data.status || 'pending') as Order['status'],
        createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function createUserOrder(
  uid: string,
  items: CartItem[],
  total: number,
  deliveryLocation?: string
): Promise<Order | null> {
  const path = `users/${uid}/orders`;
  try {
    const sanitizedItems = sanitizeCartForFirestore(items);
    if (sanitizedItems.length === 0) return null;
    const ref = await addDoc(collection(db, 'users', uid, 'orders'), {
      userId: uid,
      items: sanitizedItems,
      total: Math.max(0, Math.min(1000000, Number(total) || 0)),
      deliveryLocation: String(deliveryLocation || '').slice(0, 300),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return {
      id: ref.id,
      items,
      total,
      status: 'pending',
      createdAt: new Date().toISOString(),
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
