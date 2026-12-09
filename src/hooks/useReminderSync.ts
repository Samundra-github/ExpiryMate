import { useEffect, useRef } from 'react';
import {
  buildNotificationDocId,
  createNotificationRecord,
} from '../services/firestoreService';
import { createGuestNotificationRecord } from '../services/guestStorageService';
import { InventoryItem, NotificationRecord, UserPreferences } from '../types';
import { addDaysToDateString, getDaysRemaining } from '../utils/expiry';

interface UseReminderSyncParams {
  uid: string | null;
  isGuest?: boolean;
  enabled: boolean;
  itemsLoaded: boolean;
  notificationsLoaded: boolean;
  items: InventoryItem[];
  notifications: NotificationRecord[];
  preferences: UserPreferences | null;
}

/**
 * Evaluates active inventory items against the user's configured reminder thresholds
 * (7d, 3d, 1d, on expiry date), persists missing in-app reminder records in Firestore
 * or guest local storage using deterministic IDs (preventing duplicates), and optionally
 * triggers real browser notifications when permission is granted.
 */
export function useReminderSync({
  uid,
  isGuest = false,
  enabled,
  itemsLoaded,
  notificationsLoaded,
  items,
  notifications,
  preferences,
}: UseReminderSyncParams): void {
  const attemptedRef = useRef<Set<string>>(new Set());

  // Reset cache when user changes
  useEffect(() => {
    attemptedRef.current.clear();
  }, [uid]);

  useEffect(() => {
    if (!uid || !enabled || !itemsLoaded || !notificationsLoaded || !preferences) {
      return;
    }

    const existingIds = new Set(notifications.map((n) => n.id));
    const pendingToCreate: {
      id: string;
      itemId: string;
      itemName: string;
      offsetDays: 0 | 1 | 3 | 7;
      message: string;
      scheduledDate: string;
    }[] = [];

    for (const item of items) {
      if (item.status !== 'active') continue;
      const days = getDaysRemaining(item.expiryDate);
      if (days < 0 || days > 7) continue;

      let matchedOffset: 0 | 1 | 3 | 7 | null = null;
      if (days === 0 && preferences.onExpiry) {
        matchedOffset = 0;
      } else if (days <= 1 && preferences.days1) {
        matchedOffset = 1;
      } else if (days <= 3 && preferences.days3) {
        matchedOffset = 3;
      } else if (days <= 7 && preferences.days7) {
        matchedOffset = 7;
      }

      if (matchedOffset === null) continue;

      const docId = buildNotificationDocId(uid, item.id, matchedOffset, item.expiryDate);
      if (existingIds.has(docId) || attemptedRef.current.has(docId)) {
        continue;
      }

      attemptedRef.current.add(docId);

      const message =
        days === 0
          ? `${item.name} expires today.`
          : days === 1
            ? `${item.name} expires tomorrow.`
            : `${item.name} expires in ${days} days.`;

      const scheduledDate = addDaysToDateString(item.expiryDate, -matchedOffset);

      pendingToCreate.push({
        id: docId,
        itemId: item.id,
        itemName: item.name,
        offsetDays: matchedOffset,
        message,
        scheduledDate,
      });
    }

    if (pendingToCreate.length === 0) return;

    // Limit burst writes to at most 8 per sync pass to stay quota-friendly
    const batch = pendingToCreate.slice(0, 8);
    let cancelled = false;

    void (async () => {
      let browserDispatched = 0;
      const canBrowserNotify =
        preferences.browserNotificationsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted';

      for (const entry of batch) {
        if (cancelled) return;
        try {
          const recordPayload = {
            id: entry.id,
            userId: uid,
            itemId: entry.itemId,
            itemName: entry.itemName,
            offsetDays: entry.offsetDays,
            message: entry.message,
            scheduledDate: entry.scheduledDate,
          };
          if (isGuest) {
            createGuestNotificationRecord(recordPayload);
          } else {
            await createNotificationRecord(recordPayload);
          }

          if (canBrowserNotify && browserDispatched < 3) {
            try {
              new Notification('ExpiryMate Reminder', { body: entry.message });
              browserDispatched += 1;
            } catch {
              // Ignore browser notification restrictions
            }
          }
        } catch (err) {
          console.error('Could not record reminder notification:', err);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, isGuest, enabled, itemsLoaded, notificationsLoaded, items, notifications, preferences]);
}
