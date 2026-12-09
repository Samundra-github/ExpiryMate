import React from 'react';
import {
  Plus,
  Clock,
  ShoppingCart,
  ArrowRight,
  Package,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { AppRoute, ExpiryState, InventoryItem } from '../types';
import {
  formatDaysRemainingLabel,
  formatDisplayDate,
  formatLongToday,
  getDaysRemaining,
  getExpiryStatus,
  getStatusLabel,
  getTimeGreeting,
} from '../utils/expiry';
import { ItemThumbnail } from '../components/ui/CategoryIcon';

interface DashboardPageProps {
  userName: string;
  items: InventoryItem[];
  loading: boolean;
  canLoadSample: boolean;
  loadingSample: boolean;
  onLoadSample: () => Promise<void>;
  onOpenAddItem: () => void;
  onSelectItem: (item: InventoryItem) => void;
  onNavigate: (route: AppRoute, statusFilter?: ExpiryState | 'all') => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  userName,
  items,
  loading,
  canLoadSample,
  loadingSample,
  onLoadSample,
  onOpenAddItem,
  onSelectItem,
  onNavigate,
}) => {
  const activeItems = items.filter((item) => item.status === 'active');

  const stats = activeItems.reduce(
    (acc, item) => {
      const status = getExpiryStatus(item.expiryDate);
      acc.total += 1;
      if (status === 'expired') acc.expired += 1;
      else if (status === 'today' || status === 'soon') acc.expiringSoon += 1;
      else acc.fresh += 1;
      return acc;
    },
    { total: 0, expiringSoon: 0, expired: 0, fresh: 0 },
  );

  const expiringWithin7Days = activeItems
    .filter((item) => {
      const days = getDaysRemaining(item.expiryDate);
      return days >= 0 && days <= 7;
    })
    .sort((a, b) => getDaysRemaining(a.expiryDate) - getDaysRemaining(b.expiryDate));

  const recentlyAdded = [...activeItems]
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
    .slice(0, 5);

  const firstName = userName.trim().split(' ')[0] || 'there';

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6E7B73] mb-1">{formatLongToday()}</p>
          <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#181D1A]">
            {getTimeGreeting()}, {firstName}
          </h2>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAddItem}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Quick Add Item
          </button>
        </div>
      </section>

      {/* Four Live Statistics Cards */}
      <section aria-label="Inventory summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-[#E3E8E5] rounded-2xl p-5 animate-pulse"
            >
              <div className="h-3.5 w-24 bg-[#EEF2F0] rounded mb-4" />
              <div className="h-8 w-14 bg-[#EEF2F0] rounded" />
            </div>
          ))
        ) : (
          <>
            <button
              type="button"
              onClick={() => onNavigate('items', 'all')}
              className="text-left bg-white border border-[#E3E8E5] hover:border-[#CFD7D2] rounded-2xl p-5 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-[#6E7B73]">Total Items</span>
                <Package className="w-4 h-4 text-[#6E7B73]" />
              </div>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#181D1A]">
                {stats.total}
              </p>
              <p className="text-xs text-[#6E7B73] mt-1">Active in pantry</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('expiring')}
              className="text-left bg-white border border-[#E3E8E5] hover:border-[#F5D08A] rounded-2xl p-5 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-[#6E7B73]">Expiring Soon</span>
                <Clock className="w-4 h-4 text-[#D97706]" />
              </div>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#D97706]">
                {stats.expiringSoon}
              </p>
              <p className="text-xs text-[#6E7B73] mt-1">Within next 7 days</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('expired')}
              className="text-left bg-white border border-[#E3E8E5] hover:border-[#FCA5A5] rounded-2xl p-5 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-[#6E7B73]">Already Expired</span>
                <AlertCircle className="w-4 h-4 text-[#DC2626]" />
              </div>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#DC2626]">
                {stats.expired}
              </p>
              <p className="text-xs text-[#6E7B73] mt-1">Needs attention</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('items', 'fresh')}
              className="text-left bg-white border border-[#E3E8E5] hover:border-[#C5E2D3] rounded-2xl p-5 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-[#6E7B73]">Fresh Items</span>
                <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
              </div>
              <p className="text-3xl font-bold font-mono tabular-nums text-[#16A34A]">
                {stats.fresh}
              </p>
              <p className="text-xs text-[#6E7B73] mt-1">Over 7 days left</p>
            </button>
          </>
        )}
      </section>

      {/* First-Time Empty State with Optional 1-Click Sample Pantry */}
      {!loading && activeItems.length === 0 && (
        <section className="bg-white border border-[#E3E8E5] rounded-2xl p-8 sm:p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#EDF6F1] text-[#2E7D5B] flex items-center justify-center mx-auto mb-4">
            <Package className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-semibold text-[#181D1A] mb-2">
            Your ExpiryMate pantry is ready
          </h3>
          <p className="text-sm text-[#4B5650] max-w-md mx-auto leading-relaxed mb-6">
            Add your first grocery, medicine, or household product to start tracking expiry
            countdowns—or load a starter set of sample items to explore every view right away.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAddItem}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Your First Item
            </button>

            {canLoadSample && (
              <button
                type="button"
                disabled={loadingSample}
                onClick={() => void onLoadSample()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#E3E8E5] bg-white text-sm font-medium text-[#181D1A] hover:bg-[#F2F5F3] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-[#2E7D5B]" />
                {loadingSample ? 'Loading sample pantry...' : 'Load Sample Pantry (8 items)'}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Main Two-Column Content */}
      {(loading || activeItems.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column: Expiring Soon (Next 7 Days) */}
          <section className="lg:col-span-7 bg-white border border-[#E3E8E5] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#F1F4F2] flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-[#181D1A]">Expiring Soon</h3>
                <p className="text-xs text-[#6E7B73] mt-0.5">Items expiring within the next 7 days</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('expiring')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2E7D5B] hover:underline whitespace-nowrap cursor-pointer"
              >
                View all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {loading ? (
              <div className="divide-y divide-[#F1F4F2]">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="px-6 py-4 flex items-center gap-4 animate-pulse">
                    <div className="w-11 h-11 rounded-xl bg-[#EEF2F0]" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-36 bg-[#EEF2F0] rounded" />
                      <div className="h-3 w-48 bg-[#EEF2F0] rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : expiringWithin7Days.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#181D1A]">Nothing expiring in the next 7 days</p>
                <p className="text-xs text-[#6E7B73] mt-1">
                  All your tracked items have more than a week remaining.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F1F4F2]">
                {expiringWithin7Days.map((item) => {
                  const status = getExpiryStatus(item.expiryDate);
                  const isToday = status === 'today';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="w-full text-left px-6 py-3.5 hover:bg-[#F8FAF9] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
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
                          <p className="text-xs text-[#6E7B73] mt-0.5 truncate">
                            <span>{item.category}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">
                              {formatDisplayDate(item.expiryDate)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-xs font-semibold font-mono tabular-nums ${
                            isToday ? 'text-[#DC2626]' : 'text-[#D97706]'
                          }`}
                        >
                          {formatDaysRemainingLabel(item.expiryDate)}
                        </p>
                        <p className="text-[11px] text-[#6E7B73] mt-0.5">
                          {getStatusLabel(status)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Secondary Column: Quick Actions + Recently Added (Latest 5) */}
          <div className="lg:col-span-5 space-y-6">
            {/* Quick Actions */}
            <section className="bg-white border border-[#E3E8E5] rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-[#181D1A] mb-3">Quick Actions</h3>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onOpenAddItem}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAF9] hover:bg-[#EDF6F1] text-sm font-medium text-[#181D1A] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Plus className="w-4 h-4 text-[#2E7D5B]" />
                    Add New Item
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#6E7B73]" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('expiring')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAF9] hover:bg-[#EDF6F1] text-sm font-medium text-[#181D1A] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#D97706]" />
                    View Expiring Items
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#6E7B73]" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('shopping')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAF9] hover:bg-[#EDF6F1] text-sm font-medium text-[#181D1A] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <ShoppingCart className="w-4 h-4 text-[#2E7D5B]" />
                    Create Shopping List
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#6E7B73]" />
                </button>
              </div>
            </section>

            {/* Recently Added (Latest 5) */}
            <section className="bg-white border border-[#E3E8E5] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F1F4F2] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#181D1A]">Recently Added</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('items', 'all')}
                  className="text-xs font-medium text-[#2E7D5B] hover:underline cursor-pointer"
                >
                  All items
                </button>
              </div>

              {loading ? (
                <div className="divide-y divide-[#F1F4F2]">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div key={idx} className="px-5 py-3.5 animate-pulse flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#EEF2F0]" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 w-28 bg-[#EEF2F0] rounded" />
                        <div className="h-3 w-36 bg-[#EEF2F0] rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-[#F1F4F2]">
                  {recentlyAdded.map((item) => {
                    const status = getExpiryStatus(item.expiryDate);
                    const tone =
                      status === 'expired'
                        ? 'text-[#DC2626]'
                        : status === 'today' || status === 'soon'
                          ? 'text-[#D97706]'
                          : 'text-[#16A34A]';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="w-full text-left px-5 py-3 hover:bg-[#F8FAF9] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ItemThumbnail
                            imageUrl={item.imageUrl}
                            name={item.name}
                            category={item.category}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#181D1A] truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#6E7B73] truncate">
                              {item.category} ·{' '}
                              <span className="font-mono tabular-nums">
                                {item.quantity} {item.unit}
                              </span>
                            </p>
                          </div>
                        </div>
                        <span className={`text-xs font-mono tabular-nums font-medium shrink-0 ${tone}`}>
                          {formatDisplayDate(item.expiryDate)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
