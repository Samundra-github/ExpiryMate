export const CATEGORIES = [
  'Fruits & Vegetables',
  'Dairy',
  'Meat & Seafood',
  'Bakery',
  'Frozen Food',
  'Pantry',
  'Beverages',
  'Medicine',
  'Personal Care',
  'Household',
  'Other',
] as const;

export type ItemCategory = (typeof CATEGORIES)[number];

export const FOOD_CATEGORIES: readonly ItemCategory[] = [
  'Fruits & Vegetables',
  'Dairy',
  'Meat & Seafood',
  'Bakery',
  'Frozen Food',
  'Pantry',
  'Beverages',
];

export const UNITS = [
  'pcs',
  'kg',
  'g',
  'lb',
  'oz',
  'L',
  'mL',
  'pack',
  'bottle',
  'box',
  'can',
  'bag',
  'jar',
  'loaf',
  'dozen',
] as const;

export type ItemUnit = (typeof UNITS)[number];

export type ItemLifecycleStatus = 'active' | 'consumed' | 'discarded';

export type ExpiryState = 'expired' | 'today' | 'soon' | 'fresh';

export type ExpiringTier = 'today' | 'within3' | 'within7' | 'within30';

export type AppRoute =
  | 'dashboard'
  | 'items'
  | 'categories'
  | 'expiring'
  | 'expired'
  | 'shopping'
  | 'settings';

// Blueprint validation constants — kept strictly synchronized with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  USER_NAME_MAX: 80,
  ITEM_NAME_MAX: 120,
  ITEM_NOTES_MAX: 500,
  ITEM_IMAGE_MAX: 120000,
  ITEM_QTY_MAX: 100000,
  SHOPPING_LIST_NAME_MAX: 80,
  NOTIFICATION_MESSAGE_MAX: 240,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

export interface UserPreferences {
  days7: boolean;
  days3: boolean;
  days1: boolean;
  onExpiry: boolean;
  browserNotificationsEnabled: boolean;
  aiFeaturesEnabled: boolean;
  hasLoadedSample: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  days7: true,
  days3: true,
  days1: true,
  onExpiry: true,
  browserNotificationsEnabled: false,
  aiFeaturesEnabled: true,
  hasLoadedSample: false,
};

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  preferences: UserPreferences;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface InventoryItem {
  id: string;
  userId: string;
  name: string;
  category: ItemCategory;
  expiryDate: string; // YYYY-MM-DD local calendar date
  purchaseDate: string; // YYYY-MM-DD or ''
  quantity: number;
  unit: ItemUnit;
  imageUrl: string;
  notes: string;
  status: ItemLifecycleStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ItemFormInput {
  name: string;
  category: ItemCategory;
  expiryDate: string;
  purchaseDate: string;
  quantity: number;
  unit: ItemUnit;
  imageUrl: string;
  notes: string;
}

export interface ShoppingList {
  id: string;
  userId: string;
  name: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ShoppingListItem {
  id: string;
  userId: string;
  listId: string;
  name: string;
  category: ItemCategory;
  quantity: number;
  unit: ItemUnit;
  isPurchased: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  itemId: string;
  itemName: string;
  offsetDays: 0 | 1 | 3 | 7;
  message: string;
  scheduledDate: string;
  isRead: boolean;
  createdAt?: Date | null;
}

export interface MealSuggestion {
  title: string;
  prepTime: string;
  usesItems: string[];
  extraStaples: string[];
  summary: string;
}

export interface RestockSuggestion {
  name: string;
  category: ItemCategory;
  quantity: number;
  unit: ItemUnit;
  reason: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
