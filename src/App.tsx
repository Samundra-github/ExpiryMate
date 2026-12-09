import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { Logo } from './components/ui/Logo';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppShell } from './components/layout/AppShell';
import { NotificationCenter } from './components/layout/NotificationCenter';
import { ItemFormModal } from './components/items/ItemFormModal';
import { ItemDetailDrawer } from './components/items/ItemDetailDrawer';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ItemsPage } from './pages/ItemsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ExpiringSoonPage } from './pages/ExpiringSoonPage';
import { ExpiredPage } from './pages/ExpiredPage';
import { ShoppingListPage } from './pages/ShoppingListPage';
import { SettingsPage } from './pages/SettingsPage';
import { useReminderSync } from './hooks/useReminderSync';
import {
  markAutoShopKeySynced,
  useAutoShoppingSync,
} from './hooks/useAutoShoppingSync';
import {
  addShoppingListItem,
  clearPurchasedShoppingItems,
  createInventoryItem,
  createShoppingList,
  deleteInventoryItem,
  deleteNotificationRecord,
  deleteShoppingListItem,
  deleteShoppingListWithItems,
  loadSamplePantry,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeNotifications,
  subscribeShoppingListItems,
  subscribeShoppingLists,
  subscribeUserItems,
  toggleShoppingListItemPurchased,
  updateInventoryItemDetails,
  updateInventoryItemExpiryDate,
  updateInventoryItemStatus,
} from './services/firestoreService';
import {
  addGuestShoppingListItem,
  clearGuestPurchasedShoppingItems,
  createGuestItem,
  createGuestShoppingList,
  deleteGuestItem,
  deleteGuestNotificationRecord,
  deleteGuestShoppingListItem,
  deleteGuestShoppingListWithItems,
  GUEST_UID,
  loadGuestSamplePantry,
  markAllGuestNotificationsRead,
  markGuestNotificationRead,
  subscribeGuestItems,
  subscribeGuestNotifications,
  subscribeGuestShoppingListItems,
  subscribeGuestShoppingLists,
  toggleGuestShoppingListItemPurchased,
  updateGuestItemDetails,
  updateGuestItemExpiryDate,
  updateGuestItemStatus,
} from './services/guestStorageService';
import { FIREBASE_CONSOLE_DB_URL, isQuotaExceededError } from './lib/firebase';
import {
  AppRoute,
  ExpiryState,
  InventoryItem,
  ItemCategory,
  ItemFormInput,
  ItemUnit,
  NotificationRecord,
  ShoppingList,
  ShoppingListItem,
  ToastMessage,
} from './types';
import { getDaysRemaining } from './utils/expiry';

type PendingConfirm =
  | { type: 'delete-item'; item: InventoryItem }
  | { type: 'delete-list'; list: ShoppingList }
  | { type: 'clear-completed'; items: ShoppingListItem[] }
  | null;

