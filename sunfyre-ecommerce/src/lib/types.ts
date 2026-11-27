export interface ProductVariant {
  id: string;
  label: string;
  value: string;
  price?: number;
  inStock: boolean;
  image?: string;
}

export interface ProductVariantGroup {
  name: string; // "Size", "Color", "Design", "Amount"
  type: 'size' | 'color' | 'design' | 'amount' | 'delivery';
  variants: ProductVariant[];
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  retailer: string;
  price: number;
  originalPrice: number;
  currency: string;
  discount: number;
  size: string;
  image: string;
  images?: string[];
  description: string;
  tags: string[];
  inStock: boolean;
  featured: boolean;
  collectOnly: boolean;
  variantGroups?: ProductVariantGroup[];
  rewardsPoints?: number;
}

export interface Category {
  id: string;
  label: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariants?: Record<string, string>;
}

export interface Address {
  id: string;
  label: string; // "Home", "Work"
  firstName: string;
  lastName: string;
  line1: string;
  line2?: string;
  city: string;
  postcode: string;
  country: string;
  isDefault: boolean;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  title?: string;
  createdAt: string;
  rewardsPoints?: number;
  rewardsMemberNumber?: string;
  rewardsTier?: 'standard' | 'premium';
  addresses?: Address[];
}

export interface Order {
  id: string;
  orderNumber: string;
  items: CartItem[];
  total: number;
  flightDate?: string;
  flightNumber?: string;
  status: 'pending' | 'confirmed' | 'processing' | 'ready' | 'collected';
  deliveryStatus?: string;
  createdAt: string;
  shippingAddress?: Address;
}

export interface AnnouncementBar {
  id: string;
  message: string;
  link?: string;
  linkLabel?: string;
  active: boolean;
}

export interface CheckoutFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password?: string;
  flightDate: string;
  flightNumber: string;
  paymentMethod: 'card' | 'mpesa';
  cardName: string;
  cardNumber: string;
  cardExpiry: string;
  cardCvv: string;
  mpesaPhone: string;
  saveAddress: boolean;
  billingLine1: string;
  billingCity: string;
  billingPostcode: string;
  billingCountry: string;
}

export interface RegisterData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface LoginData {
  email: string;
  password: string;
}
