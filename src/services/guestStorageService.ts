import {
  DEFAULT_USER_PREFERENCES,
  InventoryItem,
  ItemCategory,
  ItemFormInput,
  ItemLifecycleStatus,
  ItemUnit,
  NotificationRecord,
  ShoppingList,
  ShoppingListItem,
  UserPreferences,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types';
import { addDaysToDateString, getTodayDateString, isValidCalendarDate } from '../utils/expiry';

const KEYS = {
  PROFILE: 'expirymate_guest_v1_profile',
  ACTIVE: 'expirymate_guest_v1_active',
  ITEMS: 'expirymate_guest_v1_items',
  LISTS: 'expirymate_guest_v1_lists',
  LIST_ITEMS: 'expirymate_guest_v1_list_items',
  NOTIFICATIONS: 'expirymate_guest_v1_notifications',
} as const;

export const GUEST_UID = 'guest_local';

type Listener<T> = (data: T) => void;

const itemListeners = new Set<Listener<InventoryItem[]>>();
const listListeners = new Set<Listener<ShoppingList[]>>();
const listItemListeners = new Set<Listener<ShoppingListItem[]>>();
const notifListeners = new Set<Listener<NotificationRecord[]>>();

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Guest storage write failed:', err);
    throw new Error('Could not save data on this device. Browser storage may be full.');
  }
}

function reviveDates<T extends { createdAt?: unknown; updatedAt?: unknown }>(rows: T[]): T[] {
  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt ? new Date(String(row.createdAt)) : null,
    updatedAt: row.updatedAt ? new Date(String(row.updatedAt)) : null,
  }));
}

// ---------------------------------------------------------------------------
// Guest Profile & Session
// ---------------------------------------------------------------------------

export function isGuestSessionActive(): boolean {
  return safeRead<boolean>(KEYS.ACTIVE, false) && Boolean(loadGuestProfile());
}

export function loadGuestProfile(): UserProfile | null {
  const stored = safeRead<UserProfile | null>(KEYS.PROFILE, null);
  if (!stored) return null;
  return {
    ...stored,
    preferences: {
      ...DEFAULT_USER_PREFERENCES,
      ...(stored.preferences ?? {}),
    },
    createdAt: stored.createdAt ? new Date(String(stored.createdAt)) : null,
    updatedAt: stored.updatedAt ? new Date(String(stored.updatedAt)) : null,
  };
}

