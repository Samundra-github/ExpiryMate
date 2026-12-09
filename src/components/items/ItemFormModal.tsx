import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  Trash2,
  Wand2,
  AlertCircle,
  CheckCircle2,
  Plus,
  Loader2,
} from 'lucide-react';
import {
  CATEGORIES,
  InventoryItem,
  ItemCategory,
  ItemFormInput,
  ItemUnit,
  UNITS,
  VALIDATION_LIMITS,
} from '../../types';
import { addDaysToDateString, getTodayDateString, isValidCalendarDate } from '../../utils/expiry';
import { compressImageFile } from '../../utils/image';
import { suggestItemCategory } from '../../services/aiService';

interface ItemFormModalProps {
  open: boolean;
  editingItem: InventoryItem | null;
  defaultCategory?: ItemCategory;
  aiEnabled: boolean;
  onClose: () => void;
  onSave: (input: ItemFormInput, editingId?: string) => Promise<void>;
}

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  open,
  editingItem,
  defaultCategory,
  aiEnabled,
  onClose,
  onSave,
}) => {
  const today = getTodayDateString();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ItemCategory>(defaultCategory ?? 'Pantry');
  const [expiryDate, setExpiryDate] = useState(addDaysToDateString(today, 7));
  const [purchaseDate, setPurchaseDate] = useState(today);
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<ItemUnit>('pcs');
  const [imageUrl, setImageUrl] = useState('');
  const [notes, setNotes] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addedInBatch, setAddedInBatch] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAiNote(null);
    setAddedInBatch(0);
    if (editingItem) {
      setName(editingItem.name);
      setCategory(editingItem.category);
      setExpiryDate(editingItem.expiryDate);
      setPurchaseDate(editingItem.purchaseDate || '');
      setQuantity(String(editingItem.quantity));
      setUnit(editingItem.unit);
      setImageUrl(editingItem.imageUrl || '');
      setNotes(editingItem.notes || '');
    } else {
      const currentToday = getTodayDateString();
      setName('');
      setCategory(defaultCategory ?? 'Pantry');
      setExpiryDate(addDaysToDateString(currentToday, 7));
      setPurchaseDate(currentToday);
      setQuantity('1');
      setUnit('pcs');
      setImageUrl('');
      setNotes('');
    }
    setTimeout(() => nameInputRef.current?.focus(), 50);
  }, [open, editingItem, defaultCategory]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const validateForm = (): ItemFormInput | null => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please enter an item name.');
      return null;
    }
    if (cleanName.length > VALIDATION_LIMITS.ITEM_NAME_MAX) {
      setError(`Item name must be ${VALIDATION_LIMITS.ITEM_NAME_MAX} characters or fewer.`);
      return null;
    }
    if (!expiryDate || !isValidCalendarDate(expiryDate)) {
      setError('Please enter a valid expiry date.');
      return null;
    }
    if (purchaseDate && !isValidCalendarDate(purchaseDate)) {
      setError('Purchase date is not a valid calendar date.');
      return null;
    }
    const numQty = Number(quantity);
    if (!Number.isFinite(numQty) || numQty <= 0 || numQty > VALIDATION_LIMITS.ITEM_QTY_MAX) {
      setError('Quantity must be a positive number.');
      return null;
    }
    if (notes.trim().length > VALIDATION_LIMITS.ITEM_NOTES_MAX) {
      setError(`Notes must be ${VALIDATION_LIMITS.ITEM_NOTES_MAX} characters or fewer.`);
      return null;
    }

    return {
      name: cleanName,
      category,
      expiryDate,
      purchaseDate: purchaseDate.trim(),
      quantity: numQty,
      unit,
      imageUrl,
      notes: notes.trim(),
    };
  };

  const submitItem = async (addAnother: boolean) => {
    setError(null);
    const payload = validateForm();
    if (!payload) return;

    setSaving(true);
    try {
      await onSave(payload, editingItem?.id);
      if (addAnother && !editingItem) {
        setAddedInBatch((count) => count + 1);
        setName('');
        setQuantity('1');
        setImageUrl('');
        setNotes('');
        setAiNote(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        nameInputRef.current?.focus();
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save item. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setPhotoLoading(true);
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setPhotoLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAiSuggestCategory = async () => {
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError('Enter an item name first to suggest a category.');
      return;
    }
    setError(null);
    setAiNote(null);
    setAiLoading(true);
    try {
      const result = await suggestItemCategory(cleanName);
      setCategory(result.category);
      setUnit(result.suggestedUnit);
      setAiNote(`Suggested ${result.category} (${result.suggestedUnit}) — ${result.reason}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not suggest category right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyQuickOffset = (days: number) => {
    setExpiryDate(addDaysToDateString(getTodayDateString(), days));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#181D1A]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-modal-title"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] bg-white border border-[#E3E8E5] rounded-2xl flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#E3E8E5] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="item-modal-title" className="text-base font-semibold text-[#181D1A]">
              {editingItem ? 'Edit Item' : 'Add New Item'}
            </h2>
            <p className="text-xs text-[#6E7B73] mt-0.5">
              {editingItem
                ? 'Update product details, quantity, or expiry date.'
                : 'Track an expiry date in your private household inventory.'}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#181D1A] hover:bg-[#F2F5F3] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitItem(false);
          }}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
          noValidate
        >
          {addedInBatch > 0 && !editingItem && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#EDF6F1] border border-[#C5E2D3] text-xs font-medium text-[#1F5B41]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {addedInBatch} item{addedInBatch === 1 ? '' : 's'} saved. Ready for your next entry.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Item Name + Optional AI Categorize */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="item-name" className="text-xs font-medium text-[#4B5650]">
                Item name <span className="text-[#DC2626]">*</span>
              </label>
              {aiEnabled && (
                <button
                  type="button"
                  disabled={aiLoading || name.trim().length < 2}
                  onClick={handleAiSuggestCategory}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E7D5B] hover:text-[#246649] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  Suggest category
                </button>
              )}
            </div>
            <input
              ref={nameInputRef}
              id="item-name"
              type="text"
              required
              maxLength={VALIDATION_LIMITS.ITEM_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Organic Whole Milk, Baby Spinach, Ibuprofen"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] placeholder:text-[#9AA69F] focus:border-[#2E7D5B]"
            />
            {aiNote && (
              <p className="text-xs text-[#2E7D5B] mt-1.5 leading-snug">{aiNote}</p>
            )}
          </div>

          {/* Category + Quantity + Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-6">
              <label htmlFor="item-category" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                Category <span className="text-[#DC2626]">*</span>
              </label>
              <select
                id="item-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="item-qty" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                Quantity <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="item-qty"
                type="number"
                step="any"
                min="0.01"
                max={VALIDATION_LIMITS.ITEM_QTY_MAX}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="item-unit" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                Unit <span className="text-[#DC2626]">*</span>
              </label>
              <select
                id="item-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as ItemUnit)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Expiry Date + Purchase Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="item-expiry" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                Expiry date <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="item-expiry"
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
              />
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {[
                  { label: '+3d', days: 3 },
                  { label: '+7d', days: 7 },
                  { label: '+14d', days: 14 },
                  { label: '+30d', days: 30 },
                ].map((preset) => (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() => applyQuickOffset(preset.days)}
                    className="px-2 py-1 text-[11px] font-mono tabular-nums rounded-md bg-[#F2F5F3] text-[#4B5650] hover:bg-[#EDF6F1] hover:text-[#2E7D5B] transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="item-purchase" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                Purchase date <span className="text-[#6E7B73] font-normal">(optional)</span>
              </label>
              <input
                id="item-purchase"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
              />
            </div>
          </div>

          {/* Photo Upload (Auto-Compressed Thumbnail) */}
          <div>
            <span className="block text-xs font-medium text-[#4B5650] mb-1.5">
              Product photo <span className="text-[#6E7B73] font-normal">(optional, auto-compressed)</span>
            </span>
            <div className="flex items-center gap-3.5">
              {imageUrl ? (
                <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#E3E8E5] shrink-0 bg-[#F2F5F3]">
                  <img
                    src={imageUrl}
                    alt={name || 'Product preview'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : null}

              <div className="flex items-center gap-2 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                  id="item-photo-upload"
                />
                <label
                  htmlFor="item-photo-upload"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E3E8E5] bg-white hover:bg-[#F2F5F3] text-xs font-medium text-[#181D1A] transition-colors cursor-pointer"
                >
                  {photoLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-[#4B5650]" />
                  )}
                  {imageUrl ? 'Replace photo' : 'Upload photo'}
                </label>

                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="item-notes" className="text-xs font-medium text-[#4B5650]">
                Notes <span className="text-[#6E7B73] font-normal">(optional)</span>
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#6E7B73]">
                {notes.length}/{VALIDATION_LIMITS.ITEM_NOTES_MAX}
              </span>
            </div>
            <textarea
              id="item-notes"
              rows={2}
              maxLength={VALIDATION_LIMITS.ITEM_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Storage location, opened date, or meal plan ideas..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] placeholder:text-[#9AA69F] focus:border-[#2E7D5B] resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#F1F4F2] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E3E8E5] bg-white text-sm font-medium text-[#4B5650] hover:bg-[#F2F5F3] transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>

            {!editingItem && (
              <button
                type="button"
                disabled={saving || photoLoading}
                onClick={() => void submitItem(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#C5E2D3] bg-[#EDF6F1] text-sm font-medium text-[#1F5B41] hover:bg-[#DFF0E7] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                Save & Add Another
              </button>
            )}

            <button
              type="submit"
              disabled={saving || photoLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Save Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
