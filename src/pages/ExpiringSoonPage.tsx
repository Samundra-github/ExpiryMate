import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Ban,
  Calendar,
  ShoppingCart,
  ChefHat,
  Loader2,
  AlertCircle,
  Clock,
  Check,
  X,
} from 'lucide-react';
import {
  ExpiringTier,
  FOOD_CATEGORIES,
  InventoryItem,
  MealSuggestion,
} from '../types';
import {
  formatDaysRemainingLabel,
  formatDisplayDate,
  getDaysRemaining,
  getExpiringTier,
  isValidCalendarDate,
} from '../utils/expiry';
import { ItemThumbnail } from '../components/ui/CategoryIcon';
import { fetchMealIdeas } from '../services/aiService';

interface ExpiringSoonPageProps {
  items: InventoryItem[];
  loading: boolean;
  aiEnabled: boolean;
  onSelectItem: (item: InventoryItem) => void;
  onMarkConsumed: (item: InventoryItem) => Promise<void>;
  onMarkDiscarded: (item: InventoryItem) => Promise<void>;
  onUpdateExpiry: (item: InventoryItem, newDate: string) => Promise<void>;
  onAddToShoppingList: (item: InventoryItem) => Promise<void>;
}

const TIER_CONFIG: {
  id: ExpiringTier;
  title: string;
  subtitle: string;
  accentClass: string;
}[] = [
  {
    id: 'today',
    title: 'Expires Today',
    subtitle: 'Use or freeze today to prevent waste',
    accentClass: 'text-[#DC2626]',
  },
  {
    id: 'within3',
    title: 'Within 3 Days',
    subtitle: 'Prioritize in upcoming meals',
    accentClass: 'text-[#D97706]',
  },
  {
    id: 'within7',
    title: 'Within 7 Days',
    subtitle: 'Plan around these items this week',
    accentClass: 'text-[#B45309]',
  },
  {
    id: 'within30',
    title: 'Within 30 Days',
    subtitle: 'Coming up this month',
    accentClass: 'text-[#2E7D5B]',
  },
];

