import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Trash2,
  RotateCcw,
  ShoppingCart,
  Check,
  X,
  CheckCircle2,
} from 'lucide-react';
import { InventoryItem } from '../types';
import {
  addDaysToDateString,
  formatDaysRemainingLabel,
  formatDisplayDate,
  getDaysRemaining,
  getTodayDateString,
  isValidCalendarDate,
} from '../utils/expiry';
import { ItemThumbnail } from '../components/ui/CategoryIcon';

interface ExpiredPageProps {
  items: InventoryItem[];
  loading: boolean;
  onSelectItem: (item: InventoryItem) => void;
  onMarkDiscarded: (item: InventoryItem) => Promise<void>;
  onRestoreWithDate: (item: InventoryItem, newDate: string) => Promise<void>;
  onAddToShoppingList: (item: InventoryItem) => Promise<void>;
  onRequestDelete: (item: InventoryItem) => void;
}

export const ExpiredPage: React.FC<ExpiredPageProps> = ({
  items,
  loading,
  onSelectItem,
  onMarkDiscarded,
  onRestoreWithDate,
  onAddToShoppingList,
  onRequestDelete,
}) => {
  const [tab, setTab] = useState<'expired' | 'discarded'>('expired');
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [restoreDate, setRestoreDate] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const expiredActiveItems = useMemo(
    () =>
      items
        .filter((i) => i.status === 'active' && getDaysRemaining(i.expiryDate) < 0)
        .sort((a, b) => getDaysRemaining(a.expiryDate) - getDaysRemaining(b.expiryDate)),
    [items],
  );

  const discardedItems = useMemo(
    () =>
      items
        .filter((i) => i.status === 'discarded')
        .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0)),
    [items],
  );

  const visibleItems = tab === 'expired' ? expiredActiveItems : discardedItems;

  const beginRestore = (item: InventoryItem) => {
    setRestoringId(item.id);
    setRestoreDate(addDaysToDateString(getTodayDateString(), 7));
  };

  const confirmRestore = async (item: InventoryItem) => {
    if (!isValidCalendarDate(restoreDate)) return;
    setBusyId(item.id);
    try {
      await onRestoreWithDate(item, restoreDate);
      setRestoringId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#181D1A]">Expired Items</h2>
          <p className="text-sm text-[#6E7B73] mt-0.5">
            Expired products remain here until you discard, restore, or permanently remove them.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#EEF2F0] rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab('expired')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'expired'
                ? 'bg-white text-[#181D1A] shadow-xs'
                : 'text-[#4B5650] hover:text-[#181D1A]'
            }`}
          >
            Expired ({expiredActiveItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('discarded')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'discarded'
                ? 'bg-white text-[#181D1A] shadow-xs'
                : 'text-[#4B5650] hover:text-[#181D1A]'
            }`}
          >
            Discarded ({discardedItems.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl divide-y divide-[#F1F4F2]">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="px-6 py-4 flex items-center gap-4 animate-pulse">
              <div className="w-11 h-11 rounded-xl bg-[#EEF2F0]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-36 bg-[#EEF2F0] rounded" />
                <div className="h-3 w-48 bg-[#EEF2F0] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#EDF6F1] text-[#16A34A] flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-[#181D1A]">
            {tab === 'expired' ? 'No expired items' : 'No discarded items'}
          </h3>
          <p className="text-sm text-[#6E7B73] mt-1">
            {tab === 'expired'
              ? 'Great work — nothing in your active inventory is past its expiry date.'
              : 'Items you mark as discarded will appear here in case you need to restock or restore them.'}
          </p>
        </div>
      ) : (
        <section className="bg-white border border-[#E3E8E5] rounded-2xl overflow-hidden">
          <div className="divide-y divide-[#F1F4F2]">
            {visibleItems.map((item) => {
              const isRestoring = restoringId === item.id;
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
                      <p className="text-sm font-semibold text-[#181D1A] truncate">{item.name}</p>
                      <p className="text-xs text-[#6E7B73] mt-0.5">
                        <span>{item.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {item.quantity} {item.unit}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {formatDisplayDate(item.expiryDate)}
                        </span>
                      </p>
                      <p className="text-xs font-mono tabular-nums font-semibold text-[#DC2626] mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {formatDaysRemainingLabel(item.expiryDate)}
                      </p>
                    </div>
                  </button>

                  {isRestoring ? (
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <label htmlFor={`restore-${item.id}`} className="text-xs text-[#4B5650]">
                        New date:
                      </label>
                      <input
                        id={`restore-${item.id}`}
                        type="date"
                        value={restoreDate}
                        onChange={(e) => setRestoreDate(e.target.value)}
                        className="px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-[#CFD7D2] bg-white"
                      />
                      <button
                        type="button"
                        disabled={isBusy || !isValidCalendarDate(restoreDate)}
                        onClick={() => void confirmRestore(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2E7D5B] text-white text-xs font-medium hover:bg-[#246649] cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestoringId(null)}
                        aria-label="Cancel restore"
                        className="p-1.5 rounded-lg text-[#6E7B73] hover:bg-[#EEF2F0] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => beginRestore(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EDF6F1] text-[#1F5B41] hover:bg-[#DFF0E7] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore / Update Date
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
                        Restock
                      </button>

                      {tab === 'expired' && (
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
                      )}

                      <button
                        type="button"
                        onClick={() => onRequestDelete(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
