import React from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { CATEGORIES, InventoryItem, ItemCategory } from '../types';
import { getExpiryStatus } from '../utils/expiry';
import { CategoryIcon } from '../components/ui/CategoryIcon';

interface CategoriesPageProps {
  items: InventoryItem[];
  onOpenCategory: (category: ItemCategory) => void;
  onAddItemInCategory: (category: ItemCategory) => void;
}

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  items,
  onOpenCategory,
  onAddItemInCategory,
}) => {
  const activeItems = items.filter((i) => i.status === 'active');

  const categorySummaries = CATEGORIES.map((category) => {
    const catItems = activeItems.filter((i) => i.category === category);
    let expired = 0;
    let soon = 0;
    let fresh = 0;

    for (const item of catItems) {
      const status = getExpiryStatus(item.expiryDate);
      if (status === 'expired') expired += 1;
      else if (status === 'today' || status === 'soon') soon += 1;
      else fresh += 1;
    }

    return { category, total: catItems.length, expired, soon, fresh };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#181D1A]">Categories</h2>
        <p className="text-sm text-[#6E7B73] mt-0.5">
          Browse your inventory by product group and spot categories needing attention.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categorySummaries.map(({ category, total, expired, soon, fresh }) => (
          <div
            key={category}
            className="bg-white border border-[#E3E8E5] hover:border-[#CFD7D2] rounded-2xl p-5 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <CategoryIcon category={category} size="md" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#181D1A] truncate">{category}</h3>
                  <p className="text-xs text-[#6E7B73] font-mono tabular-nums mt-0.5">
                    {total} active item{total === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAddItemInCategory(category)}
                title={`Add item to ${category}`}
                aria-label={`Add item to ${category}`}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#2E7D5B] hover:bg-[#EDF6F1] transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#F1F4F2]">
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#6E7B73]">
                {total === 0 ? (
                  <span className="font-sans">Empty</span>
                ) : (
                  <>
                    <span className="text-[#16A34A]">{fresh} fresh</span>
                    {soon > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#D97706]">{soon} soon</span>
                      </>
                    )}
                    {expired > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#DC2626]">{expired} expired</span>
                      </>
                    )}
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpenCategory(category)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2E7D5B] hover:underline cursor-pointer whitespace-nowrap"
              >
                View
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
