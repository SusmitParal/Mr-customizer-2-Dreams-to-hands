export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  image_url?: string;
  category: string;
  colors: string[];
  stock: number;
  active?: boolean;
}

export type FontStyleKey = 'sans' | 'serif' | 'mono' | 'display' | 'script';
export type DesignPlacement = 'front' | 'center' | 'back';
export type TextAlignment = 'left' | 'center' | 'right';

export interface Customization {
  color: string;
  overlayImage?: string;
  sourcePhotoFile?: File | Blob;
  sourcePhotoUrl?: string;
  designImageUrl?: string;
  photoX?: number;
  photoY?: number;
  photoScale?: number;
  photoRotation?: number;
  text?: string;
  textColor?: string;
  fontStyle?: FontStyleKey;
  textSize?: number;
  textAlign?: TextAlignment;
  placement?: DesignPlacement;
  imageCount?: 1 | 2 | 3;
  cloneCount?: 1 | 2 | 3;
  backgroundStyle?: string;
  isModified?: boolean;
}

export interface CartItem extends Product {
  customization: Customization;
  quantity: number;
}

export interface Order {
  id: string;
  userId?: string;
  items: CartItem[];
  total: number;
  subtotal?: number;
  rdsUsed?: number;
  deliveryLocation?: string;
  designImageUrl?: string;
  sourcePhotoUrl?: string;
  acceptDeadline?: string;
  status: 'awaiting_dealer' | 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  createdAt: string;
}

export type AddressLabel = 'Home' | 'Work' | 'Other';

export interface SavedAddress {
  id?: string;
  houseNo: string;
  landmark: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  label: AddressLabel;
  lat: number;
  lng: number;
  formattedAddress: string;
}

export interface StudioDesign {
  id: string;
  userId: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface AppConfig {
  storeName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  announcement: string;
  enableStudio: boolean;
  enableRds: boolean;
  enableOrders: boolean;
  enableGiftCards: boolean;
  welcomeRds: number;
  deliveryFee: number;
  freeDeliveryAbove: number;
  featuredCategories: string[];
  maintenanceMode: boolean;
}

export interface GiftCard {
  code: string;
  rdsValue: number;
  active: boolean;
  redeemedBy?: string | null;
  redeemedAt?: string | null;
  createdAt?: string;
}