const ExpiryMateWorkspace: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    isGuest,
    profile,
    profileLoading,
    profileError,
    needsEmailVerification,
    hasPasswordProvider,
    logout,
    deleteAccount,
    saveProfileName,
    savePreferences,
  } = useAuth();

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [presetCategory, setPresetCategory] = useState<ItemCategory | 'all'>('all');
  const [presetStatus, setPresetStatus] = useState<ExpiryState | 'all'>('all');

  // Firestore synced state
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [itemsLoaded, setItemsLoaded] = useState(false);

  const [shoppingLists, setShoppingLists] = useState<ShoppingList[]>([]);
  const [listsLoaded, setListsLoaded] = useState(false);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [shoppingItems, setShoppingItems] = useState<ShoppingListItem[]>([]);
  const [shoppingItemsLoaded, setShoppingItemsLoaded] = useState(false);

  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);

  const [dataError, setDataError] = useState<string | null>(null);
  const [quotaError, setQuotaError] = useState(false);

  // Modals & drawers
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [addDefaultCategory, setAddDefaultCategory] = useState<ItemCategory | undefined>(undefined);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const defaultListCreatedRef = useRef<string | null>(null);
  const pendingDefaultListPromiseRef = useRef<Promise<string> | null>(null);

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleSyncError = useCallback((err: Error) => {
    if (isQuotaExceededError(err)) {
      setQuotaError(true);
      setDataError(
        'Your Firestore daily free-tier quota has been reached. Quota resets daily at midnight Pacific.',
      );
      return;
    }
    setDataError('Could not sync some workspace data. Please refresh if this persists.');
  }, []);

  const verifiedUid = isGuest && profile
    ? GUEST_UID
    : authReady && firebaseUser && !needsEmailVerification && profile
      ? firebaseUser.uid
      : null;

  // Subscribe to Firestore or Guest local storage once session & profile are ready
  useEffect(() => {
    if (!verifiedUid) {
      setItems([]);
      setItemsLoaded(false);
      setShoppingLists([]);
      setListsLoaded(false);
      setActiveListId(null);
      setShoppingItems([]);
      setShoppingItemsLoaded(false);
      setNotifications([]);
      setNotificationsLoaded(false);
      setDataError(null);
      setQuotaError(false);
      pendingDefaultListPromiseRef.current = null;
      return;
    }

    if (isGuest) {
      setDataError(null);
      setQuotaError(false);

      const unsubItems = subscribeGuestItems((loaded) => {
        setItems(loaded);
        setItemsLoaded(true);
      });

      const unsubLists = subscribeGuestShoppingLists((loaded) => {
        setShoppingLists(loaded);
        setListsLoaded(true);
        setActiveListId((current) => {
          if (current && loaded.some((l) => l.id === current)) return current;
          return loaded[0]?.id ?? null;
        });
      });

      const unsubListItems = subscribeGuestShoppingListItems((loaded) => {
        setShoppingItems(loaded);
        setShoppingItemsLoaded(true);
      });

      const unsubNotifs = subscribeGuestNotifications((loaded) => {
        setNotifications(loaded);
        setNotificationsLoaded(true);
      });

      return () => {
        unsubItems();
        unsubLists();
        unsubListItems();
        unsubNotifs();
      };
    }

    const unsubItems = subscribeUserItems(
      verifiedUid,
      (loaded) => {
        setItems(loaded);
        setItemsLoaded(true);
      },
      handleSyncError,
    );

    const unsubLists = subscribeShoppingLists(
      verifiedUid,
      (loaded) => {
        setShoppingLists(loaded);
        setListsLoaded(true);
        setActiveListId((current) => {
          if (current && loaded.some((l) => l.id === current)) return current;
          return loaded[0]?.id ?? null;
        });
      },
      handleSyncError,
    );

    const unsubListItems = subscribeShoppingListItems(
      verifiedUid,
      (loaded) => {
        setShoppingItems(loaded);
        setShoppingItemsLoaded(true);
      },
      handleSyncError,
    );

    const unsubNotifs = subscribeNotifications(
      verifiedUid,
      (loaded) => {
        setNotifications(loaded);
        setNotificationsLoaded(true);
      },
      handleSyncError,
    );

    return () => {
      unsubItems();
      unsubLists();
      unsubListItems();
      unsubNotifs();
    };
  }, [verifiedUid, isGuest, handleSyncError]);

  // Ensure a default shopping list exists when visiting Shopping List with 0 lists
  useEffect(() => {
    if (
      route === 'shopping' &&
      verifiedUid &&
      listsLoaded &&
      shoppingLists.length === 0 &&
      defaultListCreatedRef.current !== verifiedUid
    ) {
      defaultListCreatedRef.current = verifiedUid;
      const createPromise = isGuest
        ? Promise.resolve(createGuestShoppingList('Main Groceries'))
        : createShoppingList(verifiedUid, 'Main Groceries');
      void createPromise.then((id) => {
        setActiveListId(id);
      });
    }
  }, [route, verifiedUid, isGuest, listsLoaded, shoppingLists.length]);

  // Deduplicated reminder sync
  useReminderSync({
    uid: verifiedUid,
    isGuest,
    enabled: Boolean(verifiedUid),
    itemsLoaded,
    notificationsLoaded,
    items,
    notifications,
    preferences: profile?.preferences ?? null,
  });

  const selectedItem = useMemo(
    () => (selectedItemId ? items.find((i) => i.id === selectedItemId) ?? null : null),
    [items, selectedItemId],
  );

  // Navigation counters
  const navCounts = useMemo(() => {
    let activeItems = 0;
    let expiringSoon = 0;
    let expired = 0;

    for (const item of items) {
      if (item.status !== 'active') continue;
      activeItems += 1;
      const days = getDaysRemaining(item.expiryDate);
      if (days < 0) expired += 1;
      else if (days <= 7) expiringSoon += 1;
    }

    const shoppingRemaining = shoppingItems.filter((i) => !i.isPurchased).length;
    const unreadNotifications = notifications.filter((n) => !n.isRead).length;

    return {
      activeItems,
      expiringSoon,
      expired,
      shoppingRemaining,
      unreadNotifications,
    };
  }, [items, shoppingItems, notifications]);

  // Helper to get or create active shopping list ID when adding from Expiring/Expired/Detail
  const ensureTargetShoppingListId = useCallback(async (): Promise<string> => {
    if (!verifiedUid) throw new Error('Please sign in first.');
    if (activeListId && shoppingLists.some((l) => l.id === activeListId)) {
      return activeListId;
    }
    if (shoppingLists.length > 0) {
      return shoppingLists[0].id;
    }
    if (pendingDefaultListPromiseRef.current) {
      return pendingDefaultListPromiseRef.current;
    }
    defaultListCreatedRef.current = verifiedUid;
    const creationPromise = (
      isGuest
        ? Promise.resolve(createGuestShoppingList('Main Groceries'))
        : createShoppingList(verifiedUid, 'Main Groceries')
    )
      .then((newId) => {
        setActiveListId(newId);
        return newId;
      })
      .finally(() => {
        pendingDefaultListPromiseRef.current = null;
      });
    pendingDefaultListPromiseRef.current = creationPromise;
    return creationPromise;
  }, [verifiedUid, isGuest, activeListId, shoppingLists]);

  // Automatically add expired or already-consumed items to the shopping list (once per item)
  const handleAutoRestockToast = useCallback(
    (count: number, firstItemName: string) => {
      if (count === 1) {
        showToast('info', `Added "${firstItemName}" to your shopping list for restocking.`);
      } else {
        showToast('info', `Added ${count} expired or consumed items to your shopping list.`);
      }
    },
    [showToast],
  );

  useAutoShoppingSync({
    uid: verifiedUid,
    isGuest,
    itemsLoaded,
    listsLoaded,
    shoppingItemsLoaded,
    items,
    shoppingItems,
    ensureTargetShoppingListId,
    onAutoAdded: handleAutoRestockToast,
  });

  // Item Handlers
  const handleOpenAddItem = useCallback((defaultCat?: ItemCategory) => {
    setEditingItem(null);
    setAddDefaultCategory(defaultCat);
    setItemModalOpen(true);
  }, []);

  const handleOpenEditItem = useCallback((item: InventoryItem) => {
    setEditingItem(item);
    setAddDefaultCategory(undefined);
    setItemModalOpen(true);
  }, []);

  const handleSaveItem = useCallback(
    async (input: ItemFormInput, editingId?: string) => {
      if (!verifiedUid) return;
      if (editingId) {
        if (isGuest) {
          updateGuestItemDetails(editingId, input);
        } else {
          await updateInventoryItemDetails(editingId, input);
        }
        showToast('success', `Updated "${input.name}".`);
      } else {
        if (isGuest) {
          createGuestItem(input);
        } else {
          await createInventoryItem(verifiedUid, input);
        }
        showToast('success', `Added "${input.name}" to your inventory.`);
      }
    },
    [verifiedUid, isGuest, showToast],
  );

  const handleMarkConsumed = useCallback(
    async (item: InventoryItem) => {
      if (!verifiedUid) return;
      // Record sync key before status update so the background auto-sync hook doesn't double-add
      markAutoShopKeySynced(verifiedUid, `con_${item.id}`);
      if (isGuest) {
        updateGuestItemStatus(item.id, 'consumed');
      } else {
        await updateInventoryItemStatus(item.id, 'consumed');
      }

      const alreadyOnList = shoppingItems.some(
        (s) => !s.isPurchased && s.name.trim().toLowerCase() === item.name.trim().toLowerCase(),
      );

      if (alreadyOnList) {
        showToast('success', `Marked "${item.name}" as consumed (already on your shopping list).`);
        return;
      }

      try {
        const listId = await ensureTargetShoppingListId();
        if (isGuest) {
          addGuestShoppingListItem(listId, {
            name: item.name,
            category: item.category,
            quantity: item.quantity,
            unit: item.unit,
          });
        } else {
          await addShoppingListItem(verifiedUid, listId, {
            name: item.name,
            category: item.category,
            quantity: item.quantity,
            unit: item.unit,
          });
        }
        showToast('success', `Marked "${item.name}" as consumed and added it to your shopping list.`);
      } catch {
        showToast('success', `Marked "${item.name}" as consumed.`);
      }
    },
    [verifiedUid, isGuest, shoppingItems, ensureTargetShoppingListId, showToast],
  );

  const handleMarkDiscarded = useCallback(
    async (item: InventoryItem) => {
      if (isGuest) {
        updateGuestItemStatus(item.id, 'discarded');
      } else {
        await updateInventoryItemStatus(item.id, 'discarded');
      }
      showToast('info', `Marked "${item.name}" as discarded.`);
    },
    [isGuest, showToast],
  );

  const handleUpdateExpiry = useCallback(
    async (item: InventoryItem, newDate: string) => {
      if (isGuest) {
        updateGuestItemExpiryDate(item.id, newDate, item.status);
      } else {
        await updateInventoryItemExpiryDate(item.id, newDate, item.status);
      }
      showToast(
        'success',
        item.status === 'discarded'
          ? `Restored "${item.name}" with a new expiry date.`
          : `Updated expiry date for "${item.name}".`,
      );
    },
    [isGuest, showToast],
  );

  const handleAddInventoryItemToShoppingList = useCallback(
    async (item: InventoryItem) => {
      if (!verifiedUid) return;
      const listId = await ensureTargetShoppingListId();
      if (isGuest) {
        addGuestShoppingListItem(listId, {
          name: item.name,
          category: item.category,
          quantity: item.quantity,
          unit: item.unit,
        });
      } else {
        await addShoppingListItem(verifiedUid, listId, {
          name: item.name,
          category: item.category,
          quantity: item.quantity,
          unit: item.unit,
        });
      }
      showToast('success', `Added "${item.name}" to your shopping list.`);
    },
    [verifiedUid, isGuest, ensureTargetShoppingListId, showToast],
  );

  const handleLoadSamplePantry = useCallback(async () => {
    if (!verifiedUid || !profile) return;
    setLoadingSample(true);
    try {
      if (isGuest) {
        loadGuestSamplePantry();
      } else {
        await loadSamplePantry(verifiedUid, profile.preferences);
      }
      await savePreferences({ ...profile.preferences, hasLoadedSample: true });
      showToast('success', 'Loaded 8 sample pantry items.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not load sample pantry items.',
      );
    } finally {
      setLoadingSample(false);
    }
  }, [verifiedUid, isGuest, profile, savePreferences, showToast]);

  // Confirmation Executor
  const handleConfirmAction = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      if (pendingConfirm.type === 'delete-item') {
        if (isGuest) {
          deleteGuestItem(pendingConfirm.item.id);
        } else {
          await deleteInventoryItem(pendingConfirm.item.id);
        }
        if (selectedItemId === pendingConfirm.item.id) {
          setSelectedItemId(null);
        }
        showToast('info', `Deleted "${pendingConfirm.item.name}".`);
      } else if (pendingConfirm.type === 'delete-list') {
        if (isGuest) {
          deleteGuestShoppingListWithItems(pendingConfirm.list.id);
        } else {
          const itemsInList = shoppingItems.filter((i) => i.listId === pendingConfirm.list.id);
          await deleteShoppingListWithItems(pendingConfirm.list.id, itemsInList);
        }
        showToast('info', `Deleted list "${pendingConfirm.list.name}".`);
      } else if (pendingConfirm.type === 'clear-completed') {
        if (isGuest) {
          clearGuestPurchasedShoppingItems(new Set(pendingConfirm.items.map((i) => i.id)));
        } else {
          await clearPurchasedShoppingItems(pendingConfirm.items);
        }
        showToast(
          'success',
          `Cleared ${pendingConfirm.items.length} purchased item${
            pendingConfirm.items.length === 1 ? '' : 's'
          }.`,
        );
      }
      setPendingConfirm(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Action could not be completed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  // Auth loading gate
  if (!authReady || (!isGuest && firebaseUser && !needsEmailVerification && profileLoading && !profile)) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex flex-col items-center justify-center p-6 gap-4">
        <Logo size="lg" />
        <p className="text-sm text-[#6E7B73]">Loading your workspace...</p>
      </div>
    );
  }

  // Unauthenticated or awaiting email verification
  if (!isGuest && (!firebaseUser || needsEmailVerification)) {
    return <AuthPage />;
  }

  // Profile initialization error state
  if (profileError && !profile) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E3E8E5] rounded-2xl p-6">
          <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mb-4">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="text-base font-semibold text-[#181D1A] mb-2">
            Could not load your account profile
          </h1>
          <p className="text-sm text-[#4B5650] mb-5">{profileError}</p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Retry
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2 rounded-xl border border-[#E3E8E5] text-sm font-medium text-[#4B5650] hover:bg-[#F2F5F3] cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const aiEnabled = profile?.preferences.aiFeaturesEnabled ?? true;

  return (
    <>
      <AppShell
        route={route}
        profile={profile}
        counts={navCounts}
        onNavigate={(nextRoute) => {
          setRoute(nextRoute);
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
        onOpenAddItem={() => handleOpenAddItem()}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onLogout={() => void logout()}
      >
        {dataError && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-3 p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p>{dataError}</p>
                {quotaError && (
                  <a
                    href={FIREBASE_CONSOLE_DB_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-medium mt-1 inline-block"
                  >
                    View Firestore database quota in Firebase Console
                  </a>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDataError(null)}
              className="text-xs font-medium underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {route === 'dashboard' && (
          <DashboardPage
            userName={profile?.name || 'there'}
            items={items}
            loading={!itemsLoaded}
            canLoadSample={!profile?.preferences.hasLoadedSample}
            loadingSample={loadingSample}
            onLoadSample={handleLoadSamplePantry}
            onOpenAddItem={() => handleOpenAddItem()}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onNavigate={(nextRoute, statusFilter) => {
              if (nextRoute === 'items') {
                setPresetCategory('all');
                setPresetStatus(statusFilter ?? 'all');
              }
              setRoute(nextRoute);
            }}
          />
        )}

        {route === 'items' && (
          <ItemsPage
            items={items}
            loading={!itemsLoaded}
            initialCategoryFilter={presetCategory}
            initialStatusFilter={presetStatus}
            onClearExternalFilters={() => {
              setPresetCategory('all');
              setPresetStatus('all');
            }}
            onOpenAddItem={(cat) => handleOpenAddItem(cat)}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onEditItem={handleOpenEditItem}
            onDeleteItem={(item) => setPendingConfirm({ type: 'delete-item', item })}
          />
        )}

        {route === 'categories' && (
          <CategoriesPage
            items={items}
            onOpenCategory={(category) => {
              setPresetCategory(category);
              setPresetStatus('all');
              setRoute('items');
            }}
            onAddItemInCategory={(category) => handleOpenAddItem(category)}
          />
        )}

        {route === 'expiring' && (
          <ExpiringSoonPage
            items={items}
            loading={!itemsLoaded}
            aiEnabled={aiEnabled}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onMarkConsumed={handleMarkConsumed}
            onMarkDiscarded={handleMarkDiscarded}
            onUpdateExpiry={handleUpdateExpiry}
            onAddToShoppingList={handleAddInventoryItemToShoppingList}
          />
        )}

        {route === 'expired' && (
          <ExpiredPage
            items={items}
            loading={!itemsLoaded}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onMarkDiscarded={handleMarkDiscarded}
            onRestoreWithDate={handleUpdateExpiry}
            onAddToShoppingList={handleAddInventoryItemToShoppingList}
            onRequestDelete={(item) => setPendingConfirm({ type: 'delete-item', item })}
          />
        )}

        {route === 'shopping' && (
          <ShoppingListPage
            lists={shoppingLists}
            listItems={shoppingItems}
            inventoryItems={items}
            activeListId={activeListId}
            loading={!listsLoaded}
            aiEnabled={aiEnabled}
            onSelectList={setActiveListId}
            onCreateList={async (name) => {
              if (!verifiedUid) return;
              const id = isGuest
                ? createGuestShoppingList(name)
                : await createShoppingList(verifiedUid, name);
              setActiveListId(id);
              showToast('success', `Created list "${name}".`);
            }}
            onRequestDeleteList={(list) => setPendingConfirm({ type: 'delete-list', list })}
            onAddItem={async (
              listId: string,
              payload: { name: string; category: ItemCategory; quantity: number; unit: ItemUnit },
            ) => {
              if (!verifiedUid) return;
              if (isGuest) {
                addGuestShoppingListItem(listId, payload);
              } else {
                await addShoppingListItem(verifiedUid, listId, payload);
              }
              showToast('success', `Added "${payload.name}" to shopping list.`);
            }}
            onTogglePurchased={async (item) => {
              if (isGuest) {
                toggleGuestShoppingListItemPurchased(item.id, !item.isPurchased);
              } else {
                await toggleShoppingListItemPurchased(item.id, !item.isPurchased);
              }
            }}
            onRemoveItem={async (itemId) => {
              if (isGuest) {
                deleteGuestShoppingListItem(itemId);
              } else {
                await deleteShoppingListItem(itemId);
              }
            }}
            onRequestClearCompleted={(completed) =>
              setPendingConfirm({ type: 'clear-completed', items: completed })
            }
          />
        )}

        {route === 'settings' && (
          <SettingsPage
            profile={profile}
            isGuest={isGuest}
            hasPasswordProvider={hasPasswordProvider}
            onSaveProfileName={saveProfileName}
            onSavePreferences={savePreferences}
            onNavigate={(nextRoute) => setRoute(nextRoute)}
            onLogout={logout}
            onDeleteAccount={deleteAccount}
            onShowToast={showToast}
          />
        )}
      </AppShell>

      {/* Modals & Slide-Over Drawers */}
      <ItemFormModal
        open={itemModalOpen}
        editingItem={editingItem}
        defaultCategory={addDefaultCategory}
        aiEnabled={aiEnabled}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
          setAddDefaultCategory(undefined);
        }}
        onSave={handleSaveItem}
      />

      <ItemDetailDrawer
        item={selectedItem}
        onClose={() => setSelectedItemId(null)}
        onEdit={handleOpenEditItem}
        onDelete={(item) => setPendingConfirm({ type: 'delete-item', item })}
        onMarkConsumed={handleMarkConsumed}
        onMarkDiscarded={handleMarkDiscarded}
        onUpdateExpiry={handleUpdateExpiry}
        onAddToShoppingList={handleAddInventoryItemToShoppingList}
      />

      <NotificationCenter
        open={notificationsOpen}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={async (id) => {
          if (isGuest) {
            markGuestNotificationRead(id);
          } else {
            await markNotificationRead(id);
          }
        }}
        onMarkAllRead={async () => {
          if (isGuest) {
            markAllGuestNotificationsRead();
          } else {
            const unread = notifications.filter((n) => !n.isRead);
            await markAllNotificationsRead(unread);
          }
          showToast('success', 'Marked all reminders as read.');
        }}
        onDelete={async (id) => {
          if (isGuest) {
            deleteGuestNotificationRecord(id);
          } else {
            await deleteNotificationRecord(id);
          }
        }}
        onNavigate={(nextRoute) => setRoute(nextRoute)}
      />

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.type === 'delete-item'
            ? `Delete "${pendingConfirm.item.name}"?`
            : pendingConfirm?.type === 'delete-list'
              ? `Delete "${pendingConfirm.list.name}"?`
              : 'Clear completed items?'
        }
        description={
          pendingConfirm?.type === 'delete-item'
            ? 'This will permanently remove this item from your inventory. This action cannot be undone.'
            : pendingConfirm?.type === 'delete-list'
              ? 'This will permanently delete this shopping list and all items inside it.'
              : `This will permanently remove ${pendingConfirm?.items.length ?? 0} purchased item${
                  (pendingConfirm?.items.length ?? 0) === 1 ? '' : 's'
                } from your shopping list.`
        }
        confirmLabel={
          pendingConfirm?.type === 'clear-completed' ? 'Clear Completed' : 'Delete Permanently'
        }
        busy={confirmBusy}
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => setPendingConfirm(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ExpiryMateWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
