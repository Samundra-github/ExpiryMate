import { useEffect, useRef } from 'react';
import { addShoppingListItem } from '../services/firestoreService';
import { addGuestShoppingListItem } from '../services/guestStorageService';
import { InventoryItem, ShoppingListItem } from '../types';
import { getDaysRemaining } from '../utils/expiry';

const STORAGE_PREFIX = 'expirymate_auto_shop_synced_v1_';

function readSyncedKeys(uid: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeSyncedKeys(uid: string, keys: Set<string>): void {
  try {
    // Keep bounded to the latest 300 entries
    const trimmed = Array.from(keys).slice(-300);
    window.localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function markAutoShopKeySynced(uid: string, key: string): void {
  const keys = readSyncedKeys(uid);
  keys.add(key);
  writeSyncedKeys(uid, keys);
}

interface UseAutoShoppingSyncParams {
  uid: string | null;
  isGuest?: boolean;
  itemsLoaded: boolean;
  listsLoaded: boolean;
  shoppingItemsLoaded: boolean;
  items: InventoryItem[];
  shoppingItems: ShoppingListItem[];
  ensureTargetShoppingListId: () => Promise<string>;
  onAutoAdded: (count: number, firstItemName: string) => void;
}

/**
 * Automatically queues newly expired active items and previously consumed items
 * onto the user's shopping list once (deduplicated against both existing list items
 * and per-user localStorage history so items aren't re-added after being bought or removed).
 */
export function useAutoShoppingSync({
  uid,
  isGuest = false,
  itemsLoaded,
  listsLoaded,
  shoppingItemsLoaded,
  items,
  shoppingItems,
  ensureTargetShoppingListId,
  onAutoAdded,
}: UseAutoShoppingSyncParams): void {
  const inFlightKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    inFlightKeysRef.current.clear();
  }, [uid]);

  useEffect(() => {
    if (!uid || !itemsLoaded || !listsLoaded || !shoppingItemsLoaded) return;

    const syncedKeys = readSyncedKeys(uid);
    const existingListNames = new Set(
      shoppingItems
        .filter((s) => !s.isPurchased)
        .map((s) => s.name.trim().toLowerCase()),
    );

    const candidates: { key: string; item: InventoryItem }[] = [];

    for (const item of items) {
      let syncKey: string | null = null;
      if (item.status === 'active' && getDaysRemaining(item.expiryDate) < 0) {
        syncKey = `exp_${item.id}_${item.expiryDate}`;
      } else if (item.status === 'consumed') {
        syncKey = `con_${item.id}`;
      }

      if (!syncKey) continue;
      if (syncedKeys.has(syncKey) || inFlightKeysRef.current.has(syncKey)) continue;

      const normalizedName = item.name.trim().toLowerCase();
      if (existingListNames.has(normalizedName)) {
        // Already on the shopping list; record as synced so it won't re-trigger
        syncedKeys.add(syncKey);
        writeSyncedKeys(uid, syncedKeys);
        continue;
      }

      existingListNames.add(normalizedName);
      inFlightKeysRef.current.add(syncKey);
      candidates.push({ key: syncKey, item });
    }

    if (candidates.length === 0) return;

    let cancelled = false;
    const batch = candidates.slice(0, 10);

    void (async () => {
      try {
        const listId = await ensureTargetShoppingListId();
        let addedCount = 0;
        let firstName = '';

        for (const { key, item } of batch) {
          if (cancelled) return;
          try {
            const payload = {
              name: item.name,
              category: item.category,
              quantity: item.quantity,
              unit: item.unit,
            };
            if (isGuest) {
              addGuestShoppingListItem(listId, payload);
            } else {
              await addShoppingListItem(uid, listId, payload);
            }
            syncedKeys.add(key);
            writeSyncedKeys(uid, syncedKeys);
            if (!firstName) firstName = item.name;
            addedCount += 1;
          } catch (err) {
            inFlightKeysRef.current.delete(key);
            console.error('Could not auto-add item to shopping list:', err);
          }
        }

        if (!cancelled && addedCount > 0) {
          onAutoAdded(addedCount, firstName);
        }
      } catch (err) {
        for (const { key } of batch) {
          inFlightKeysRef.current.delete(key);
        }
        console.error('Could not initialize target shopping list for auto-restock:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    uid,
    isGuest,
    itemsLoaded,
    listsLoaded,
    shoppingItemsLoaded,
    items,
    shoppingItems,
    ensureTargetShoppingListId,
    onAutoAdded,
  ]);
}
