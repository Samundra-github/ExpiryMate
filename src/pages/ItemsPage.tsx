import React, { useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List as ListIcon,
  Plus,
  Pencil,
  Trash2,
  Eye,
  ArrowUpDown,
  Package,
  X,
} from 'lucide-react';
import { CATEGORIES, ExpiryState, InventoryItem, ItemCategory } from '../types';
import {
  formatDaysRemainingLabel,
  formatDisplayDate,
  getDaysRemaining,
  getExpiryStatus,
  getStatusLabel,
} from '../utils/expiry';
import { ItemThumbnail } from '../components/ui/CategoryIcon';

type SortOption = 'expiry-asc' | 'expiry-desc' | 'name-asc' | 'name-desc';

interface ItemsPageProps {
  items: InventoryItem[];
  loading: boolean;
  initialCategoryFilter: ItemCategory | 'all';
  initialStatusFilter: ExpiryState | 'all';
  onClearExternalFilters: () => void;
  onOpenAddItem: (defaultCategory?: ItemCategory) => void;
  onSelectItem: (item: InventoryItem) => void;
  onEditItem: (item: InventoryItem) => void;
  onDeleteItem: (item: InventoryItem) => void;
}

export const ItemsPage: React.FC<ItemsPageProps> = ({
  items,
  loading,
  initialCategoryFilter,
  initialStatusFilter,
  onClearExternalFilters,
  onOpenAddItem,
  onSelectItem,
  onEditItem,
  onDeleteItem,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | 'all'>(initialCategoryFilter);
  const [statusFilter, setStatusFilter] = useState<ExpiryState | 'all'>(initialStatusFilter);
  const [lifecycleTab, setLifecycleTab] = useState<'active' | 'history'>('active');
  const [sortBy, setSortBy] = useState<SortOption>('expiry-asc');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  // Keep synced if navigated with a preset category or status filter
  React.useEffect(() => {
    setCategoryFilter(initialCategoryFilter);
  }, [initialCategoryFilter]);

  React.useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const filteredItems = useMemo(() => {
    const queryLower = search.trim().toLowerCase();

    return items
      .filter((item) => {
        if (lifecycleTab === 'active' && item.status !== 'active') return false;
        if (lifecycleTab === 'history' && item.status === 'active') return false;

        if (queryLower && !item.name.toLowerCase().includes(queryLower)) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;

        if (lifecycleTab === 'active' && statusFilter !== 'all') {
          if (getExpiryStatus(item.expiryDate) !== statusFilter) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'expiry-asc':
            return getDaysRemaining(a.expiryDate) - getDaysRemaining(b.expiryDate);
          case 'expiry-desc':
            return getDaysRemaining(b.expiryDate) - getDaysRemaining(a.expiryDate);
          case 'name-asc':
            return a.name.localeCompare(b.name);
          case 'name-desc':
            return b.name.localeCompare(a.name);
        }
      });
  }, [items, search, categoryFilter, statusFilter, lifecycleTab, sortBy]);

  const hasActiveFilters =
    search.trim().length > 0 || categoryFilter !== 'all' || statusFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
    onClearExternalFilters();
  };

  const renderStatusText = (item: InventoryItem) => {
    if (item.status === 'consumed') {
      return <span className="text-xs font-medium text-[#6E7B73]">Consumed</span>;
    }
    if (item.status === 'discarded') {
      return <span className="text-xs font-medium text-[#6E7B73]">Discarded</span>;
    }
    const st = getExpiryStatus(item.expiryDate);
    const tone =
      st === 'expired'
        ? 'text-[#DC2626]'
        : st === 'today' || st === 'soon'
          ? 'text-[#D97706]'
          : 'text-[#16A34A]';
    return (
      <span className={`text-xs font-semibold ${tone}`}>
        {getStatusLabel(st)}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#181D1A]">My Items</h2>
          <p className="text-sm text-[#6E7B73] mt-0.5 tabular-nums">
            {filteredItems.length} item{filteredItems.length === 1 ? '' : 's'} shown
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Active vs Consumed/Discarded History */}
          <div className="inline-flex items-center p-1 bg-[#EEF2F0] rounded-xl">
            <button
              type="button"
              onClick={() => setLifecycleTab('active')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                lifecycleTab === 'active'
                  ? 'bg-white text-[#181D1A] shadow-xs'
                  : 'text-[#4B5650] hover:text-[#181D1A]'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setLifecycleTab('history')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                lifecycleTab === 'history'
                  ? 'bg-white text-[#181D1A] shadow-xs'
                  : 'text-[#4B5650] hover:text-[#181D1A]'
              }`}
            >
              Consumed / Discarded
            </button>
          </div>

          {/* Grid / List View Switch */}
          <div className="inline-flex items-center p-1 bg-[#EEF2F0] rounded-xl" role="group" aria-label="View mode">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-[#181D1A] shadow-xs'
                  : 'text-[#6E7B73] hover:text-[#181D1A]'
              }`}
            >
              <ListIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-[#181D1A] shadow-xs'
                  : 'text-[#6E7B73] hover:text-[#181D1A]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-[#E3E8E5] rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#6E7B73] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items by name..."
              aria-label="Search items by name"
              className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-[#E3E8E5] bg-[#F8FAF9] focus:bg-white text-[#181D1A] placeholder:text-[#9AA69F] focus:border-[#2E7D5B]"
            />
          </div>

          {/* Category Filter */}
          <div className="md:col-span-3">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ItemCategory | 'all')}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Expiry Status Filter */}
          {lifecycleTab === 'active' && (
            <div className="md:col-span-2">
              <select
                aria-label="Filter by expiry status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ExpiryState | 'all')}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
              >
                <option value="all">All statuses</option>
                <option value="expired">Expired</option>
                <option value="today">Expiring Today</option>
                <option value="soon">Expiring Soon</option>
                <option value="fresh">Fresh</option>
              </select>
            </div>
          )}

          {/* Sort */}
          <div className={lifecycleTab === 'active' ? 'md:col-span-2' : 'md:col-span-4'}>
            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#6E7B73] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Sort items"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full pl-8 pr-3 py-2 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
              >
                <option value="expiry-asc">Expiry: Soonest</option>
                <option value="expiry-desc">Expiry: Latest</option>
                <option value="name-asc">Name: A–Z</option>
                <option value="name-desc">Name: Z–A</option>
              </select>
            </div>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 border-t border-[#F1F4F2] text-xs">
            <span className="text-[#6E7B73]">
              Active filters: {[categoryFilter !== 'all' ? categoryFilter : null, statusFilter !== 'all' ? getStatusLabel(statusFilter) : null, search.trim() ? `"${search.trim()}"` : null].filter(Boolean).join(' · ')}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-medium text-[#2E7D5B] hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Loading / Empty / Data Views */}
      {loading ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl divide-y divide-[#F1F4F2]">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="px-6 py-4 flex items-center gap-4 animate-pulse">
              <div className="w-11 h-11 rounded-xl bg-[#EEF2F0]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-40 bg-[#EEF2F0] rounded" />
                <div className="h-3 w-56 bg-[#EEF2F0] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#F2F5F3] text-[#6E7B73] flex items-center justify-center mx-auto mb-3">
            <Package className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-[#181D1A]">
            {hasActiveFilters
              ? 'No matching items found'
              : lifecycleTab === 'history'
                ? 'No consumed or discarded items yet'
                : 'No items in your inventory yet'}
          </h3>
          <p className="text-sm text-[#6E7B73] mt-1 mb-5">
            {hasActiveFilters
              ? 'Try adjusting your search or clearing active filters.'
              : lifecycleTab === 'history'
                ? 'Items you mark as consumed or discarded will appear here.'
                : 'Add groceries, pantry goods, or household products to start tracking.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-xl border border-[#E3E8E5] bg-white text-sm font-medium text-[#181D1A] hover:bg-[#F2F5F3] cursor-pointer"
            >
              Reset Filters
            </button>
          ) : (
            lifecycleTab === 'active' && (
              <button
                type="button"
                onClick={() => onOpenAddItem(categoryFilter !== 'all' ? categoryFilter : undefined)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Item
              </button>
            )
          )}
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white border border-[#E3E8E5] rounded-2xl overflow-hidden">
          <div className="hidden md:grid md:grid-cols-12 gap-4 px-6 py-3 border-b border-[#F1F4F2] bg-[#F8FAF9] text-xs font-medium text-[#6E7B73]">
            <div className="col-span-4">Item</div>
            <div className="col-span-2">Quantity</div>
            <div className="col-span-2">Expiry Date</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          <div className="divide-y divide-[#F1F4F2]">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="px-4 sm:px-6 py-3.5 hover:bg-[#F8FAF9] transition-colors grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center"
              >
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="md:col-span-4 flex items-center gap-3.5 min-w-0 text-left cursor-pointer"
                >
                  <ItemThumbnail
                    imageUrl={item.imageUrl}
                    name={item.name}
                    category={item.category}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#181D1A] truncate">{item.name}</p>
                    <p className="text-xs text-[#6E7B73] truncate">{item.category}</p>
                  </div>
                </button>

                <div className="md:col-span-2 flex items-center justify-between md:block text-sm font-mono tabular-nums text-[#4B5650]">
                  <span className="md:hidden text-xs font-sans text-[#6E7B73]">Quantity</span>
                  <span>
                    {item.quantity} {item.unit}
                  </span>
                </div>

                <div className="md:col-span-2 flex items-center justify-between md:block">
                  <span className="md:hidden text-xs text-[#6E7B73]">Expiry</span>
                  <div>
                    <p className="text-sm font-mono tabular-nums text-[#181D1A]">
                      {formatDisplayDate(item.expiryDate)}
                    </p>
                    {item.status === 'active' && (
                      <p className="text-[11px] font-mono tabular-nums text-[#6E7B73]">
                        {formatDaysRemainingLabel(item.expiryDate)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="md:col-span-2 flex items-center justify-between md:block">
                  <span className="md:hidden text-xs text-[#6E7B73]">Status</span>
                  {renderStatusText(item)}
                </div>

                <div className="md:col-span-2 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    title="View details"
                    aria-label={`View ${item.name}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#181D1A] hover:bg-[#EEF2F0] transition-colors cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  {item.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      title="Edit item"
                      aria-label={`Edit ${item.name}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#2E7D5B] hover:bg-[#EDF6F1] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item)}
                    title="Delete item"
                    aria-label={`Delete ${item.name}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E3E8E5] hover:border-[#CFD7D2] rounded-2xl p-5 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="flex items-start gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <ItemThumbnail
                      imageUrl={item.imageUrl}
                      name={item.name}
                      category={item.category}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#181D1A] truncate">{item.name}</h3>
                      <p className="text-xs text-[#6E7B73] mt-0.5 truncate">
                        {item.category} ·{' '}
                        <span className="font-mono tabular-nums">
                          {item.quantity} {item.unit}
                        </span>
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs pt-3 border-t border-[#F1F4F2]">
                  <div>
                    <p className="font-mono tabular-nums text-[#181D1A] font-medium">
                      {formatDisplayDate(item.expiryDate)}
                    </p>
                    {item.status === 'active' && (
                      <p className="font-mono tabular-nums text-[#6E7B73] mt-0.5">
                        {formatDaysRemainingLabel(item.expiryDate)}
                      </p>
                    )}
                  </div>
                  {renderStatusText(item)}
                </div>
              </div>

              <div className="flex items-center justify-end gap-1.5 mt-4 pt-3 border-t border-[#F1F4F2]">
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#4B5650] hover:bg-[#F2F5F3] cursor-pointer"
                >
                  Details
                </button>
                {item.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#2E7D5B] hover:bg-[#EDF6F1] cursor-pointer"
                  >
                    Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteItem(item)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