export const ExpiringSoonPage: React.FC<ExpiringSoonPageProps> = ({
  items,
  loading,
  aiEnabled,
  onSelectItem,
  onMarkConsumed,
  onMarkDiscarded,
  onUpdateExpiry,
  onAddToShoppingList,
}) => {
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [draftDate, setDraftDate] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [recipes, setRecipes] = useState<MealSuggestion[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const tieredItems = useMemo(() => {
    const groups: Record<ExpiringTier, InventoryItem[]> = {
      today: [],
      within3: [],
      within7: [],
      within30: [],
    };

    const active = items.filter((i) => i.status === 'active');
    for (const item of active) {
      const tier = getExpiringTier(item.expiryDate);
      if (tier) {
        groups[tier].push(item);
      }
    }

    (Object.keys(groups) as ExpiringTier[]).forEach((k) => {
      groups[k].sort((a, b) => getDaysRemaining(a.expiryDate) - getDaysRemaining(b.expiryDate));
    });

    return groups;
  }, [items]);

  const totalExpiring30 =
    tieredItems.today.length +
    tieredItems.within3.length +
    tieredItems.within7.length +
    tieredItems.within30.length;

  const expiringFoodItems = useMemo(() => {
    const soonFoods = [
      ...tieredItems.today,
      ...tieredItems.within3,
      ...tieredItems.within7,
    ].filter((item) => FOOD_CATEGORIES.includes(item.category));

    if (soonFoods.length > 0) return soonFoods;
    return tieredItems.within30.filter((item) => FOOD_CATEGORIES.includes(item.category));
  }, [tieredItems]);

  const handleGenerateMeals = async () => {
    if (expiringFoodItems.length === 0) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await fetchMealIdeas(expiringFoodItems.map((i) => i.name));
      setRecipes(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not fetch meal ideas right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const saveInlineDate = async (item: InventoryItem) => {
    if (!isValidCalendarDate(draftDate)) return;
    setBusyId(item.id);
    try {
      await onUpdateExpiry(item, draftDate);
      setEditingDateId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#181D1A]">Expiring Soon</h2>
          <p className="text-sm text-[#6E7B73] mt-0.5 tabular-nums">
            {totalExpiring30} active item{totalExpiring30 === 1 ? '' : 's'} expiring within the next
            30 days
          </p>
        </div>

        {aiEnabled && expiringFoodItems.length > 0 && (
          <button
            type="button"
            disabled={aiLoading}
            onClick={() => void handleGenerateMeals()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#C5E2D3] bg-[#EDF6F1] text-sm font-medium text-[#1F5B41] hover:bg-[#DFF0E7] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {aiLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ChefHat className="w-4 h-4" />
            )}
            {recipes.length > 0 ? 'Refresh Meal Ideas' : 'Suggest Meal Ideas'}
          </button>
        )}
      </div>

      {/* Optional AI Food Suggestions Panel */}
      {aiEnabled && (aiError || recipes.length > 0) && (
        <section className="bg-white border border-[#C5E2D3] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#181D1A]">
                Meal Ideas for Expiring Ingredients
              </h3>
              <p className="text-xs text-[#6E7B73] mt-0.5">
                Based on: {expiringFoodItems.slice(0, 6).map((i) => i.name).join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setRecipes([]);
                setAiError(null);
              }}
              aria-label="Close meal suggestions"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6E7B73] hover:bg-[#F2F5F3] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {aiError && (
            <div className="flex items-start gap-2 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {recipes.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recipes.map((recipe, idx) => (
                <div
                  key={`${recipe.title}-${idx}`}
                  className="bg-[#F8FAF9] border border-[#E3E8E5] rounded-xl p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2 mb-1.5">
                      <h4 className="text-sm font-semibold text-[#181D1A]">{recipe.title}</h4>
                      <span className="text-[11px] font-mono tabular-nums text-[#6E7B73] shrink-0">
                        {recipe.prepTime}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B5650] leading-relaxed mb-3">{recipe.summary}</p>
                  </div>
                  <div className="pt-2.5 border-t border-[#E3E8E5] text-[11px] text-[#6E7B73] space-y-1">
                    <p>
                      <span className="font-medium text-[#2E7D5B]">Uses:</span>{' '}
                      {recipe.usesItems.join(', ')}
                    </p>
                    {recipe.extraStaples.length > 0 && (
                      <p>
                        <span className="font-medium text-[#4B5650]">Staples:</span>{' '}
                        {recipe.extraStaples.join(', ')}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Loading / Empty / Tiered Lists */}
      {loading ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl divide-y divide-[#F1F4F2]">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="px-6 py-4 flex items-center gap-4 animate-pulse">
              <div className="w-11 h-11 rounded-xl bg-[#EEF2F0]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-40 bg-[#EEF2F0] rounded" />
                <div className="h-3 w-52 bg-[#EEF2F0] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : totalExpiring30 === 0 ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#EDF6F1] text-[#2E7D5B] flex items-center justify-center mx-auto mb-3">
            <Clock className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-[#181D1A]">All clear for the next 30 days</h3>
          <p className="text-sm text-[#6E7B73] mt-1">
            You have no active items approaching expiry within the next month.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {TIER_CONFIG.map((tier) => {
            const group = tieredItems[tier.id];
            if (group.length === 0) return null;

            return (
              <section
                key={tier.id}
                className="bg-white border border-[#E3E8E5] rounded-2xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[#F1F4F2] flex items-center justify-between gap-4 bg-[#F8FAF9]/60">
                  <div>
                    <h3 className={`text-sm font-semibold ${tier.accentClass}`}>{tier.title}</h3>
                    <p className="text-xs text-[#6E7B73] mt-0.5">{tier.subtitle}</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#4B5650]">
                    {group.length} item{group.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="divide-y divide-[#F1F4F2]">
                  {group.map((item) => {
                    const isEditingDate = editingDateId === item.id;
                    const isBusy = busyId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F8FAF9]/70 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectItem(item)}
                          className="flex items-center gap-3.5 min-w-0 text-left cursor-pointer"
                        >
                          <ItemThumbnail
                            imageUrl={item.imageUrl}
                            name={item.name}
                            category={item.category}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#181D1A] truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#6E7B73] mt-0.5">
                              <span>{item.category}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums">
                                {item.quantity} {item.unit}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums text-[#181D1A]">
                                {formatDisplayDate(item.expiryDate)}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span className={`font-mono tabular-nums font-medium ${tier.accentClass}`}>
                                {formatDaysRemainingLabel(item.expiryDate)}
                              </span>
                            </p>
                          </div>
                        </button>

                        {isEditingDate ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <input
                              type="date"
                              value={draftDate}
                              onChange={(e) => setDraftDate(e.target.value)}
                              aria-label={`New expiry date for ${item.name}`}
                              className="px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-[#CFD7D2] bg-white"
                            />
                            <button
                              type="button"
                              disabled={isBusy || !isValidCalendarDate(draftDate)}
                              onClick={() => void saveInlineDate(item)}
                              aria-label="Save expiry date"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2E7D5B] text-white text-xs font-medium hover:bg-[#246649] cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDateId(null)}
                              aria-label="Cancel date edit"
                              className="p-1.5 rounded-lg text-[#6E7B73] hover:bg-[#EEF2F0] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(item.id);
                                try {
                                  await onMarkConsumed(item);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EDF6F1] text-[#1F5B41] hover:bg-[#DFF0E7] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Consumed
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(item.id);
                                try {
                                  await onMarkDiscarded(item);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E3E8E5] bg-white text-[#4B5650] hover:bg-[#F2F5F3] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Discard
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingDateId(item.id);
                                setDraftDate(item.expiryDate);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E3E8E5] bg-white text-[#4B5650] hover:bg-[#F2F5F3] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              Edit date
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(item.id);
                                try {
                                  await onAddToShoppingList(item);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E3E8E5] bg-white text-[#2E7D5B] hover:bg-[#EDF6F1] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              To list
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