export function startGuestSession(name: string): UserProfile {
  const cleanName = name.trim().slice(0, VALIDATION_LIMITS.USER_NAME_MAX);
  if (!cleanName) {
    throw new Error('Please enter your name to continue as a guest.');
  }

  const existing = loadGuestProfile();
  const now = new Date();
  const profile: UserProfile = {
    uid: GUEST_UID,
    name: cleanName,
    email: 'Guest mode (saved on this device)',
    preferences: existing?.preferences ?? { ...DEFAULT_USER_PREFERENCES },
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  safeWrite(KEYS.PROFILE, profile);
  safeWrite(KEYS.ACTIVE, true);
  return profile;
}

export function endGuestSession(): void {
  safeWrite(KEYS.ACTIVE, false);
}

export function updateGuestProfileName(name: string): UserProfile {
  const cleanName = name.trim().slice(0, VALIDATION_LIMITS.USER_NAME_MAX);
  if (!cleanName) throw new Error('Display name cannot be empty.');
  const existing = loadGuestProfile();
  if (!existing) throw new Error('Guest session not found.');
  const updated: UserProfile = {
    ...existing,
    name: cleanName,
    updatedAt: new Date(),
  };
  safeWrite(KEYS.PROFILE, updated);
  return updated;
}

export function updateGuestPreferences(preferences: UserPreferences): UserProfile {
  const existing = loadGuestProfile();
  if (!existing) throw new Error('Guest session not found.');
  const updated: UserProfile = {
    ...existing,
    preferences: { ...preferences },
    updatedAt: new Date(),
  };
  safeWrite(KEYS.PROFILE, updated);
  return updated;
}

export function clearAllGuestData(): void {
  Object.values(KEYS).forEach((k) => {
    try {
      window.localStorage.removeItem(k);
    } catch {
      // ignore
    }
  });
  try {
    window.localStorage.removeItem(`expirymate_auto_shop_synced_v1_${GUEST_UID}`);
  } catch {
    // ignore
  }
  emitItems([]);
  emitLists([]);
  emitListItems([]);
  emitNotifs([]);
}

// ---------------------------------------------------------------------------
// Guest Inventory Items
// ---------------------------------------------------------------------------

function readItems(): InventoryItem[] {
  return reviveDates(safeRead<InventoryItem[]>(KEYS.ITEMS, []));
}

function emitItems(items: InventoryItem[]): void {
  itemListeners.forEach((fn) => fn(items));
}

export function subscribeGuestItems(onData: Listener<InventoryItem[]>): () => void {
  itemListeners.add(onData);
  onData(readItems());
  return () => {
    itemListeners.delete(onData);
  };
}

function validateGuestItemInput(input: ItemFormInput) {
  const name = input.name.trim().slice(0, VALIDATION_LIMITS.ITEM_NAME_MAX);
  if (!name) throw new Error('Item name is required.');
  if (!isValidCalendarDate(input.expiryDate)) {
    throw new Error('Please choose a valid expiry date.');
  }
  const purchaseDate = input.purchaseDate ? input.purchaseDate.trim() : '';
  if (purchaseDate && !isValidCalendarDate(purchaseDate)) {
    throw new Error('Purchase date is not a valid calendar date.');
  }
  const quantity = Number(input.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > VALIDATION_LIMITS.ITEM_QTY_MAX) {
    throw new Error('Quantity must be a positive number.');
  }
  return {
    name,
    category: input.category,
    expiryDate: input.expiryDate,
    purchaseDate,
    quantity,
    unit: input.unit,
    imageUrl: input.imageUrl ? input.imageUrl.slice(0, VALIDATION_LIMITS.ITEM_IMAGE_MAX) : '',
    notes: (input.notes || '').trim().slice(0, VALIDATION_LIMITS.ITEM_NOTES_MAX),
  };
}

export function createGuestItem(input: ItemFormInput): string {
  const clean = validateGuestItemInput(input);
  const now = new Date();
  const next: InventoryItem = {
    id: makeId('gitem'),
    userId: GUEST_UID,
    ...clean,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  const updated = [next, ...readItems()];
  safeWrite(KEYS.ITEMS, updated);
  emitItems(updated);
  return next.id;
}

export function updateGuestItemDetails(itemId: string, input: ItemFormInput): void {
  const clean = validateGuestItemInput(input);
  const updated = readItems().map((item) =>
    item.id === itemId ? { ...item, ...clean, updatedAt: new Date() } : item,
  );
  safeWrite(KEYS.ITEMS, updated);
  emitItems(updated);
}

export function updateGuestItemStatus(
  itemId: string,
  status: 'consumed' | 'discarded',
): void {
  const updated = readItems().map((item) =>
    item.id === itemId ? { ...item, status, updatedAt: new Date() } : item,
  );
  safeWrite(KEYS.ITEMS, updated);
  emitItems(updated);
}

export function updateGuestItemExpiryDate(
  itemId: string,
  expiryDate: string,
  currentStatus: ItemLifecycleStatus,
): void {
  if (!isValidCalendarDate(expiryDate)) {
    throw new Error('Please choose a valid expiry date.');
  }
  const updated = readItems().map((item) =>
    item.id === itemId
      ? {
          ...item,
          expiryDate,
          status: currentStatus === 'discarded' ? ('active' as const) : item.status,
          updatedAt: new Date(),
        }
      : item,
  );
  safeWrite(KEYS.ITEMS, updated);
  emitItems(updated);
}

export function deleteGuestItem(itemId: string): void {
  const updated = readItems().filter((item) => item.id !== itemId);
  safeWrite(KEYS.ITEMS, updated);
  emitItems(updated);
}

export function loadGuestSamplePantry(): void {
  const today = getTodayDateString();
  const now = new Date();
  const sampleItems: Omit<ItemFormInput, 'imageUrl'>[] = [
    {
      name: 'Baby Spinach',
      category: 'Fruits & Vegetables',
      expiryDate: today,
      purchaseDate: addDaysToDateString(today, -4),
      quantity: 1,
      unit: 'bag',
      notes: 'Use for omelette or pasta tonight.',
    },
    {
      name: 'Organic Whole Milk',
      category: 'Dairy',
      expiryDate: addDaysToDateString(today, 2),
      purchaseDate: addDaysToDateString(today, -5),
      quantity: 1,
      unit: 'L',
      notes: 'Half carton left on top fridge shelf.',
    },
    {
      name: 'Free-Range Eggs',
      category: 'Dairy',
      expiryDate: addDaysToDateString(today, 5),
      purchaseDate: addDaysToDateString(today, -9),
      quantity: 6,
      unit: 'pcs',
      notes: '',
    },
    {
      name: 'Sourdough Country Loaf',
      category: 'Bakery',
      expiryDate: addDaysToDateString(today, 1),
      purchaseDate: addDaysToDateString(today, -2),
      quantity: 1,
      unit: 'loaf',
      notes: 'Freeze remaining slices if unused.',
    },
    {
      name: 'Greek Plain Yogurt',
      category: 'Dairy',
      expiryDate: addDaysToDateString(today, -2),
      purchaseDate: addDaysToDateString(today, -14),
      quantity: 500,
      unit: 'g',
      notes: 'Check smell and discard if sour.',
    },
    {
      name: 'Extra Virgin Olive Oil',
      category: 'Pantry',
      expiryDate: addDaysToDateString(today, 120),
      purchaseDate: addDaysToDateString(today, -20),
      quantity: 1,
      unit: 'bottle',
      notes: 'Stored in cool pantry cabinet.',
    },
    {
      name: 'Vitamin D3 1000 IU',
      category: 'Medicine',
      expiryDate: addDaysToDateString(today, 22),
      purchaseDate: addDaysToDateString(today, -90),
      quantity: 1,
      unit: 'bottle',
      notes: 'About 20 softgels remaining.',
    },
    {
      name: 'Sparkling Mineral Water',
      category: 'Beverages',
      expiryDate: addDaysToDateString(today, 45),
      purchaseDate: addDaysToDateString(today, -6),
      quantity: 6,
      unit: 'can',
      notes: '',
    },
  ];

  const created: InventoryItem[] = sampleItems.map((item) => ({
    id: makeId('gitem'),
    userId: GUEST_UID,
    ...item,
    imageUrl: '',
    status: 'active',
    createdAt: now,
    updatedAt: now,
  }));

  const updated = [...created, ...readItems()];
  safeWrite(KEYS.ITEMS, updated);
  emitItems(updated);
}

// ---------------------------------------------------------------------------
// Guest Shopping Lists & Items
// ---------------------------------------------------------------------------

function readLists(): ShoppingList[] {
  return reviveDates(safeRead<ShoppingList[]>(KEYS.LISTS, []));
}

function emitLists(lists: ShoppingList[]): void {
  listListeners.forEach((fn) => fn(lists));
}

export function subscribeGuestShoppingLists(onData: Listener<ShoppingList[]>): () => void {
  listListeners.add(onData);
  onData(readLists());
  return () => {
    listListeners.delete(onData);
  };
}

function readListItems(): ShoppingListItem[] {
  return reviveDates(safeRead<ShoppingListItem[]>(KEYS.LIST_ITEMS, []));
}

function emitListItems(items: ShoppingListItem[]): void {
  listItemListeners.forEach((fn) => fn(items));
}

export function subscribeGuestShoppingListItems(onData: Listener<ShoppingListItem[]>): () => void {
  listItemListeners.add(onData);
  onData(readListItems());
  return () => {
    listItemListeners.delete(onData);
  };
}

export function createGuestShoppingList(name: string): string {
  const cleanName = name.trim().slice(0, VALIDATION_LIMITS.SHOPPING_LIST_NAME_MAX);
  if (!cleanName) throw new Error('List name is required.');
  const now = new Date();
  const next: ShoppingList = {
    id: makeId('glist'),
    userId: GUEST_UID,
    name: cleanName,
    createdAt: now,
    updatedAt: now,
  };
  const updated = [...readLists(), next];
  safeWrite(KEYS.LISTS, updated);
  emitLists(updated);
  return next.id;
}

export function deleteGuestShoppingListWithItems(listId: string): void {
  const updatedLists = readLists().filter((l) => l.id !== listId);
  const updatedItems = readListItems().filter((i) => i.listId !== listId);
  safeWrite(KEYS.LISTS, updatedLists);
  safeWrite(KEYS.LIST_ITEMS, updatedItems);
  emitLists(updatedLists);
  emitListItems(updatedItems);
}

export function addGuestShoppingListItem(
  listId: string,
  payload: { name: string; category: ItemCategory; quantity: number; unit: ItemUnit },
): string {
  const cleanName = payload.name.trim().slice(0, VALIDATION_LIMITS.ITEM_NAME_MAX);
  if (!cleanName) throw new Error('Product name is required.');
  const now = new Date();
  const next: ShoppingListItem = {
    id: makeId('gsli'),
    userId: GUEST_UID,
    listId,
    name: cleanName,
    category: payload.category,
    quantity: Number(payload.quantity) || 1,
    unit: payload.unit,
    isPurchased: false,
    createdAt: now,
    updatedAt: now,
  };
  const updated = [...readListItems(), next];
  safeWrite(KEYS.LIST_ITEMS, updated);
  emitListItems(updated);
  return next.id;
}

export function toggleGuestShoppingListItemPurchased(itemId: string, isPurchased: boolean): void {
  const updated = readListItems().map((item) =>
    item.id === itemId ? { ...item, isPurchased, updatedAt: new Date() } : item,
  );
  safeWrite(KEYS.LIST_ITEMS, updated);
  emitListItems(updated);
}

export function deleteGuestShoppingListItem(itemId: string): void {
  const updated = readListItems().filter((item) => item.id !== itemId);
  safeWrite(KEYS.LIST_ITEMS, updated);
  emitListItems(updated);
}

export function clearGuestPurchasedShoppingItems(purchasedIds: Set<string>): void {
  const updated = readListItems().filter((item) => !purchasedIds.has(item.id));
  safeWrite(KEYS.LIST_ITEMS, updated);
  emitListItems(updated);
}

// ---------------------------------------------------------------------------
// Guest Notifications
// ---------------------------------------------------------------------------

function readNotifs(): NotificationRecord[] {
  return reviveDates(safeRead<NotificationRecord[]>(KEYS.NOTIFICATIONS, []));
}

function emitNotifs(records: NotificationRecord[]): void {
  notifListeners.forEach((fn) => fn(records));
}

export function subscribeGuestNotifications(onData: Listener<NotificationRecord[]>): () => void {
  notifListeners.add(onData);
  onData(readNotifs());
  return () => {
    notifListeners.delete(onData);
  };
}

export function createGuestNotificationRecord(payload: {
  id: string;
  userId: string;
  itemId: string;
  itemName: string;
  offsetDays: 0 | 1 | 3 | 7;
  message: string;
  scheduledDate: string;
}): void {
  const current = readNotifs();
  if (current.some((n) => n.id === payload.id)) return;
  const next: NotificationRecord = {
    ...payload,
    isRead: false,
    createdAt: new Date(),
  };
  const updated = [next, ...current];
  safeWrite(KEYS.NOTIFICATIONS, updated);
  emitNotifs(updated);
}

export function markGuestNotificationRead(notificationId: string): void {
  const updated = readNotifs().map((n) =>
    n.id === notificationId ? { ...n, isRead: true } : n,
  );
  safeWrite(KEYS.NOTIFICATIONS, updated);
  emitNotifs(updated);
}

export function markAllGuestNotificationsRead(): void {
  const updated = readNotifs().map((n) => ({ ...n, isRead: true }));
  safeWrite(KEYS.NOTIFICATIONS, updated);
  emitNotifs(updated);
}

export function deleteGuestNotificationRecord(notificationId: string): void {
  const updated = readNotifs().filter((n) => n.id !== notificationId);
  safeWrite(KEYS.NOTIFICATIONS, updated);
  emitNotifs(updated);
}
