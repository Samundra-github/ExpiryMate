import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Check,
  ShoppingCart,
  Wand2,
  Loader2,
  AlertCircle,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  CATEGORIES,
  InventoryItem,
  ItemCategory,
  ItemUnit,
  RestockSuggestion,
  ShoppingList,
  ShoppingListItem,
  UNITS,
  VALIDATION_LIMITS,
} from '../types';
import { getDaysRemaining } from '../utils/expiry';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { fetchRestockSuggestions } from '../services/aiService';

interface ShoppingListPageProps {
  lists: ShoppingList[];
  listItems: ShoppingListItem[];
  inventoryItems: InventoryItem[];
  activeListId: string | null;
  loading: boolean;
  aiEnabled: boolean;
  onSelectList: (listId: string) => void;
  onCreateList: (name: string) => Promise<void>;
  onRequestDeleteList: (list: ShoppingList) => void;
  onAddItem: (
    listId: string,
    payload: { name: string; category: ItemCategory; quantity: number; unit: ItemUnit },
  ) => Promise<void>;
  onTogglePurchased: (item: ShoppingListItem) => Promise<void>;
  onRemoveItem: (itemId: string) => Promise<void>;
  onRequestClearCompleted: (completedItems: ShoppingListItem[]) => void;
}

export const ShoppingListPage: React.FC<ShoppingListPageProps> = ({
  lists,
  listItems,
  inventoryItems,
  activeListId,
  loading,
  aiEnabled,
  onSelectList,
  onCreateList,
  onRequestDeleteList,
  onAddItem,
  onTogglePurchased,
  onRemoveItem,
  onRequestClearCompleted,
}) => {
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<ItemCategory>('Pantry');
  const [newItemQty, setNewItemQty] = useState('1');
  const [newItemUnit, setNewItemUnit] = useState<ItemUnit>('pcs');
  const [formError, setFormError] = useState<string | null>(null);
  const [addingItem, setAddingItem] = useState(false);

  const [showNewListInput, setShowNewListInput] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [creatingList, setCreatingList] = useState(false);

  const [aiSuggestions, setAiSuggestions] = useState<RestockSuggestion[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const currentList = useMemo(
    () => lists.find((l) => l.id === activeListId) ?? lists[0] ?? null,
    [lists, activeListId],
  );

  const currentItems = useMemo(
    () =>
      currentList
        ? listItems.filter((item) => item.listId === currentList.id)
        : [],
    [listItems, currentList],
  );

  const groupedByCategory = useMemo(() => {
    const map = new Map<ItemCategory, ShoppingListItem[]>();
    for (const item of currentItems) {
      const existing = map.get(item.category) ?? [];
      existing.push(item);
      map.set(item.category, existing);
    }
    return CATEGORIES.filter((cat) => map.has(cat)).map((cat) => ({
      category: cat,
      items: (map.get(cat) ?? []).sort((a, b) => Number(a.isPurchased) - Number(b.isPurchased)),
    }));
  }, [currentItems]);

  const completedItems = useMemo(
    () => currentItems.filter((i) => i.isPurchased),
    [currentItems],
  );

  // Recently expired, consumed, or discarded inventory items not already on the active shopping list
  const quickRestockCandidates = useMemo(() => {
    const existingNames = new Set(currentItems.map((i) => i.name.toLowerCase()));
    return inventoryItems
      .filter((item) => {
        if (existingNames.has(item.name.toLowerCase())) return false;
        if (item.status === 'consumed' || item.status === 'discarded') return true;
        return item.status === 'active' && getDaysRemaining(item.expiryDate) < 0;
      })
      .slice(0, 6);
  }, [inventoryItems, currentItems]);

  const handleAddManualItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!currentList) {
      setFormError('Please create a shopping list first.');
      return;
    }
    const cleanName = newItemName.trim();
    if (!cleanName) {
      setFormError('Enter an item name to add.');
      return;
    }
    const qty = Number(newItemQty);
    if (!Number.isFinite(qty) || qty <= 0 || qty > VALIDATION_LIMITS.ITEM_QTY_MAX) {
      setFormError('Enter a valid positive quantity.');
      return;
    }

    setAddingItem(true);
    try {
      await onAddItem(currentList.id, {
        name: cleanName,
        category: newItemCategory,
        quantity: qty,
        unit: newItemUnit,
      });
      setNewItemName('');
      setNewItemQty('1');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add item.');
    } finally {
      setAddingItem(false);
    }
  };

  const handleCreateNewList = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newListName.trim();
    if (!clean) return;
    setCreatingList(true);
    try {
      await onCreateList(clean);
      setNewListName('');
      setShowNewListInput(false);
    } finally {
      setCreatingList(false);
    }
  };

  const handleFetchAiRestock = async () => {
    const historyNames = inventoryItems
      .filter(
        (i) =>
          i.status === 'consumed' ||
          i.status === 'discarded' ||
          (i.status === 'active' && getDaysRemaining(i.expiryDate) <= 2),
      )
      .map((i) => i.name);

    if (historyNames.length === 0) {
      setAiError('Consume, discard, or let items approach expiry first to get tailored restock ideas.');
      return;
    }

    setAiLoading(true);
    setAiError(null);
    try {
      const results = await fetchRestockSuggestions(
        historyNames,
        currentItems.map((i) => i.name),
      );
      setAiSuggestions(results);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not fetch restock suggestions.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#181D1A]">Shopping List</h2>
          <p className="text-sm text-[#6E7B73] mt-0.5 tabular-nums">
            {currentItems.length - completedItems.length} remaining · {completedItems.length}{' '}
            purchased
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {aiEnabled && (
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void handleFetchAiRestock()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C5E2D3] bg-[#EDF6F1] text-xs font-semibold text-[#1F5B41] hover:bg-[#DFF0E7] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              AI Restock Ideas
            </button>
          )}

          {completedItems.length > 0 && (
            <button
              type="button"
              onClick={() => onRequestClearCompleted(completedItems)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E3E8E5] bg-white text-xs font-medium text-[#4B5650] hover:text-[#DC2626] hover:border-[#FECACA] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Completed ({completedItems.length})
            </button>
          )}
        </div>
      </div>

      {/* Shopping Lists Selector Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {lists.map((list) => {
          const isSelected = currentList?.id === list.id;
          return (
            <div key={list.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => onSelectList(list.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#181D1A] text-white'
                    : 'bg-white border border-[#E3E8E5] text-[#4B5650] hover:bg-[#F2F5F3]'
                }`}
              >
                {list.name}
              </button>
              {isSelected && lists.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRequestDeleteList(list)}
                  title={`Delete ${list.name}`}
                  aria-label={`Delete list ${list.name}`}
                  className="ml-1 w-7 h-7 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}

        {showNewListInput ? (
          <form onSubmit={handleCreateNewList} className="inline-flex items-center gap-1.5">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              maxLength={VALIDATION_LIMITS.SHOPPING_LIST_NAME_MAX}
              placeholder="List name..."
              autoFocus
              className="px-3 py-1.5 text-xs rounded-lg border border-[#CFD7D2] bg-white text-[#181D1A]"
            />
            <button
              type="submit"
              disabled={creatingList || !newListName.trim()}
              className="px-3 py-1.5 rounded-lg bg-[#2E7D5B] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setShowNewListInput(false);
                setNewListName('');
              }}
              className="p-1.5 rounded-lg text-[#6E7B73] hover:bg-[#EEF2F0] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowNewListInput(true)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-dashed border-[#CFD7D2] text-xs font-medium text-[#4B5650] hover:border-[#2E7D5B] hover:text-[#2E7D5B] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New List
          </button>
        )}
      </div>

      {/* Add Item Form */}
      <section className="bg-white border border-[#E3E8E5] rounded-2xl p-4 sm:p-5">
        <form onSubmit={handleAddManualItem} className="grid grid-cols-1 sm:grid-cols-12 gap-3" noValidate>
          <div className="sm:col-span-5">
            <label htmlFor="shop-item-name" className="sr-only">
              Product name
            </label>
            <input
              id="shop-item-name"
              type="text"
              maxLength={VALIDATION_LIMITS.ITEM_NAME_MAX}
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="Add an item (e.g., Almond Milk, Paper Towels)..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-[#F8FAF9] focus:bg-white text-[#181D1A] placeholder:text-[#9AA69F] focus:border-[#2E7D5B]"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="shop-item-cat" className="sr-only">
              Category
            </label>
            <select
              id="shop-item-cat"
              value={newItemCategory}
              onChange={(e) => setNewItemCategory(e.target.value as ItemCategory)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:col-span-2 gap-2">
            <input
              type="number"
              step="any"
              min="0.01"
              max={VALIDATION_LIMITS.ITEM_QTY_MAX}
              value={newItemQty}
              onChange={(e) => setNewItemQty(e.target.value)}
              aria-label="Quantity"
              className="w-full px-2.5 py-2.5 text-sm font-mono tabular-nums rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A]"
            />
            <select
              value={newItemUnit}
              onChange={(e) => setNewItemUnit(e.target.value as ItemUnit)}
              aria-label="Unit"
              className="w-full px-2 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A]"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={addingItem || !currentList}
              className="w-full h-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </form>

        {formError && (
          <p className="text-xs text-[#DC2626] mt-2 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            {formError}
          </p>
        )}
      </section>

      {/* AI Restock Suggestions Panel */}
      {aiEnabled && (aiError || aiSuggestions.length > 0) && (
        <section className="bg-white border border-[#C5E2D3] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#181D1A]">Suggested Replacements</h3>
              <p className="text-xs text-[#6E7B73]">
                Based on items you recently consumed, discarded, or expired
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAiSuggestions([]);
                setAiError(null);
              }}
              aria-label="Dismiss AI suggestions"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6E7B73] hover:bg-[#F2F5F3] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {aiError && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3">
              {aiError}
            </p>
          )}

          {aiSuggestions.length > 0 && currentList && (
            <div className="divide-y divide-[#F1F4F2]">
              {aiSuggestions.map((s, idx) => (
                <div
                  key={`${s.name}-${idx}`}
                  className="py-2.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#181D1A] truncate">
                      {s.name}{' '}
                      <span className="text-xs font-normal text-[#6E7B73]">
                        · {s.category} · {s.quantity} {s.unit}
                      </span>
                    </p>
                    {s.reason && <p className="text-xs text-[#6E7B73] mt-0.5">{s.reason}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onAddItem(currentList.id, {
                        name: s.name,
                        category: s.category,
                        quantity: s.quantity,
                        unit: (UNITS as readonly string[]).includes(s.unit) ? s.unit : 'pcs',
                      });
                      setAiSuggestions((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EDF6F1] text-[#1F5B41] hover:bg-[#DFF0E7] text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quick Restock from Consumed / Expired Items */}
      {quickRestockCandidates.length > 0 && currentList && (
        <section className="bg-white border border-[#E3E8E5] rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-[#4B5650] flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-[#2E7D5B]" />
              Quick restock from expired or consumed items
            </h3>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {quickRestockCandidates.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  void onAddItem(currentList.id, {
                    name: item.name,
                    category: item.category,
                    quantity: item.quantity,
                    unit: item.unit,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3E8E5] bg-[#F8FAF9] hover:border-[#2E7D5B] hover:bg-[#EDF6F1] text-xs font-medium text-[#181D1A] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3 text-[#2E7D5B]" />
                {item.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Category-Grouped Checklist */}
      {loading ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl p-6 space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 bg-[#EEF2F0] rounded-xl" />
          ))}
        </div>
      ) : groupedByCategory.length === 0 ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#F2F5F3] text-[#6E7B73] flex items-center justify-center mx-auto mb-3">
            <ShoppingCart className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-[#181D1A]">This shopping list is empty</h3>
          <p className="text-sm text-[#6E7B73] mt-1">
            Add groceries above or send expiring and expired items straight here for restocking.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByCategory.map(({ category, items: catItems }) => (
            <section
              key={category}
              className="bg-white border border-[#E3E8E5] rounded-2xl overflow-hidden"
            >
              <div className="px-5 py-3 border-b border-[#F1F4F2] bg-[#F8FAF9]/60 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <CategoryIcon category={category} size="sm" />
                  <h3 className="text-sm font-semibold text-[#181D1A]">{category}</h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#6E7B73]">
                  {catItems.length}
                </span>
              </div>

              <div className="divide-y divide-[#F1F4F2]">
                {catItems.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-[#F8FAF9] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => void onTogglePurchased(item)}
                      className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          item.isPurchased
                            ? 'bg-[#2E7D5B] border-[#2E7D5B] text-white'
                            : 'border-[#CFD7D2] bg-white'
                        }`}
                      >
                        {item.isPurchased && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          item.isPurchased
                            ? 'line-through text-[#6E7B73]'
                            : 'text-[#181D1A] font-medium'
                        }`}
                      >
                        {item.name}
                      </span>
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-[#6E7B73]">
                        {item.quantity} {item.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onRemoveItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
