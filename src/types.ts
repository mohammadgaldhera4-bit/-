import type { Timestamp } from 'firebase/firestore';

export type MenuCategory = 'stick' | 'dish' | 'lassi';

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';

export interface MenuItemRecord {
  id: string;
  nameGu: string;
  descriptionGu: string;
  category: MenuCategory;
  price: number;
  imageUrl: string;
  available: boolean;
  sortOrder: number;
  noteGu: string;
  updatedAt?: Timestamp;
}

export interface OrderLineItem {
  itemId: string;
  nameGu: string;
  price: number;
  quantity: number;
}

export interface PickupOrder {
  id: string;
  tokenNumber: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  pickupSlot: string;
  flavourPreference: string;
  notes: string;
  itemsSummary: string;
  items: OrderLineItem[];
  totalItems: number;
  totalAmount: number;
  status: OrderStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserProfile {
  uid: string;
  phoneNumber: string;
  displayName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ShopConfig {
  isOpen: boolean;
  estimatedWaitMinutes: number;
  shopHoursGu: string;
  addressGu: string;
  contactPhone: string;
  updatedAt?: Timestamp;
}

export interface CartEntry {
  item: MenuItemRecord;
  quantity: number;
}

export interface BlockedUser {
  id: string;
  uid: string;
  phoneNumber: string;
  customerName: string;
  reason: string;
  createdAt?: Timestamp;
}
