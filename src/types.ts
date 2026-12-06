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

export interface Customization {
  color: string;
  overlayImage?: string;
  text?: string;
  textColor?: string;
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
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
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
