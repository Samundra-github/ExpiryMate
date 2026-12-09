import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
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

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

// ---------------------------------------------------------------------------
// User Profile & Preferences
// ---------------------------------------------------------------------------

export async function ensureUserProfile(
  uid: string,
  name: string,
  email: string,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        name: data.name,
        email: data.email,
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          ...(data.preferences ?? {}),
        },
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    }

    const cleanName = sanitizeString(name || email.split('@')[0] || 'User', VALIDATION_LIMITS.USER_NAME_MAX);
    const cleanEmail = sanitizeString(email, 254);

    await setDoc(ref, {
      uid,
      name: cleanName,
      email: cleanEmail,
      preferences: { ...DEFAULT_USER_PREFERENCES },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid,
      name: cleanName,
      email: cleanEmail,
      preferences: { ...DEFAULT_USER_PREFERENCES },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileName(uid: string, name: string): Promise<void> {
  const cleanName = sanitizeString(name, VALIDATION_LIMITS.USER_NAME_MAX);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  preferences: UserPreferences,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferences: {
        days7: Boolean(preferences.days7),
        days3: Boolean(preferences.days3),
        days1: Boolean(preferences.days1),
        onExpiry: Boolean(preferences.onExpiry),
        browserNotificationsEnabled: Boolean(preferences.browserNotificationsEnabled),
        aiFeaturesEnabled: Boolean(preferences.aiFeaturesEnabled),
        hasLoadedSample: Boolean(preferences.hasLoadedSample),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Inventory Items
// ---------------------------------------------------------------------------

export function subscribeUserItems(
  uid: string,
  onData: (items: InventoryItem[]) => void,
  onError: (error: Error) => void,
): () => void {
  const path = 'items';
  const q = query(collection(db, path), where('userId', '==', uid), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: InventoryItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          name: data.name,
          category: data.category as ItemCategory,
          expiryDate: data.expiryDate,
          purchaseDate: data.purchaseDate ?? '',
          quantity: Number(data.quantity) || 1,
          unit: data.unit as ItemUnit,
          imageUrl: data.imageUrl ?? '',
          notes: data.notes ?? '',
          status: (data.status as ItemLifecycleStatus) ?? 'active',
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

function validateAndSanitizeItemInput(input: ItemFormInput) {
  const name = sanitizeString(input.name, VALIDATION_LIMITS.ITEM_NAME_MAX);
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
  const imageUrl = input.imageUrl ? input.imageUrl.slice(0, VALIDATION_LIMITS.ITEM_IMAGE_MAX) : '';
  const notes = sanitizeString(input.notes || '', VALIDATION_LIMITS.ITEM_NOTES_MAX);

  return {
    name,
    category: input.category,
    expiryDate: input.expiryDate,
    purchaseDate,
    quantity,
    unit: input.unit,
    imageUrl,
    notes,
  };
}

export async function createInventoryItem(uid: string, input: ItemFormInput): Promise<string> {
  const clean = validateAndSanitizeItemInput(input);
  const path = 'items';
  try {
    const docRef = await addDoc(collection(db, path), {
      userId: uid,
      ...clean,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInventoryItemDetails(
  itemId: string,
  input: ItemFormInput,
): Promise<void> {
  const clean = validateAndSanitizeItemInput(input);
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateInventoryItemStatus(
  itemId: string,
  status: 'consumed' | 'discarded',
): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateInventoryItemExpiryDate(
  itemId: string,
  expiryDate: string,
  currentStatus: ItemLifecycleStatus,
): Promise<void> {
  if (!isValidCalendarDate(expiryDate)) {
    throw new Error('Please choose a valid expiry date.');
  }
  const path = `items/${itemId}`;
  try {
    if (currentStatus === 'discarded') {
      await updateDoc(doc(db, 'items', itemId), {
        status: 'active',
        expiryDate,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'items', itemId), {
        expiryDate,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryItem(itemId: string): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Loads a curated, realistic starter set of 8 household items on explicit user click.
 * Marks `hasLoadedSample: true` in user preferences so it runs only once.
 */
export async function loadSamplePantry(
  uid: string,
  currentPrefs: UserPreferences,
): Promise<void> {
  const today = getTodayDateString();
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

  const batch = writeBatch(db);
  for (const item of sampleItems) {
    const ref = doc(collection(db, 'items'));
    batch.set(ref, {
      userId: uid,
      name: item.name,
      category: item.category,
      expiryDate: item.expiryDate,
      purchaseDate: item.purchaseDate,
      quantity: item.quantity,
      unit: item.unit,
      imageUrl: '',
      notes: item.notes,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'items');
  }
}

// ---------------------------------------------------------------------------
// Shopping Lists & Shopping List Items
// ---------------------------------------------------------------------------

export function subscribeShoppingLists(
  uid: string,
  onData: (lists: ShoppingList[]) => void,
  onError: (error: Error) => void,
): () => void {
  const path = 'shoppingLists';
  const q = query(collection(db, path), where('userId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const lists: ShoppingList[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          name: data.name,
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      lists.sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
      onData(lists);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function subscribeShoppingListItems(
  uid: string,
  onData: (items: ShoppingListItem[]) => void,
  onError: (error: Error) => void,
): () => void {
  const path = 'shoppingListItems';
  const q = query(collection(db, path), where('userId', '==', uid), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ShoppingListItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          listId: data.listId,
          name: data.name,
          category: data.category as ItemCategory,
          quantity: Number(data.quantity) || 1,
          unit: data.unit as ItemUnit,
          isPurchased: Boolean(data.isPurchased),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function createShoppingList(uid: string, name: string): Promise<string> {
  const cleanName = sanitizeString(name, VALIDATION_LIMITS.SHOPPING_LIST_NAME_MAX);
  if (!cleanName) throw new Error('List name is required.');
  const path = 'shoppingLists';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: uid,
      name: cleanName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteShoppingListWithItems(
  listId: string,
  itemsInList: ShoppingListItem[],
): Promise<void> {
  const batch = writeBatch(db);
  for (const item of itemsInList) {
    batch.delete(doc(db, 'shoppingListItems', item.id));
  }
  batch.delete(doc(db, 'shoppingLists', listId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `shoppingLists/${listId}`);
  }
}

export async function addShoppingListItem(
  uid: string,
  listId: string,
  payload: {
    name: string;
    category: ItemCategory;
    quantity: number;
    unit: ItemUnit;
  },
): Promise<string> {
  const cleanName = sanitizeString(payload.name, VALIDATION_LIMITS.ITEM_NAME_MAX);
  if (!cleanName) throw new Error('Product name is required.');
  const quantity = Number(payload.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > VALIDATION_LIMITS.ITEM_QTY_MAX) {
    throw new Error('Quantity must be a positive number.');
  }

  const path = 'shoppingListItems';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: uid,
      listId,
      name: cleanName,
      category: payload.category,
      quantity,
      unit: payload.unit,
      isPurchased: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleShoppingListItemPurchased(
  itemId: string,
  isPurchased: boolean,
): Promise<void> {
  const path = `shoppingListItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'shoppingListItems', itemId), {
      isPurchased,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShoppingListItem(itemId: string): Promise<void> {
  const path = `shoppingListItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'shoppingListItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearPurchasedShoppingItems(
  purchasedItems: ShoppingListItem[],
): Promise<void> {
  if (purchasedItems.length === 0) return;
  const batch = writeBatch(db);
  for (const item of purchasedItems) {
    batch.delete(doc(db, 'shoppingListItems', item.id));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'shoppingListItems');
  }
}

// ---------------------------------------------------------------------------
// Notifications & Reminders
// ---------------------------------------------------------------------------

export function subscribeNotifications(
  uid: string,
  onData: (records: NotificationRecord[]) => void,
  onError: (error: Error) => void,
): () => void {
  const path = 'notifications';
  const q = query(collection(db, path), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: NotificationRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          itemId: data.itemId,
          itemName: data.itemName,
          offsetDays: data.offsetDays as 0 | 1 | 3 | 7,
          message: data.message,
          scheduledDate: data.scheduledDate,
          isRead: Boolean(data.isRead),
          createdAt: toDate(data.createdAt),
        };
      });
      records.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function buildNotificationDocId(
  uid: string,
  itemId: string,
  offsetDays: 0 | 1 | 3 | 7,
  expiryDate: string,
): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12);
  const safeItem = itemId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const compactDate = expiryDate.replace(/-/g, '');
  return `n_${safeUid}_${safeItem}_${compactDate}_d${offsetDays}`;
}

export async function createNotificationRecord(payload: {
  id: string;
  userId: string;
  itemId: string;
  itemName: string;
  offsetDays: 0 | 1 | 3 | 7;
  message: string;
  scheduledDate: string;
}): Promise<void> {
  const path = `notifications/${payload.id}`;
  try {
    await setDoc(doc(db, 'notifications', payload.id), {
      userId: payload.userId,
      itemId: payload.itemId,
      itemName: sanitizeString(payload.itemName, VALIDATION_LIMITS.ITEM_NAME_MAX),
      offsetDays: payload.offsetDays,
      message: sanitizeString(payload.message, VALIDATION_LIMITS.NOTIFICATION_MESSAGE_MAX),
      scheduledDate: payload.scheduledDate,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(unreadRecords: NotificationRecord[]): Promise<void> {
  if (unreadRecords.length === 0) return;
  const batch = writeBatch(db);
  for (const record of unreadRecords) {
    batch.update(doc(db, 'notifications', record.id), { isRead: true });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function deleteNotificationRecord(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Permanently deletes all Firestore documents owned by a user across every collection
 * (items, shoppingListItems, shoppingLists, notifications) and their users/{uid} profile.
 */
export async function deleteAllUserData(uid: string): Promise<void> {
  const userCollections = [
    'notifications',
    'shoppingListItems',
    'shoppingLists',
    'items',
  ] as const;

  for (const colName of userCollections) {
    // Delete in bounded batches of 200 until collection has no remaining docs for this user
    while (true) {
      let snapshot;
      try {
        snapshot = await getDocs(
          query(collection(db, colName), where('userId', '==', uid), limit(200)),
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, colName);
      }

      if (snapshot.empty) break;

      const batch = writeBatch(db);
      for (const d of snapshot.docs) {
        batch.delete(d.ref);
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, colName);
      }

      if (snapshot.size < 200) break;
    }
  }

  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
