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
  items: CartItem[];
  total: number;
  subtotal?: number;
  rdsUsed?: number;
  status: 'pending' | 'processing' | 'shipped';
  createdAt: string;
}
