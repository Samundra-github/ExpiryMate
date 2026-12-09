import React, { useEffect, useState } from 'react';
import {
  X,
  Pencil,
  Trash2,
  ShoppingCart,
  CheckCircle2,
  Ban,
  RotateCcw,
  Calendar,
} from 'lucide-react';
import { InventoryItem } from '../../types';
import {
  formatDaysRemainingLabel,
  formatDisplayDate,
  getExpiryStatus,
  getStatusLabel,
  isValidCalendarDate,
} from '../../utils/expiry';
import { ItemThumbnail } from '../ui/CategoryIcon';

interface ItemDetailDrawerProps {
  item: InventoryItem | null;
  onClose: () => void;
  onEdit: (item: InventoryItem) => void;
  onDelete: (item: InventoryItem) => void;
  onMarkConsumed: (item: InventoryItem) => Promise<void>;
  onMarkDiscarded: (item: InventoryItem) => Promise<void>;
  onUpdateExpiry: (item: InventoryItem, newDate: string) => Promise<void>;
  onAddToShoppingList: (item: InventoryItem) => Promise<void>;
}

export const ItemDetailDrawer: React.FC<ItemDetailDrawerProps> = ({
  item,
  onClose,
  onEdit,
  onDelete,
  onMarkConsumed,
  onMarkDiscarded,
  onUpdateExpiry,
  onAddToShoppingList,
}) => {
  const [quickDate, setQuickDate] = useState('');
  const [showDateEditor, setShowDateEditor] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (item) {
      setQuickDate(item.expiryDate);
      setShowDateEditor(false);
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const status = getExpiryStatus(item.expiryDate);
  const statusTextColor =
    item.status !== 'active'
      ? 'text-[#6E7B73]'
      : status === 'expired'
        ? 'text-[#DC2626]'
        : status === 'today' || status === 'soon'
          ? 'text-[#D97706]'
          : 'text-[#16A34A]';

  const handleSaveQuickDate = async () => {
    if (!isValidCalendarDate(quickDate)) return;
    setBusy(true);
    try {
      await onUpdateExpiry(item, quickDate);
      setShowDateEditor(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#181D1A]/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full border-l border-[#E3E8E5] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E3E8E5] flex items-center justify-between gap-4">
          <h2 id="detail-drawer-title" className="text-base font-semibold text-[#181D1A] truncate">
            Item Details
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#181D1A] hover:bg-[#F2F5F3] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Header Identity */}
          <div className="flex items-start gap-4">
            <ItemThumbnail
              imageUrl={item.imageUrl}
              name={item.name}
              category={item.category}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-bold text-[#181D1A] leading-snug">{item.name}</h3>
              <p className="text-sm text-[#4B5650] mt-1">
                {item.category} <span aria-hidden="true">·</span>{' '}
                <span className="font-mono tabular-nums">
                  {item.quantity} {item.unit}
                </span>
              </p>
              <p className={`text-xs font-semibold mt-2 ${statusTextColor}`}>
                {item.status === 'active'
                  ? `${getStatusLabel(status)} · ${formatDaysRemainingLabel(item.expiryDate)}`
                  : item.status === 'consumed'
                    ? 'Marked as Consumed'
                    : 'Marked as Discarded'}
              </p>
            </div>
          </div>

          {/* Structured Key-Value Metadata */}
          <dl className="divide-y divide-[#F1F4F2] border-y border-[#E3E8E5] text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#6E7B73]">Expiry date</dt>
              <dd className="font-mono tabular-nums font-medium text-[#181D1A]">
                {formatDisplayDate(item.expiryDate)}
              </dd>
            </div>
            {item.purchaseDate && (
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#6E7B73]">Purchase date</dt>
                <dd className="font-mono tabular-nums text-[#181D1A]">
                  {formatDisplayDate(item.purchaseDate)}
                </dd>
              </div>
            )}
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#6E7B73]">Quantity</dt>
              <dd className="font-mono tabular-nums text-[#181D1A]">
                {item.quantity} {item.unit}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#6E7B73]">Status</dt>
              <dd className="capitalize text-[#181D1A]">{item.status}</dd>
            </div>
          </dl>

          {/* Notes */}
          {item.notes && (
            <div>
              <h4 className="text-xs font-semibold text-[#6E7B73] mb-1.5">Notes</h4>
              <p className="text-sm text-[#4B5650] leading-relaxed whitespace-pre-wrap bg-[#F8FAF9] border border-[#E3E8E5] rounded-xl p-3.5">
                {item.notes}
              </p>
            </div>
          )}

          {/* Quick Expiry Date Update / Restore */}
          {item.status !== 'consumed' && (
            <div className="space-y-2.5">
              {!showDateEditor ? (
                <button
                  type="button"
                  onClick={() => setShowDateEditor(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E3E8E5] bg-white hover:bg-[#F2F5F3] text-sm font-medium text-[#181D1A] transition-colors cursor-pointer"
                >
                  {item.status === 'discarded' ? (
                    <>
                      <RotateCcw className="w-4 h-4 text-[#2E7D5B]" />
                      Restore with New Expiry Date
                    </>
                  ) : (
                    <>
                      <Calendar className="w-4 h-4 text-[#4B5650]" />
                      Update Expiry Date
                    </>
                  )}
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#E3E8E5] space-y-3">
                  <label htmlFor="quick-expiry-date" className="block text-xs font-medium text-[#4B5650]">
                    {item.status === 'discarded' ? 'Set new expiry date to restore' : 'New expiry date'}
                  </label>
                  <input
                    id="quick-expiry-date"
                    type="date"
                    value={quickDate}
                    onChange={(e) => setQuickDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#E3E8E5] bg-white"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDateEditor(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#4B5650] hover:bg-[#E3E8E5]/50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy || !isValidCalendarDate(quickDate)}
                      onClick={() => void handleSaveQuickDate()}
                      className="px-3.5 py-1.5 rounded-lg bg-[#2E7D5B] text-white text-xs font-medium hover:bg-[#246649] cursor-pointer disabled:opacity-50"
                    >
                      {busy ? 'Saving...' : 'Save Date'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Lifecycle & Shopping Actions */}
          <div className="space-y-2">
            {item.status === 'active' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onMarkConsumed(item);
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#EDF6F1] text-[#1F5B41] border border-[#C5E2D3] hover:bg-[#DFF0E7] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Mark Consumed
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onMarkDiscarded(item);
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E3E8E5] bg-white text-[#4B5650] hover:bg-[#F2F5F3] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Ban className="w-4 h-4" />
                  Mark Discarded
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onAddToShoppingList(item);
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E3E8E5] bg-white hover:bg-[#F2F5F3] text-sm font-medium text-[#181D1A] transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4 text-[#2E7D5B]" />
              Add to Shopping List
            </button>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="px-6 py-4 border-t border-[#E3E8E5] flex items-center justify-between gap-3 bg-[#F8FAF9]">
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Delete Item
          </button>

          {item.status === 'active' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(item);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E7D5B] text-white text-xs font-medium hover:bg-[#246649] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Item
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
